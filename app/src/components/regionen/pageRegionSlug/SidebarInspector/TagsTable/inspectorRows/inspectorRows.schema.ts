import { z } from 'zod'
import { inspectorChartSchema } from '../charts/inspectorChart.schema'

/** A row of the inspector table, for a property or a `composit_*` key with its own component. */
const inspectorKeyRowSchema = z.strictObject({
  key: z.string(),
  /** Without it, an empty row shows that there is no data. `0` and `false` count as empty. */
  hideIfEmpty: z.boolean().optional(),
  /** Draws the row as a chart, see `charts/README.md`. */
  chart: inspectorChartSchema.optional(),
})

/** A collapsible group of rows, e.g. the details below a chart. `defaultOpen` is the state before the user toggles it. */
const inspectorRowGroupSchema = z.strictObject({
  group: z.string(),
  defaultOpen: z.boolean().optional(),
  rows: z.array(inspectorKeyRowSchema),
})

/** Rows and groups in table order, or `'all'` for every property of the feature in file order. */
export const inspectorRowsSchema = z.union([
  z.array(z.union([inspectorKeyRowSchema, inspectorRowGroupSchema])),
  z.literal('all'),
])

export type InspectorKeyRow = z.infer<typeof inspectorKeyRowSchema>
export type InspectorRowGroup = z.infer<typeof inspectorRowGroupSchema>
export type InspectorRows = z.infer<typeof inspectorRowsSchema>
export type InspectorRow = Exclude<InspectorRows, 'all'>[number]

export const isInspectorRowGroup = (row: InspectorRow): row is InspectorRowGroup => 'group' in row
