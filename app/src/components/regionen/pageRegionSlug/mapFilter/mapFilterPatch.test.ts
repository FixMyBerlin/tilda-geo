import { describe, expect, test } from 'vitest'
import { isMapFilterPatchSet, toggleMapFilterPatch } from './mapFilterPatch'

describe('map filter patch', () => {
  const values = { parkings: { condition_category_primary: ['private', 'assumed_private'] } }
  const range = { bikelanes: { width: { min: 1, max: 1.6 } } }
  const onTwoTables = { bikelanes: { id: ['way/1'] }, roads: { id: ['way/1'] } }

  test('values join the values of their tag and leave them again', () => {
    const param = { by: { parkings: { condition_category_primary: ['loading'] } } }
    const added = toggleMapFilterPatch(param, values)
    expect(added.by.parkings?.condition_category_primary).toEqual([
      'loading',
      'private',
      'assumed_private',
    ])
    expect(isMapFilterPatchSet(added, values)).toBe(true)
    expect(toggleMapFilterPatch(added, values)).toEqual(param)
  })

  test('a range replaces the condition of its tag and is removed on the second click', () => {
    const param = { by: { bikelanes: { width: { min: 0.5, max: 3 } } } }
    const set = toggleMapFilterPatch(param, range)
    expect(set.by.bikelanes?.width).toEqual({ min: 1, max: 1.6 })
    expect(toggleMapFilterPatch(set, range)).toEqual({ by: { bikelanes: {} } })
  })

  test('a patch on several tables is set only on all of them', () => {
    expect(isMapFilterPatchSet({ by: { bikelanes: { id: ['way/1'] } } }, onTwoTables)).toBe(false)
    expect(isMapFilterPatchSet(toggleMapFilterPatch({}, onTwoTables), onTwoTables)).toBe(true)
  })
})
