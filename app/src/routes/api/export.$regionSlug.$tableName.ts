import { exec, execFile } from 'node:child_process'
import type { FileHandle } from 'node:fs/promises'
import fs from 'node:fs/promises'
import path from 'node:path'
import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { exportApiIdentifier } from '@/components/regionen/pageRegionSlug/mapData/mapDataSources/export/exportIdentifier'
import { isDev } from '@/components/shared/utils/isEnv'
import { getExportAttributeType } from '@/server/api/export/exportAttributeType'
import { getExportDownloadFilename } from '@/server/api/export/getExportDownloadFilename'
import { formats, ogrFormats } from '@/server/api/export/ogrFormats.const'
import { resolveExportBbox } from '@/server/api/export/resolveExportBbox.server'
import { badRequestJson, notFoundJson } from '@/server/api/util/apiJsonResponses.server'
import { guardRegionMembership } from '@/server/api/util/authGuards.server'
import { compareApiKeyTimingSafe } from '@/server/api/util/checkApiKey.server'
import { corsHeaders } from '@/server/api/util/cors'
import { getProcessingMeta } from '@/server/api/util/getProcessingMeta.server'
import { getDatabaseCliConnection } from '@/server/database-url.server'
import { extendBunRequestIdleTimeout } from '@/server/http/extendBunRequestIdleTimeout.server'
import { geoDataClient } from '@/server/prisma-client.server'
import { getRegion } from '@/server/regions/queries/getRegion.server'

const exportMetadata = {
  licence: 'ODbL',
  attribution: '(c) OpenStreetMap; tilda-geo.de',
  owner: 'FixMyCity GmbH / TILDA Geo',
}

let gdalVersionCheckPromise: Promise<boolean> | null = null
let hasLoggedUnsupportedGdalVersion = false

// Host PATH GDAL (brew locally, gdal-bin in the image). Do not docker-run this from the app.
// See app/README.md#host-binaries-local-vs-server

async function checkGdalVersion() {
  if (gdalVersionCheckPromise) return gdalVersionCheckPromise

  gdalVersionCheckPromise = new Promise<boolean>((resolve) => {
    exec('gdalinfo --version', { timeout: 5000 }, (error, stdout) => {
      if (error) {
        console.warn('[EXPORT] GDAL version check failed:', error.message)
        resolve(false)
        return
      }

      const versionMatch = stdout.match(/GDAL (\d+)\.(\d+)\.(\d+)/)
      if (!versionMatch) {
        console.warn('[EXPORT] Could not parse GDAL version from:', stdout)
        resolve(false)
        return
      }

      const major = parseInt(versionMatch[1] || '0', 10)
      const minor = parseInt(versionMatch[2] || '0', 10)
      const hasRequiredVersion = major > 3 || (major === 3 && minor >= 11)

      if (!hasRequiredVersion && !hasLoggedUnsupportedGdalVersion) {
        console.info(
          `[EXPORT] GDAL version ${versionMatch[0]} does not support metadata-enrichment step (requires 3.11+). Export generation continues without metadata edits.`,
        )
        hasLoggedUnsupportedGdalVersion = true
      }

      resolve(hasRequiredVersion)
    })
  })

  try {
    return await gdalVersionCheckPromise
  } catch (error) {
    console.warn('[EXPORT] GDAL version check error:', error)
    gdalVersionCheckPromise = null
    return false
  }
}

const exportParamsSchema = z.object({
  regionSlug: z.string(),
  tableName: z.enum(exportApiIdentifier),
})

const exportSearchSchema = z.object({
  apiKey: z.string().optional(),
  format: z.enum(formats),
})

// Export files reach several GB; 1 MB reads keep the number of pulls small.
const EXPORT_STREAM_CHUNK_BYTES = 1024 * 1024
// While the file streams: a download that keeps moving runs as long as it needs, a stalled one is closed.
const EXPORT_STREAM_IDLE_TIMEOUT_SECONDS = 120

const createExportRunId = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

const unlinkExportFile = async (outputFilePath: string, logPrefix: string, reason: string) => {
  try {
    await fs.unlink(outputFilePath)
  } catch (unlinkError) {
    // ogr2ogr stopped before it created the file: nothing to remove.
    if ((unlinkError as NodeJS.ErrnoException).code === 'ENOENT') return
    console.warn(logPrefix, 'failed to remove temp export file', {
      outputFilePath,
      reason,
      unlinkError,
    })
  }
}

const createExportFileResponseStream = ({
  outputFilePath,
  logPrefix,
  requestStartedAt,
}: {
  outputFilePath: string
  logPrefix: string
  requestStartedAt: number
}) => {
  let fileHandle: FileHandle | undefined
  let bytesStreamed = 0
  let didCleanup = false
  const cleanupFile = (reason: string) => {
    if (didCleanup) return
    didCleanup = true
    void (async () => {
      await fileHandle?.close().catch(() => undefined)
      await unlinkExportFile(outputFilePath, logPrefix, reason)
    })()
  }

  // Pull-based: the next chunk is read from disk only when the client has taken the last one.
  // Multi-GB exports to slow clients would otherwise be buffered in memory.
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        fileHandle ??= await fs.open(outputFilePath, 'r')
        const chunk = new Uint8Array(EXPORT_STREAM_CHUNK_BYTES)
        const { bytesRead } = await fileHandle.read(chunk, 0, chunk.length, null)
        if (bytesRead === 0) {
          controller.close()
          console.info(logPrefix, 'stream completed', {
            bytesStreamed,
            totalDurationMs: Date.now() - requestStartedAt,
          })
          cleanupFile('stream_completed')
          return
        }
        bytesStreamed += bytesRead
        controller.enqueue(chunk.subarray(0, bytesRead))
      } catch (streamError) {
        console.error(logPrefix, 'stream failed', {
          bytesStreamed,
          totalDurationMs: Date.now() - requestStartedAt,
          streamError,
        })
        controller.error(streamError)
        cleanupFile('stream_failed')
      }
    },
    cancel(cancelReason) {
      console.warn(logPrefix, 'stream canceled by client', {
        bytesStreamed,
        totalDurationMs: Date.now() - requestStartedAt,
        cancelReason,
      })
      cleanupFile('stream_canceled')
    },
  })
}

export const Route = createFileRoute('/api/export/$regionSlug/$tableName')({
  params: {
    parse: (rawParams) => exportParamsSchema.parse(rawParams),
  },
  ssr: false,
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        // Whole-region exports (e.g. Deutschland `routing`) run ogr2ogr for minutes before the first byte.
        extendBunRequestIdleTimeout(request, 0)

        const exportRunId = createExportRunId()
        const logPrefix = `[EXPORT:${exportRunId}]`
        const requestStartedAt = Date.now()
        const rawSearchParams = new URL(request.url).searchParams
        const parsedSearch = exportSearchSchema.safeParse({
          apiKey: rawSearchParams.get('apiKey') || '',
          format: rawSearchParams.get('format') || 'fgb',
        })

        if (!parsedSearch.success) {
          console.error(logPrefix, 'invalid export query params', {
            url: request.url,
            issues: parsedSearch.error.issues,
          })
          return badRequestJson({
            headers: corsHeaders,
            info: z.flattenError(parsedSearch.error),
          })
        }
        const { regionSlug, tableName } = params
        const { apiKey, format } = parsedSearch.data

        let region
        try {
          region = await getRegion({ slug: regionSlug })
        } catch {
          console.warn(logPrefix, 'region not found', { regionSlug, tableName })
          return notFoundJson({ headers: corsHeaders })
        }

        if (!region.exports?.includes(tableName)) {
          console.warn(logPrefix, 'table not exported for region', { regionSlug, tableName })
          return notFoundJson({ headers: corsHeaders })
        }

        const resolvedBbox = resolveExportBbox(rawSearchParams, region.bbox)
        if (!resolvedBbox.ok) {
          console.error(logPrefix, 'invalid export bbox', {
            url: request.url,
            error: resolvedBbox.error,
          })
          return badRequestJson({
            headers: corsHeaders,
            info: { message: resolvedBbox.error },
          })
        }
        const { minlon, minlat, maxlon, maxlat } = resolvedBbox.bbox

        console.info(logPrefix, 'start export', {
          regionSlug,
          tableName,
          format,
          bbox: { minlon, minlat, maxlon, maxlat },
          bboxSource: resolvedBbox.source,
          hasApiKey: Boolean(apiKey),
          requestId: request.headers.get('x-request-id') || undefined,
        })

        if (!compareApiKeyTimingSafe(apiKey, process.env.ATLAS_API_KEY)) {
          const authResponse = await guardRegionMembership({
            headers: request.headers,
            regionIds: [region.id],
            responseHeaders: corsHeaders,
          })
          if (authResponse) {
            console.warn(logPrefix, 'access denied', { regionSlug, tableName })
            return authResponse
          }
        }

        const tagKeysStartedAt = Date.now()
        const tagKeyQuery: Array<{ key: string }> = await geoDataClient.$queryRawUnsafe(`
              SELECT DISTINCT jsonb_object_keys(tags) AS key
              FROM "${tableName}"
            `)
        const metaKeysStartedAt = Date.now()
        const metaKeyQuery: Array<{ key: string }> = await geoDataClient.$queryRawUnsafe(`
              SELECT DISTINCT jsonb_object_keys(meta) AS key
              FROM "${tableName}"
            `)
        const columnsCheckStartedAt = Date.now()

        const columnExistsQuery: Array<{ column_name: string }> =
          await geoDataClient.$queryRawUnsafe(`
              SELECT column_name
              FROM information_schema.columns
              WHERE table_name = '${tableName}'
              AND column_name IN ('osm_id', 'osm_type')
            `)
        const existingColumns = columnExistsQuery.map(({ column_name }) => column_name)
        const hasOsmId = existingColumns.includes('osm_id')
        const hasOsmType = existingColumns.includes('osm_type')
        const columnsMetadataTimingsMs = {
          tagKeys: metaKeysStartedAt - tagKeysStartedAt,
          metaKeys: columnsCheckStartedAt - metaKeysStartedAt,
          columnsCheck: Date.now() - columnsCheckStartedAt,
        }

        const sanitizeKey = (key: string) => key.replace(/[^a-z]/gi, '_')
        const generateColumn = (key: string, columnType: 'tags' | 'meta') => {
          const attributeType = getExportAttributeType(key)
          const sanitizedKey = sanitizeKey(key)

          return attributeType === 'number'
            ? `CAST(${columnType}->>'${key}' AS numeric) AS "${sanitizedKey}"`
            : `${columnType}->>'${key}' AS "${sanitizedKey}"`
        }

        const columns = [
          'id',
          'geom',
          hasOsmId ? 'osm_id' : undefined,
          hasOsmType ? 'osm_type' : undefined,
          ...tagKeyQuery.map(({ key }) => generateColumn(key, 'tags')),
          ...metaKeyQuery.map(({ key }) => generateColumn(key, 'meta')),
        ]
          .filter(Boolean)
          .join(',\n')

        const sqlQuery = `
            SELECT ${columns}
            FROM public."${tableName}"
            WHERE geom && ST_Transform(
              (SELECT ST_SetSRID(ST_MakeEnvelope(${minlon}, ${minlat}, ${maxlon}, ${maxlat}), 4326)),
              3857
            )
          `
        const outputFilePath = path.resolve(
          'public',
          'temp',
          `export-temp-${exportRunId}.${format}`,
        )
        const layerName = regionSlug && regionSlug !== 'noRegion' ? regionSlug : undefined

        const isGdalAvailable = await checkGdalVersion()

        const ogrFormat = ogrFormats[format]
        // Export output is WGS84 (GeoJSON RFC 7946; public API contract)
        const dbConnection = getDatabaseCliConnection()
        const ogrArgs = [
          '-f',
          ogrFormat.driver,
          '-t_srs',
          'EPSG:4326',
          '-lco',
          'COORDINATE_PRECISION=8',
          '-sql',
          sqlQuery,
          ...(layerName ? ['-nln', layerName] : []),
          outputFilePath,
          `PG:${dbConnection.url}`,
        ]

        const ogrStartedAt = Date.now()
        let ogrDurationMs = 0
        const ogrResult = await new Promise<'done' | 'client_gone'>((resolve, reject) => {
          // `signal` kills ogr2ogr when the client disconnects; a whole-region export would
          // otherwise keep the database busy and write several GB for nobody.
          const ogrOptions = {
            maxBuffer: 1024 * 1024 * 50,
            signal: request.signal,
            env: dbConnection.env,
          }
          execFile('ogr2ogr', ogrArgs, ogrOptions, (error, stdout, stderr) => {
            ogrDurationMs = Date.now() - ogrStartedAt
            if (error && request.signal.aborted) {
              resolve('client_gone')
              return
            }
            if (error) {
              console.error(logPrefix, 'ogr2ogr failed', {
                ogrDurationMs,
                errorMessage: error.message,
                stderrPreview: stderr ? stderr.slice(0, 4000) : undefined,
                stdoutPreview: stdout ? stdout.slice(0, 2000) : undefined,
              })
              reject(error)
              return
            }
            if (stderr && isDev) {
              console.warn('[EXPORT] ogr2ogr stderr:', stderr)
            }
            if (stdout && isDev) {
              console.info('[EXPORT] ogr2ogr stdout:', stdout)
            }
            resolve('done')
          })
        })

        if (ogrResult === 'client_gone') {
          console.warn(logPrefix, 'client disconnected, ogr2ogr stopped', {
            ogrDurationMs,
            totalDurationMs: Date.now() - requestStartedAt,
          })
          await unlinkExportFile(outputFilePath, logPrefix, 'client_disconnected')
          // Nobody reads this response; 499 marks the case in logs.
          return new Response(null, { status: 499, headers: corsHeaders })
        }

        let metadataEditDurationMs = 0
        if (isGdalAvailable) {
          const exportExt = path.extname(outputFilePath)
          const exportBase = path.basename(outputFilePath, exportExt)
          const exportDir = path.dirname(outputFilePath)
          // FlatGeobuf treats paths like "*.fgb.<non-ext>" as directory outputs; keep real suffix.
          const tempMetadataPath = path.join(exportDir, `${exportBase}.gdal-meta${exportExt}`)
          const metadataArgs = Object.entries(exportMetadata).flatMap(([key, value]) => [
            '--metadata',
            `${key}=${value}`,
          ])

          const gdalMetadataStartedAt = Date.now()
          await new Promise<void>((resolve) => {
            execFile(
              'gdal',
              [
                'vector',
                'edit',
                '-i',
                outputFilePath,
                '-o',
                tempMetadataPath,
                '-f',
                ogrFormat.driver,
                ...metadataArgs,
              ],
              { maxBuffer: 1024 * 1024 * 50 },
              (error) => {
                void (async () => {
                  try {
                    if (error) {
                      console.warn(logPrefix, 'gdal metadata update failed', {
                        errorMessage: error.message,
                        metadataEditDurationMs: Date.now() - gdalMetadataStartedAt,
                      })
                      await unlinkExportFile(tempMetadataPath, logPrefix, 'gdal_metadata_failed')
                    } else {
                      await fs.unlink(outputFilePath)
                      await fs.rename(tempMetadataPath, outputFilePath)
                      metadataEditDurationMs = Date.now() - gdalMetadataStartedAt
                    }
                  } catch (replaceError) {
                    console.warn(logPrefix, 'gdal metadata replace failed', {
                      replaceError,
                      metadataEditDurationMs: Date.now() - gdalMetadataStartedAt,
                    })
                    await unlinkExportFile(
                      tempMetadataPath,
                      logPrefix,
                      'gdal_metadata_replace_failed',
                    )
                  } finally {
                    resolve()
                  }
                })()
              },
            )
          })
        }

        const outputStats = await fs.stat(outputFilePath)
        console.info(logPrefix, 'prepared export', {
          outputFilePath,
          outputBytes: outputStats.size,
          tagKeysCount: tagKeyQuery.length,
          metaKeysCount: metaKeyQuery.length,
          hasOsmId,
          hasOsmType,
          columnsMetadataTimingsMs,
          ogrDurationMs,
          metadataEditDurationMs,
          totalDurationMs: Date.now() - requestStartedAt,
        })

        const metadata = await getProcessingMeta()
        const filename = getExportDownloadFilename({
          regionSlug,
          tableName,
          format,
          osmDataFrom: metadata?.osm_data_from,
        })

        console.info(logPrefix, 'starting response stream', {
          filename,
          mimeType: ogrFormat.mimeType,
          contentLength: outputStats.size,
          totalDurationMs: Date.now() - requestStartedAt,
        })

        extendBunRequestIdleTimeout(request, EXPORT_STREAM_IDLE_TIMEOUT_SECONDS)

        return new Response(
          createExportFileResponseStream({
            outputFilePath,
            logPrefix,
            requestStartedAt,
          }),
          {
            headers: {
              ...corsHeaders,
              'Content-Type': ogrFormat.mimeType,
              'Content-Length': outputStats.size.toString(),
              'Content-Disposition': `attachment; filename="${filename}"`,
            },
          },
        )
      },
    },
  },
})
