import { describe, expect, test } from 'vitest'
import { getDescriptionFromInspectorTranslations } from './inspector'

describe('getDescriptionFromInspectorTranslations', () => {
  const messages = {
    'infravelo-ren--in_gruenanlage--key': 'In Grünanlage',
    'infravelo-ren--in_gruenanlage--description': 'Hint for the field',
    'infravelo-ren--kante_quelle=detailnetz--description': 'Hint for one value',
    'infravelo-ren--kante_quelle--description': 'Hint for kante_quelle',
  }

  test('the field hint', () => {
    expect(
      getDescriptionFromInspectorTranslations(messages, 'infravelo-ren', 'in_gruenanlage', 'Park'),
    ).toBe('Hint for the field')
  })

  test('a value hint wins over the field hint', () => {
    expect(
      getDescriptionFromInspectorTranslations(
        messages,
        'infravelo-ren',
        'kante_quelle',
        'detailnetz',
      ),
    ).toBe('Hint for one value')
    expect(
      getDescriptionFromInspectorTranslations(messages, 'infravelo-ren', 'kante_quelle', 'rvn'),
    ).toBe('Hint for kante_quelle')
  })

  test('no hint without a description key, and labels are no hints', () => {
    expect(getDescriptionFromInspectorTranslations(messages, 'infravelo-ren', 'fuehr', 'x')).toBe(
      undefined,
    )
    expect(
      getDescriptionFromInspectorTranslations(messages, 'other-source', 'in_gruenanlage', 'Park'),
    ).toBe(undefined)
  })

  test('a field hint also shows without a value', () => {
    expect(
      getDescriptionFromInspectorTranslations(
        messages,
        'infravelo-ren',
        'in_gruenanlage',
        undefined,
      ),
    ).toBe('Hint for the field')
  })
})
