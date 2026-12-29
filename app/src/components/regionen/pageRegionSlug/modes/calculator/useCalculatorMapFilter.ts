import type { ExpressionSpecification } from 'maplibre-gl'
import { useMapParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useMapParam'
import {
  mapFilterExpression,
  mapFilterKeyIndex,
  mapFilterMatches,
} from '../../mapFilter/mapFilterConditions'
import { useMapFilter } from '../../mapFilter/useMapFilter'
import { type CalculatorDataset, calculatorPartKey } from './calculatorDatasets.const'
import { useCalculatorModeParam } from './useCalculatorModeParam'

const tableOfPart = (part: CalculatorDataset['parts'][number]) => part.layers[0]?.['source-layer']

/**
 * The sums are grouped by the tags of the dataset, so they can only take a condition on the values
 * of a tag they group by; the rest is `skipped` there. The map dims by the whole filter.
 * A paused filter does not apply.
 */
export const useCalculatorMapFilter = (
  dataset: (Pick<CalculatorDataset, 'parts'> & { groupByKeys: string[] }) | undefined,
) => {
  const { datasets, paused } = useMapFilter()
  const { calculatorMode, setCalculatorModeParam } = useCalculatorModeParam()
  const { mapParam } = useMapParam()

  const partFilters = (paused ? [] : (dataset?.parts ?? [])).flatMap((part) => {
    const table = tableOfPart(part)
    const mapDataset = datasets.find((candidate) => candidate.id === table)
    if (!table || mapDataset?.kind !== 'tilda' || mapDataset.conditions.length === 0) return []
    const summable = mapDataset.conditions.filter(
      (condition) => condition.kind === 'values' && dataset?.groupByKeys.includes(condition.key),
    )
    return [
      {
        partId: part.id,
        mapDataset,
        summable,
        skipped: mapDataset.conditions.filter((condition) => !summable.includes(condition)),
      },
    ]
  })
  const applies = partFilters.length > 0
  const enabled = applies && calculatorMode.mapFilter !== false

  const skipped = partFilters.flatMap(({ mapDataset, skipped: conditions }) => {
    const keyIndex = mapFilterKeyIndex(mapDataset.keys)
    return conditions.map(({ key }) => `${mapDataset.name} · ${keyIndex.get(key)?.label ?? key}`)
  })

  const rowMatches = (properties: Record<string, string>) => {
    if (!enabled) return true
    const entry = partFilters.find(({ partId }) => partId === properties[calculatorPartKey])
    return entry ? mapFilterMatches(entry.summable, properties) : true
  }

  // A paint expression cannot read the zoom outside of `step`/`interpolate`, so below the zoom
  // where the tiles hold the tags there is none.
  const expressionByPart = new Map<string, ExpressionSpecification>(
    enabled
      ? partFilters.flatMap(({ partId, mapDataset }) => {
          if (mapParam.zoom < mapDataset.minzoom) return []
          const expression = mapFilterExpression(mapDataset.conditions)
          return expression === true ? [] : [[partId, expression] as const]
        })
      : [],
  )

  const setEnabled = (next: boolean) =>
    setCalculatorModeParam({ ...calculatorMode, mapFilter: next ? undefined : false })

  return { applies, enabled, setEnabled, skipped, rowMatches, expressionByPart }
}
