import type { InspectorFeatureProperty } from '../../Inspector'
import type { InspectorPieChart } from './inspectorChart.schema'

// Survey values are often text like `62%`
const readNumber = (value: unknown) =>
  typeof value === 'number' ? value : Number.parseFloat(String(value ?? '').replace(',', '.'))

/** The slices of the chart that have a value above 0. */
export const pieSlices = (chart: InspectorPieChart, properties: InspectorFeatureProperty) =>
  chart.slices
    .map((slice) => ({ ...slice, value: readNumber(properties[slice.key]) }))
    .filter((slice) => Number.isFinite(slice.value) && slice.value > 0)
