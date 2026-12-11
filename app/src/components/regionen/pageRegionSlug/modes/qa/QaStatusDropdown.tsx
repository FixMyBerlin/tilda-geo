import { useQaParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useQaParam'
import { ModeFilterPopover } from '../ModeFilterPopover'
import { modeFilterIcons } from '../ModeFilterSelect'
import { modeFilterCheckboxClassName, modeFilterCheckboxRowClassName } from '../modePanel.const'
import { userStatusConfig } from './detail/qaConfigs'
import { QaEvaluatorIcon } from './detail/QaEvaluatorIcon'
import { QA_STATUS_GROUPS, QA_STATUS_OPTIONS, resolvedQaStatusKeys } from './qaConfigStyles'

const StatusIcon = modeFilterIcons.status

/**
 * Compact "Status" filter, checkboxes grouped by `QA_STATUS_GROUPS`; the group headings are not
 * selectable. "Alle" excludes the single statuses. Each status shows who decides it: system or user.
 * A Popover, not a Menu: a Menu closes on Tab, so keyboard users could not reach the checkboxes.
 */
export const QaStatusDropdown = () => {
  const { qaParamData, toggleStatus, clearStatuses } = useQaParam()

  const selectedKeys = resolvedQaStatusKeys(qaParamData.status)
  const selectedOptions = QA_STATUS_OPTIONS.filter((option) => selectedKeys?.includes(option.key))
  const selectedOption = selectedOptions.length === 1 ? selectedOptions[0] : undefined
  const selectedGroup = QA_STATUS_GROUPS.find(
    (group) =>
      selectedOptions.length > 1 &&
      QA_STATUS_OPTIONS.filter((option) => option.group === group).length ===
        selectedOptions.length &&
      selectedOptions.every((option) => option.group === group),
  )
  const triggerLabel = !selectedKeys
    ? 'Alle'
    : (selectedGroup ??
      (selectedOption
        ? selectedOption.userStatus
          ? userStatusConfig[selectedOption.userStatus].label
          : selectedOption.label
        : `${selectedOptions.length} ausgewählt`))

  return (
    <ModeFilterPopover label="Status" icon={StatusIcon} value={triggerLabel}>
      <label className={modeFilterCheckboxRowClassName}>
        <input
          type="checkbox"
          checked={!selectedKeys}
          onChange={clearStatuses}
          className={modeFilterCheckboxClassName}
        />
        <span>Alle</span>
      </label>
      {QA_STATUS_GROUPS.map((group) => (
        <fieldset key={group} className="space-y-0.5">
          <legend className="px-1 pt-1.5 pb-0.5 text-[11px] font-medium text-gray-500">
            {group}
          </legend>
          {QA_STATUS_OPTIONS.filter((option) => option.group === group).map((option) => (
            <label key={option.key} className={modeFilterCheckboxRowClassName}>
              <input
                type="checkbox"
                checked={selectedKeys?.includes(option.key) ?? false}
                onChange={() => toggleStatus(option.key)}
                className={modeFilterCheckboxClassName}
              />
              <QaEvaluatorIcon evaluatorType={option.userStatus === null ? 'SYSTEM' : 'USER'} />
              <span>{option.label}</span>
            </label>
          ))}
        </fieldset>
      ))}
    </ModeFilterPopover>
  )
}
