import { $ } from 'bun'

/**
 * Reject a HEAD response that does not point to a PBF.
 * A moved Geofabrik file redirects to an HTML page that answers 200 OK,
 * so the status alone does not show that the download URL is wrong.
 */
export function assertPbfResponse(response: Response, downloadUrl: string) {
  const contentType = response.headers.get('Content-Type') ?? ''
  const finalPath = new URL(response.url || downloadUrl).pathname
  if (contentType.includes('text/html') || !finalPath.endsWith('.pbf')) {
    throw new Error(
      `Download: ${downloadUrl} does not answer with a PBF (final URL ${response.url}, Content-Type "${contentType}"). Did Geofabrik move the file? Check PROCESS_GEOFABRIK_DOWNLOAD_URL.`,
    )
  }
}

/** `osmium fileinfo` reads only the header, so this is fast even for large files. */
export async function isValidPbf(filePath: string) {
  const result = await $`osmium fileinfo ${filePath}`.quiet().nothrow()
  return result.exitCode === 0
}
