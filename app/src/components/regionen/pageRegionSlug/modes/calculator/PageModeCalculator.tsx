import { ModeCollectionSelect } from '../ModeCollectionSelect'
import { ModePanel } from '../ModePanel'
import { CalculatorFilterBar } from './CalculatorFilterBar'
import { CalculatorMapFilterToggle } from './CalculatorMapFilterToggle'
import { CalculatorPanelActions } from './CalculatorPanelActions'
import { CalculatorResult } from './CalculatorResult'
import { useCalculatorDatasets } from './useCalculatorDatasets'
import { useCalculatorMapFilter } from './useCalculatorMapFilter'

/**
 * Summieren mode: draw areas on the map (`CalculatorMap`) and read the totals of the selected
 * dataset here. A click on a value of the breakdown narrows the sum to it; the
 * filter line also sets how the features are colored. Nothing is stored;
 * areas, dataset and filter live in the URL (`sum`), so a calculation is shared by
 * its link.
 */
export const PageModeCalculator = () => {
  const {
    datasets,
    activeDataset,
    selectDataset,
    filter,
    toggleFilter,
    clearFilter,
    style,
    setStyle,
  } = useCalculatorDatasets()
  const mapFilter = useCalculatorMapFilter(activeDataset)

  return (
    <ModePanel
      title="Summieren"
      subtitle={activeDataset?.name}
      actions={activeDataset ? <CalculatorPanelActions /> : undefined}
      collection={
        datasets.length > 1 && activeDataset ? (
          <ModeCollectionSelect
            aria-label="Datensatz wählen"
            value={activeDataset.id}
            options={datasets.map((dataset) => ({
              value: dataset.id,
              label: dataset.name,
            }))}
            onChange={selectDataset}
          />
        ) : undefined
      }
      filter={
        activeDataset ? (
          <div className="flex flex-col items-start gap-1.5">
            <CalculatorFilterBar
              parts={activeDataset.parts}
              groupByKeys={activeDataset.groupByKeys}
              style={style}
              onStyleChange={setStyle}
              filter={filter}
              onToggleFilter={toggleFilter}
              onClearFilter={clearFilter}
            />
            {mapFilter.applies ? (
              <CalculatorMapFilterToggle
                enabled={mapFilter.enabled}
                setEnabled={mapFilter.setEnabled}
                skipped={mapFilter.skipped}
              />
            ) : null}
          </div>
        ) : undefined
      }
    >
      {activeDataset ? (
        <CalculatorResult
          dataset={activeDataset}
          filter={filter}
          onToggleFilter={toggleFilter}
          rowMatchesMapFilter={mapFilter.rowMatches}
        />
      ) : null}
    </ModePanel>
  )
}
