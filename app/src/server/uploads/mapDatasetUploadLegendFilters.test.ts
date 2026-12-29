import { describe, expect, test } from 'vitest'
import { legendFilterProblems } from './mapDatasetUploadLegendFilters'

const mapFilter = {
  keys: [
    { key: 'netz', kind: 'enum' as const, values: ['Vorrang', 'Ergänzung'] },
    { key: 'breite', kind: 'number' as const, range: { min: 0, max: 5, step: 1 } },
    { key: 'name', kind: 'text' as const },
  ],
}

const legend = (key: string, condition: string[] | { min?: number; max?: number }) => ({
  id: 'eintrag',
  name: 'Eintrag',
  style: { type: 'line' as const, color: '#E20026' },
  filter: { key, condition },
})

const problems = (...args: Parameters<typeof legend>) =>
  legendFilterProblems([{ title: 'Linien', legends: [legend(...args)] }], mapFilter)

describe('legendFilterProblems', () => {
  test('accepts known values, a missing value and a range', () => {
    expect(problems('netz', ['Vorrang', ''])).toEqual([])
    expect(problems('breite', { min: 2 })).toEqual([])
    expect(legendFilterProblems([{ title: 'Linien', legends: null }], undefined)).toEqual([])
  })

  test('reports a range that nothing can match', () => {
    expect(problems('breite', { min: 3, max: 2 })).toHaveLength(1)
  })

  test('reports what the map filter would drop', () => {
    expect(problems('netz', ['Vorang'])).toEqual([
      'config "Linien", legend "eintrag": no feature has "netz" = "Vorang"',
    ])
    expect(problems('klasse', ['A'])).toHaveLength(1)
    expect(problems('netz', { min: 1 })).toHaveLength(1)
    expect(problems('breite', ['2'])).toHaveLength(1)
    expect(problems('name', ['Haupt'])).toHaveLength(1)
    expect(problems('netz', [])).toHaveLength(1)
    expect(problems('breite', {})).toHaveLength(1)
    expect(
      legendFilterProblems(
        [{ title: 'Linien', legends: [legend('netz', ['Vorrang'])] }],
        undefined,
      ),
    ).toHaveLength(1)
  })
})
