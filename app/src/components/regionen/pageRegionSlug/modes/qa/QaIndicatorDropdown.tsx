import { useQaParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useQaParam'
import type { QaIndicator } from '@/server/qa-configs/schemas/qaIndicatorsSchema'
import { ModeFilterPopover } from '../ModeFilterPopover'
import { modeFilterIcons } from '../ModeFilterSelect'
import { modeFilterCheckboxClassName, modeFilterCheckboxRowClassName } from '../modePanel.const'

const AttributesIcon = modeFilterIcons.category

type Props = {
  indicators: QaIndicator[]
}

/**
 * Compact "Attribute" filter, checkboxes over `QaConfig.indicators`. Closed: current choice
 * (Alle, or a count). Open: one checkbox per indicator plus "Alle Attribute" (the default — no
 * indicator keys in the URL). The map color and cell list use the worst status among the
 * selected indicators (`worstQaIndicatorStatus`).
 */
export const QaIndicatorDropdown = ({ indicators }: Props) => {
  const { qaParamData, toggleIndicator, clearIndicators } = useQaParam()

  if (indicators.length === 0) return null

  const allKeys = indicators.map((indicator) => indicator.key)
  const selectedKeys = qaParamData.ind && qaParamData.ind.length > 0 ? qaParamData.ind : allKeys
  const noFilterActive = selectedKeys.length === allKeys.length

  const triggerLabel = noFilterActive
    ? 'Alle'
    : selectedKeys.length === 1
      ? '1 ausgewählt'
      : `${selectedKeys.length} ausgewählt`

  return (
    <ModeFilterPopover label="Attribute" icon={AttributesIcon} value={triggerLabel}>
      {indicators.map((indicator) => {
        const isSelected = selectedKeys.includes(indicator.key)
        return (
          <label key={indicator.key} className={modeFilterCheckboxRowClassName}>
            <input
              type="checkbox"
              checked={isSelected}
              onChange={() => toggleIndicator(indicator.key, allKeys)}
              className={modeFilterCheckboxClassName}
            />
            <span>{indicator.label}</span>
          </label>
        )
      })}
      <label className={modeFilterCheckboxRowClassName}>
        <input
          type="checkbox"
          checked={noFilterActive}
          onChange={clearIndicators}
          className={modeFilterCheckboxClassName}
        />
        <span>Alle Attribute</span>
      </label>
    </ModeFilterPopover>
  )
}
