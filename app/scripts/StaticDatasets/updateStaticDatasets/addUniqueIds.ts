import adler32 from 'adler-32'

type FeatureWithId = { id: number | string; properties: Record<string, unknown> }

// Vector tiles only keep integer ids, so the readable id lives in this property and the map reads
// it via MapLibre `promoteId` (stored as `MapDatasetUpload.promoteId`).
export const FEATURE_ID_PROPERTY = '_feature_id'

// `|` and `,` separate the `f` URL param; spaces and umlauts would make deep links unreadable.
const urlSafeId = /^[\w.:~-]+$/

// The hash covers the whole feature, so it changes with every edit and old deep links break.
// Datasets that need stable ids set `featureIdKeys` (see `addFeatureIdProperty`).
export const addUniqueIds = (data: { features: FeatureWithId[] }) => {
  console.log(`  Adding unique id|s of type number...`)
  const one = new Uint32Array(1)
  for (const f of data.features) {
    one[0] = adler32.str(JSON.stringify(f))
    f.id = one[0]
  }
  return data
}

export const addFeatureIdProperty = (
  data: { features: FeatureWithId[] },
  featureIdKeys: string[],
) => {
  console.log(`  Adding feature id from ${featureIdKeys.join(' + ')}...`)
  const seen = new Set<string>()
  const problems: string[] = []
  for (const f of data.features) {
    const values = featureIdKeys.map((key) => f.properties[key])
    if (values.some((value) => value === undefined || value === null || value === '')) {
      problems.push(`missing value: ${JSON.stringify(values)}`)
      continue
    }
    const id = values.join('-')
    if (!urlSafeId.test(id)) problems.push(`not URL safe: ${id}`)
    if (seen.has(id)) problems.push(`duplicate: ${id}`)
    seen.add(id)
    f.properties[FEATURE_ID_PROPERTY] = id
  }
  // Falling back to the hash would break deep links without anyone noticing.
  if (problems.length) {
    throw new Error(
      `featureIdKeys: ${problems.length} feature(s) without a unique id\n    ${problems.slice(0, 20).join('\n    ')}`,
    )
  }
  return data
}
