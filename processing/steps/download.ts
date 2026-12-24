import { existsSync } from 'node:fs'
import { rm, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { $ } from 'bun'
import { OSM_DOWNLOAD_DIR, OSM_PBFS_CACHE_DIR } from '../constants/directories.const'
import { applyOsmChanges } from '../utils/applyOsmChanges'
import { checkSkipDownload } from '../utils/checkSkipDownload'
import { debugWgetCommand } from '../utils/debugWget'
import { isDev } from '../utils/isDev'
import { ensureOAuthReady, getAuthHeaders, type OAuthCookieCheck } from '../utils/oauth'
import { params } from '../utils/parameters'
import { deleteHashForFile, readHashFromFile, writeHashForFile } from '../utils/persistentData'
import { assertPbfResponse, isValidPbf } from '../utils/validatePbf'

const cachePath = (fileName: string) => join(OSM_PBFS_CACHE_DIR, fileName)

/**
 * Get the full path to the downloaded file.
 * Dev only (`OSM_PBFS_DIR`): with `SKIP_DOWNLOAD=1` an extract in the read-only shared PBF cache wins.
 * @returns full path to the file
 */
export const originalFilePath = (fileName: string) =>
  params.skipDownload && existsSync(cachePath(fileName))
    ? cachePath(fileName)
    : join(OSM_DOWNLOAD_DIR, fileName)

/**
 * HEAD request to the download URL that retries network errors (e.g. a short `ECONNREFUSED` at Geofabrik).
 * HTTP error responses are returned as they are; only a failed connection is retried.
 */
async function headRequest(headers: Record<string, string>) {
  const maxAttempts = 3
  const retryMinutes = 2
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetch(params.pbfDownloadUrl, { method: 'HEAD', headers })
    } catch (error) {
      if (attempt >= maxAttempts) throw error
      console.log(
        `[WARN] Download: HEAD request failed (attempt ${attempt}/${maxAttempts}), retry in ${retryMinutes} min:`,
        error instanceof Error ? error.message : error,
      )
      await new Promise((resolve) => setTimeout(resolve, retryMinutes * 1000 * 60))
    }
  }
}

/**
 * Bring the file of `downloadFile` up to the latest minute with OSM changes, see `utils/applyOsmChanges.ts`.
 * Runs whenever processing gets current data (`SKIP_DOWNLOAD=0`): the nightly run, the Refresh OSM Data workflow and production deploys.
 * `SKIP_DOWNLOAD=1` keeps the data as it is, so staging deploys can skip unchanged topics and diff against the last run.
 * Not in development: the replication feed covers all of Germany, local extracts are smaller.
 * A failed update is not fatal: the run continues with the file as it is.
 * @returns true if the file was updated
 */
export async function updateFile(fileName: string) {
  if (params.skipDownload || isDev) return false
  const filePath = originalFilePath(fileName)
  try {
    if (await applyOsmChanges(filePath)) return true
  } catch (error) {
    console.log('[WARN] Download: Updating the file with OSM changes failed:', error)
  }
  console.log('Download: Continuing with the file as it is')
  return false
}

/**
 * Download the file from the configured url and save it to the disk.
 * When the files eTag is the same as the last download, the download will be skipped.
 * Stops the run when the file, downloaded or reused, is not a PBF, and deletes it and its ETag,
 * so the next run downloads again.
 */
export async function downloadFile() {
  const result = await downloadOrReuseFile()
  const filePath = originalFilePath(result.fileName)
  if ((await Bun.file(filePath).exists()) && !(await isValidPbf(filePath))) {
    const inCache = filePath.startsWith(OSM_PBFS_CACHE_DIR) // read-only, never deleted from
    if (!inCache) {
      await rm(filePath, { force: true })
      await deleteHashForFile(result.fileName)
    }
    throw new Error(
      `Download: ${filePath} is not a valid PBF (from ${params.pbfDownloadUrl}). ${inCache ? 'Replace it in the shared PBF cache' : 'Deleted the file and its ETag. Check PROCESS_GEOFABRIK_DOWNLOAD_URL'}.`,
    )
  }
  return result
}

async function downloadOrReuseFile() {
  const { fileName, fileExists, filePath, skipDownload } = await checkSkipDownload()
  if (skipDownload) {
    console.log(
      `Download: ⏩ Skipping download, ${filePath} exists and \`SKIP_DOWNLOAD\` is active`,
    )
    if (filePath.startsWith(OSM_PBFS_CACHE_DIR)) {
      // Updated outside of processing: size and mtime stand in for the ETag.
      const { size, mtimeMs } = await stat(filePath)
      const stamp = `${size}:${mtimeMs}`
      const fileChanged = stamp !== (await readHashFromFile(filePath))
      await writeHashForFile(filePath, stamp)
      return { fileName, fileChanged }
    }
    return { fileName, fileChanged: false }
  }

  // Get the OAuth cookie (with credentials) and check if the file has changed
  let cookieCheck: OAuthCookieCheck
  let eTagResponse: Response
  try {
    cookieCheck = await ensureOAuthReady()
    eTagResponse = await headRequest(getAuthHeaders(cookieCheck?.httpCookie))
    if (!eTagResponse.ok) throw new Error(`HTTP ${eTagResponse.status} ${eTagResponse.statusText}`)
  } catch (error) {
    if (!fileExists) throw error
    console.error(
      '[ERROR] Download: ⚠️ Login or server failed, continuing with the existing file:',
      error,
    )
    return { fileName, fileChanged: false }
  }
  assertPbfResponse(eTagResponse, params.pbfDownloadUrl)
  const eTag = eTagResponse.headers.get('ETag')

  if (eTag && fileExists && eTag === (await readHashFromFile(fileName))) {
    console.log('Download: ⏩ Skipped download because the file has not changed.')
    return { fileName, fileChanged: false }
  }

  if (!eTag) {
    console.log(
      'Download: ⚠️ No ETag found, will download file regardless of cache',
      params.pbfDownloadUrl,
    )
  }

  // Download file and write to disc
  const downloadMethod = cookieCheck ? 'with OAuth cookie' : 'without OAuth'
  console.log(`Download: Downloading ${params.pbfDownloadUrl} ${downloadMethod}…`)

  // Debug logging for wget command with redirect parameters
  debugWgetCommand(cookieCheck, 'Download')

  try {
    const cookieHeader = cookieCheck ? ['--header', `Cookie: ${cookieCheck.httpCookie}`] : []
    await $`wget --quiet ${cookieHeader} --output-document ${filePath} ${params.pbfDownloadUrl}`
  } catch (error) {
    console.error(`[ERROR] Download: Failed to download ${downloadMethod}: ${error}`)
    throw new Error(`Download: Failed to download ${downloadMethod}: ${error}`)
  }

  // Save etag if available
  if (eTag) {
    writeHashForFile(fileName, eTag)
  }

  return { fileName, fileChanged: true }
}
