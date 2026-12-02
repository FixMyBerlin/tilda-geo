import { existsSync } from 'node:fs'
import { rm, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { TZDate } from '@date-fns/tz'
import { $ } from 'bun'
import { format, getHours, subDays } from 'date-fns'
import {
  OSM_DOWNLOAD_DIR,
  OSM_PBFS_CACHE_DIR,
  replicationMarkerPath,
} from '../constants/directories.const'
import { applyOsmChanges } from '../utils/applyOsmChanges'
import { checkSkipDownload } from '../utils/checkSkipDownload'
import { debugWgetCommand } from '../utils/debugWget'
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

/** Consumes the marker of `utils/applyOsmChanges.ts`, so the file counts as changed exactly once. */
async function takeReplicationMarker(fileName: string) {
  const marker = Bun.file(replicationMarkerPath(originalFilePath(fileName)))
  if (!(await marker.exists())) return false
  console.log(`Download: File was updated with OSM changes (${(await marker.text()).trim()})`)
  await marker.delete()
  return true
}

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
 * Wait for the given url to have fresh data as last modified.
 * Accepts data from today or data from yesterday if created after 20:00.
 * @returns true for fresh data, false if none came (`updateStaleFile` covers that), undefined if waiting is off
 */
export async function waitForFreshData() {
  if (!params.waitForFreshData) {
    console.log('Download: ⏩ Skipping `waitForFreshData` due to `WAIT_FOR_FRESH_DATA=0`')
    return
  }

  // Check every 20 minutes for 2 hours, then `updateStaleFile` brings the existing file up to date.
  // The nightly run starts around 23:10 UTC (GitHub starts the 23:00 cron late), when the Geofabrik file is almost always there already.
  // A file that is not there after 2 hours did not come that night (production, Aug–Nov 2026).
  // 2 hours of waiting, the update (a few minutes) and the run (up to 3.5 hours) end before 06:00 Berlin time.
  const maxTries = 7
  const timeoutMinutes = 20

  // Use German timezone (Europe/Berlin) for all date comparisons
  const now = new Date()
  const todaysDateDE = format(new TZDate(now, 'Europe/Berlin'), 'yyyy-MM-dd')
  const yesterdaysDateDE = format(new TZDate(subDays(now, 1), 'Europe/Berlin'), 'yyyy-MM-dd')

  let tries = 0

  while (true) {
    let response: Response
    try {
      // Fresh OAuth cookie for each iteration
      const cookieCheck = await ensureOAuthReady()
      debugWgetCommand(cookieCheck, 'waitForFreshData')
      response = await headRequest(getAuthHeaders(cookieCheck?.httpCookie))
    } catch (error) {
      // Login failed or server unreachable: count it as a try and check again after the timeout below.
      console.log(
        `[WARN] Download: \`waitForFreshData\` try ${tries}: login or server failed:`,
        error instanceof Error ? error.message : error,
      )
      tries++
      if (tries >= maxTries) {
        console.log('[WARN] Download: Login or server failed while waiting for fresh data.')
        return false
      }
      await new Promise((resolve) => setTimeout(resolve, timeoutMinutes * 1000 * 60))
      continue
    }
    if (response.ok) assertPbfResponse(response, params.pbfDownloadUrl)
    const lastModified = response.headers.get('Last-Modified')
    if (!lastModified) {
      console.log('[WARN] Download: No Last-Modified header found, continuing with existing file')
      return false
    }

    const lastModifiedDate = new Date(lastModified)
    // Convert to Berlin timezone
    const lastModifiedDateDE = format(new TZDate(lastModifiedDate, 'Europe/Berlin'), 'yyyy-MM-dd')
    const lastModifiedHourDE = getHours(new TZDate(lastModifiedDate, 'Europe/Berlin'))

    // Check if data is fresh enough (all times in German timezone):
    // 1. Data from today is always accepted
    // 2. Data from yesterday is accepted only if created after 20:00 German time
    const isFromToday = todaysDateDE === lastModifiedDateDE
    const isFromYesterdayAfter8PM =
      yesterdaysDateDE === lastModifiedDateDE && lastModifiedHourDE >= 20
    const isFreshData = isFromToday || isFromYesterdayAfter8PM

    // Enhanced logging to show the new logic
    const log = {
      todayDE: todaysDateDE,
      yesterdayDE: yesterdaysDateDE,
      newFileLastModifiedDE: lastModifiedDateDE,
      newFileLastModifiedHourDE: lastModifiedHourDE,
      newFileLastModifiedUTC: lastModifiedDate.toISOString(),
      isFromToday,
      isFromYesterdayAfter8PM,
      next: isFreshData ? 'process' : 'wait',
    }
    console.log(`Download: \`waitForFreshData\` try ${tries}: ${JSON.stringify(log, undefined, 0)}`)

    if (isFreshData) {
      return true
    }

    tries++
    // If we exceeded the maximum number of tries, return false
    if (tries >= maxTries) {
      console.log(
        '[WARN] Download: Timeout exceeded while waiting for fresh data.',
        `Geofabrik file is from ${lastModifiedDate.toISOString()}`,
      )
      return false
    }

    // Wait for the timeout
    await new Promise((resolve) => setTimeout(resolve, timeoutMinutes * 1000 * 60))
  }
}

/**
 * Bring the file of `downloadFile` up to date with OSM changes, when Geofabrik has no fresh file or the login or server failed.
 * Runs after the download, so a Geofabrik file that is not fresh but newer than ours is updated, not replaced.
 * A failed update is not fatal: the run continues with the file as it is.
 * @returns true if the file was updated
 */
export async function updateStaleFile(fileName: string) {
  const filePath = originalFilePath(fileName)
  if (!(await Bun.file(filePath).exists())) return false
  try {
    if (await applyOsmChanges(filePath)) return await takeReplicationMarker(fileName)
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

/** `stale`: Geofabrik login or HEAD request failed, `index.ts` updates the existing file with OSM changes. */
async function downloadOrReuseFile(): Promise<{
  fileName: string
  fileChanged: boolean
  stale?: boolean
}> {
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
    return { fileName, fileChanged: await takeReplicationMarker(fileName) }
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
    console.log(
      '[WARN] Download: Login or server failed, continuing with the existing file:',
      error,
    )
    return { fileName, fileChanged: await takeReplicationMarker(fileName), stale: true }
  }
  assertPbfResponse(eTagResponse, params.pbfDownloadUrl)
  const eTag = eTagResponse.headers.get('ETag')

  if (eTag && fileExists && eTag === (await readHashFromFile(fileName))) {
    console.log('Download: ⏩ Skipped download because the file has not changed.')
    return { fileName, fileChanged: await takeReplicationMarker(fileName) }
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

  // The fresh download replaces any file `utils/applyOsmChanges.ts` had updated.
  await rm(replicationMarkerPath(filePath), { force: true })

  // Save etag if available
  if (eTag) {
    writeHashForFile(fileName, eTag)
  }

  return { fileName, fileChanged: true }
}
