import { rm } from 'node:fs/promises'
import { $ } from 'bun'

const REPLICATION_URL = 'https://download.openstreetmap.fr/replication/europe/germany/minute/'

const headerValue = async (file: string, option: string) =>
  (await $`osmium fileinfo --no-progress --get header.option.${option} ${file}`.text()).trim()

/**
 * Brings a Geofabrik PBF up to the latest minute with OSM changes from openstreetmap.fr.
 * @returns false if no changes were applied; the file stays as it was
 */
export async function applyOsmChanges(pbf: string) {
  const updating = pbf.replace(/\.osm\.pbf$/, '.updating.osm.pbf')
  console.log(`applyOsmChanges: ${pbf} has data until ${await headerValue(pbf, 'timestamp')}`)

  // The header names the Geofabrik feed or, after an earlier update, our openstreetmap.fr sequence number.
  // Ignoring it makes every first pass start from the newest object in the file (minus pyosmium's 60 minutes wind-back).
  // Exit code 1 means changes are left (size limit or network error), so we continue a few times
  // and then accept the file as far as it got. Exit code 3 means no changes, or no state or start point from the server.
  // Any other exit code is an error; pyosmium then leaves its output as it was.
  await rm(updating, { force: true })
  try {
    let { exitCode } =
      await $`pyosmium-up-to-date --ignore-osmosis-headers --server ${REPLICATION_URL} -o ${updating} ${pbf}`.nothrow()
    for (let pass = 0; pass < 5 && exitCode === 1; pass++) {
      ;({ exitCode } =
        await $`pyosmium-up-to-date --server ${REPLICATION_URL} ${updating}`.nothrow())
    }
    if (!(await Bun.file(updating).exists())) {
      console.log(
        `[WARN] applyOsmChanges: No OSM changes applied (pyosmium-up-to-date exit code ${exitCode})`,
      )
      return false
    }
    if (exitCode > 1 && exitCode !== 3) {
      console.log(
        `[WARN] applyOsmChanges: pyosmium-up-to-date stopped with exit code ${exitCode}, using the changes applied so far`,
      )
    }

    // `steps/metadata.ts` stores this timestamp; a file without it would fail the run after the topics.
    const timestamp = await headerValue(updating, 'timestamp')
    if (!timestamp) {
      console.error('applyOsmChanges: The updated file has no timestamp, not using it')
      return false
    }
    await $`mv ${updating} ${pbf}`
    console.log(`applyOsmChanges: ${pbf} has data until ${timestamp}`)
    return true
  } finally {
    await rm(updating, { force: true })
  }
}
