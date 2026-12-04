import type { ExpressionSpecification } from 'maplibre-gl'
import { interactivityConfiguration } from '@/components/regionen/pageRegionSlug/mapData/mapDataSources/generalization/interacitvityConfiguartion'
import { type MapFilterCondition, mapFilterExpression } from './mapFilterConditions'
import type { MapFilterTable } from './mapFilterDatasets.const'

/** Below this zoom the tiles of a table only hold its styling keys (`interactivityConfiguration`). */
export const mapFilterMinZoom = (table: Pick<MapFilterTable, 'table'>) =>
  interactivityConfiguration[table.table].minzoom

/**
 * `matching` for the styled layers (all features below `minzoom`), `rest` for the grey layer,
 * drawn from `minzoom` on. `undefined` when the conditions narrow nothing.
 */
export const mapFilterLayerFilter = (conditions: MapFilterCondition[], minzoom = 0) => {
  const expression = mapFilterExpression(conditions)
  if (expression === true) return undefined
  const matching: ExpressionSpecification =
    minzoom > 0 ? ['any', ['<', ['zoom'], minzoom], expression] : expression
  const rest: ExpressionSpecification = ['!', expression]
  return { matching, rest }
}
