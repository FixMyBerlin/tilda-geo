import type { InspectorFeatureProperty } from '../../Inspector'
import { pieSlices } from '../charts/pieSlices'
import { tableKeyTrafficSign } from '../compositTableRows/TagsTableRowCompositTrafficSign'
import type { InspectorKeyRow, InspectorRowGroup } from './inspectorRows.schema'

/** Decides about `hideIfEmpty`. A `composit_*` row reads several properties and handles empty values itself. */
export const rowHasValue = (row: InspectorKeyRow, properties: InspectorFeatureProperty) => {
  if (row.chart?.type === 'pie') return pieSlices(row.chart, properties).length > 0
  if (row.key.startsWith('composit_')) return true
  if (row.key === tableKeyTrafficSign) {
    return ['', ':forward', ':backward'].some((side) => Boolean(properties[`${row.key}${side}`]))
  }
  return Boolean(properties[row.key])
}

/** A group without any value is left out. A `0` or `false` counts as long as its row shows. */
export const groupHasValue = (group: InspectorRowGroup, properties: InspectorFeatureProperty) =>
  group.rows.some((row) => {
    if (rowHasValue(row, properties)) return true
    const value: unknown = properties[row.key]
    return !row.hideIfEmpty && (value === 0 || value === false)
  })
