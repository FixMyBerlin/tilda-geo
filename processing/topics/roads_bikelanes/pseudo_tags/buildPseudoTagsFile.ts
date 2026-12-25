import { rename } from 'node:fs/promises'
import { join } from 'node:path'
import { PSEUDO_TAGS_DATA } from '../../../constants/directories.const'
import { readCsv } from './readCsv'

type PseudoTags = {
  mapillary_coverage?: string
  is_sidepath_estimation?: string
  adjoining_road?: string
  adjoining_maxspeed?: string
  /** Id suffix → class: the way itself (empty suffix) and its sides (`cycleway/left` …) can differ. */
  radnetz_berlin?: Record<string, string>
  cycleway_oneway_correction?: true
}

/** The CSV uses single letters; `route_relations` carries the readable class. */
const RADNETZ_BERLIN_CLASSES: Record<string, string | undefined> = {
  V: 'Vorrangnetz',
  E: 'Ergänzungsnetz',
  S: 'Sonstiges',
}

/**
 * Merges the pseudo-tag CSVs into `pseudo_tags.bin` for `load_merged_pseudo_tags.lua`.
 * What the CSVs are and what happens when one is missing: README.md
 */
export async function buildPseudoTagsFile(directory = PSEUDO_TAGS_DATA) {
  const tagsByWay = await mergeCsvs(directory)
  await writePseudoTagsFile(join(directory, 'pseudo_tags.bin'), tagsByWay)
}

async function mergeCsvs(directory: string) {
  const tagsByWay = new Map<number, PseudoTags>()
  const addTags = (osmId: string, tags: PseudoTags) => {
    const wayId = Number(osmId)
    if (wayId > 0) tagsByWay.set(wayId, { ...tagsByWay.get(wayId), ...tags })
  }

  const mapillaryRows = await readCsv(join(directory, 'mapillary_coverage.csv'), [
    'osm_id',
    'mapillary_coverage',
  ])
  for (const row of mapillaryRows) {
    if (row.mapillary_coverage) {
      addTags(row.osm_id, { mapillary_coverage: row.mapillary_coverage })
    }
  }

  const sidepathRows = await readCsv(join(directory, 'is_sidepath_estimation.csv'), [
    'osm_id',
    'is_sidepath_estimation',
    'adjoining_road',
    'adjoining_maxspeed',
  ])
  for (const row of sidepathRows) {
    addTags(row.osm_id, {
      is_sidepath_estimation: row.is_sidepath_estimation || 'true',
      adjoining_road: row.adjoining_road || undefined,
      adjoining_maxspeed: row.adjoining_maxspeed || undefined,
    })
  }

  const radnetzRows = await readCsv(join(directory, 'infravelo_netz.csv'), [
    'osm_id',
    'id_suffix',
    'infravelo_netz',
  ])
  for (const row of radnetzRows) {
    const radnetzClass = RADNETZ_BERLIN_CLASSES[row.infravelo_netz]
    if (radnetzClass) {
      const otherSides = tagsByWay.get(Number(row.osm_id))?.radnetz_berlin
      addTags(row.osm_id, { radnetz_berlin: { ...otherSides, [row.id_suffix]: radnetzClass } })
    }
  }

  const correctionRows = await readCsv(join(directory, 'cycleway_oneway_corrections.csv'), [
    'osm_id',
  ])
  for (const row of correctionRows) {
    addTags(row.osm_id, { cycleway_oneway_correction: true })
  }

  return tagsByWay
}

/**
 * Two million ways share under 1,000 different sets of tags, so each set is stored once, as JSON.
 * All numbers are float64. The file holds, one after the other:
 * 1. the number of ways
 * 2. the ids of all ways, ascending
 * 3. for each of these ways the number of its tag set, starting at 1
 * 4. the tag sets as a JSON array
 */
async function writePseudoTagsFile(path: string, tagsByWay: Map<number, PseudoTags>) {
  const wayIds = Float64Array.from(tagsByWay.keys()).sort()

  const tagSets = new Map<string, number>()
  const tagSetNumbers = wayIds.map((wayId) => {
    const tagSet = JSON.stringify(tagsByWay.get(wayId))
    const number = tagSets.get(tagSet) ?? tagSets.size + 1
    tagSets.set(tagSet, number)
    return number
  })
  const tagSetsJson = `[${[...tagSets.keys()].join(',\n')}]`

  // Renamed at the end, so nobody reads a half-written file.
  const wayCount = Float64Array.of(wayIds.length)
  await Bun.write(`${path}.tmp`, new Blob([wayCount, wayIds, tagSetNumbers, tagSetsJson]))
  await rename(`${path}.tmp`, path)
  console.log(
    `[Pseudo Tags] ${path}: ${wayIds.length} ways, ${tagSets.size} different sets of tags`,
  )
}

// `bun buildPseudoTagsFile.ts [directory]`, for tests and profiling
if (import.meta.main) await buildPseudoTagsFile(Bun.argv[2])
