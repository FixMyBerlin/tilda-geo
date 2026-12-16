import { z } from 'zod'
import type { InspectorChart } from '../charts/inspectorChart.schema'
import type { InspectorKeyRow } from './inspectorRows.schema'

const IF_PRESENT = '__if_present'

/** Reads the deprecated `documentedKeys` and `charts` of static datasets as `rows`, with the same result in the inspector. */
export const rowsFromDocumentedKeys = (
  documentedKeys: string[] | false,
  charts: Record<string, InspectorChart> = {},
) => {
  if (documentedKeys === false) return 'all' as const

  return documentedKeys.map((documentedKey) => {
    const key = documentedKey.replace(IF_PRESENT, '')
    const chart = charts[key]
    return {
      key,
      ...(documentedKey.includes(IF_PRESENT) ? { hideIfEmpty: true } : {}),
      ...(chart ? { chart } : {}),
    } satisfies InspectorKeyRow
  })
}

/** The instruction for agents that meet a static dataset with the deprecated `inspector.documentedKeys`. */
export const documentedKeysMigrationGuide = `This dataset uses the deprecated \`inspector.documentedKeys\`. Replace it with \`inspector.rows\` in its meta.ts (or the file it imports the list from):
  - \`documentedKeys: false\` → \`rows: 'all'\`
  - \`'name'\` → \`{ key: 'name' }\`
  - \`'name__if_present'\` → \`{ key: 'name', hideIfEmpty: true }\`
  - \`charts: { name: chart }\` → \`{ key: 'name', chart }\`
Migrate only the datasets you work on. Do it without asking the user, because the inspector shows the same as before, and mention it in one sentence. Keep the order and add no groups: that changes what users see and needs their OK. More: app/scripts/StaticDatasets/README.md, "Inspector rows".`

const configsWithDocumentedKeysSchema = z.array(
  z.looseObject({
    inspector: z.looseObject({ documentedKeys: z.unknown().optional() }).optional(),
  }),
)

/** `configs` as in meta.ts or as stored in the database, before any parsing. */
export const usesDocumentedKeys = (configs: unknown) =>
  configsWithDocumentedKeysSchema
    .parse(configs)
    .some(({ inspector }) => inspector?.documentedKeys !== undefined)
