import { describe, expect, test } from 'vitest'
import { parseMapDatasetUploadConfigs } from './mapDatasetUploadConfigs.schema'

const configWith = (relatedTildaFeatures: unknown) => [
  {
    title: 'Datensatz B',
    inspector: { enabled: true, documentedKeys: false, relatedTildaFeatures },
  },
]

const relatedOf = (json: unknown) => {
  const [config] = parseMapDatasetUploadConfigs(json)
  return config?.inspector?.enabled ? config.inspector.relatedTildaFeatures : undefined
}

describe('inspector.relatedTildaFeatures', () => {
  test('keeps keys', () => {
    expect(relatedOf(configWith({ keys: ['tilda_id', 'tilda_ids'] }))).toEqual({
      keys: ['tilda_id', 'tilda_ids'],
    })
  })

  test('reads a stored single key as keys', () => {
    expect(relatedOf(configWith({ key: 'tilda_ids' }))).toEqual({ keys: ['tilda_ids'] })
  })
})
