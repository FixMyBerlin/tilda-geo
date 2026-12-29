import { ChevronRightIcon, InformationCircleIcon } from '@heroicons/react/20/solid'
import { FunnelIcon, TrashIcon } from '@heroicons/react/24/outline'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { twJoin } from 'tailwind-merge'
import { useMapParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useMapParam'
import { useRegionSlug } from '@/components/regionen/pageRegionSlug/regionUtils/useRegionSlug'
import { frenchQuote } from '@/components/shared/text/Quotes'
import { mobileControlButtonClassName } from '../mobile/mobileControlButton.const'
import { ModeFilterPopover } from '../modes/ModeFilterPopover'
import {
  type PropertyFilterCondition,
  rangeCondition,
  valuesCondition,
} from '../modes/propertyFilter/propertyFilterCondition'
import {
  initialPropertyFilterRangeMode,
  PropertyFilterRange,
} from '../modes/propertyFilter/PropertyFilterRange'
import { PropertyFilterValues } from '../modes/propertyFilter/PropertyFilterValues'
import { routeRelationsKey } from '../routeRelations/routeRelations'
import { useRouteRelationLabels } from '../routeRelations/useRouteRelationLabels'
import { useIncompleteTiles } from '../zoomHint/useIncompleteTiles'
import { ZoomInfoIcon } from '../zoomHint/ZoomInfoIcon'
import type { MapFilterCondition } from './mapFilterConditions'
import type { MapFilterKey } from './mapFilterKeys'
import {
  formatMapFilterNumber,
  mapFilterConditionSummary,
  mapFilterCountSummary,
  mapFilterOtherLabel,
  mapFilterSelectedValues,
} from './mapFilterLabels'
import { mapFilterMissingValue, mapFilterOtherValue } from './mapFilterParam'
import { MapFilterText } from './MapFilterText'
import type { MapFilterDataset } from './useMapFilter'
import { useMapFilterValueCounts } from './useMapFilterValueCounts'

const COLLAPSED_ROWS = 8
/** Name and values of a chip up to about 320 px wide. */
const MAX_CHIP_CHARACTERS = 45

const chipClassName = twJoin(
  mobileControlButtonClassName,
  'h-8.5 justify-between gap-1 border-0 px-2 text-xs text-gray-700 hover:bg-yellow-50',
  // Hovering "Alle Filter löschen" highlights the chips it removes.
  'group-has-[[data-clear-all]:focus-visible]/chips:bg-yellow-50 group-has-[[data-clear-all]:hover]/chips:bg-yellow-50',
)

/** The "i" at the end of the heading of a text tag whose values the topic doc translates. */
const TextHintToggle = ({ open, onToggle }: { open: boolean; onToggle: () => void }) => (
  <button
    type="button"
    onClick={onToggle}
    aria-expanded={open}
    aria-label="Hinweis zur Textsuche"
    title="Hinweis zur Textsuche"
    className="-my-1 shrink-0 cursor-pointer rounded p-0.5 text-gray-400 hover:text-gray-700"
  >
    <InformationCircleIcon className="size-4" aria-hidden />
  </button>
)

/** Opened with `TextHintToggle`: the search reads the stored value, the doc translates it. */
const TextHint = ({ docTable }: { docTable: string }) => {
  const regionSlug = useRegionSlug()
  return (
    <p className="mx-1 mb-1 rounded bg-gray-50 px-1.5 py-1 text-[11px] leading-snug text-gray-600">
      Gesucht wird im englischen Originalwert, nicht in der Übersetzung. Die Werte stehen in der{' '}
      <Link
        to="/docs/$tableName"
        params={{ tableName: docTable }}
        // The docs page links back to the region.
        search={{ r: regionSlug }}
        target="_blank"
        className="underline hover:text-gray-900"
      >
        Dokumentation
      </Link>
      .
    </p>
  )
}

/**
 * A sub-key in the chip of its tag: a heading that opens its control, closed unless it has a
 * condition; closed, the heading shows the condition. A text tag has its hint at the end.
 */
const MapFilterSubKeySection = (props: Omit<ControlProps, 'rangeMode'>) => {
  const { filterKey, condition } = props
  const [open, setOpen] = useState(condition !== undefined)
  const [hintOpen, setHintOpen] = useState(false)
  return (
    <section className="mt-1 border-t border-gray-200 pt-1">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-1 rounded px-1 py-1 text-left text-[11px] hover:bg-gray-50"
        >
          <ChevronRightIcon
            className={twJoin(
              'size-3.5 shrink-0 text-gray-400 transition-transform',
              open && 'rotate-90',
            )}
            aria-hidden
          />
          <span className="font-semibold text-gray-600">{filterKey.label}</span>
          {!open && condition ? (
            <span className="min-w-0 truncate text-gray-900">
              {mapFilterConditionSummary(filterKey, condition)}
            </span>
          ) : null}
        </button>
        {open && filterKey.valuesDocTable ? (
          <TextHintToggle open={hintOpen} onToggle={() => setHintOpen(!hintOpen)} />
        ) : null}
      </div>
      {open ? (
        <>
          {hintOpen && filterKey.valuesDocTable ? (
            <TextHint docTable={filterKey.valuesDocTable} />
          ) : null}
          <MapFilterControl {...props} rangeMode="slider" />
        </>
      ) : null}
    </section>
  )
}

type ControlProps = {
  dataset: MapFilterDataset
  filterKey: MapFilterKey
  condition: MapFilterCondition | undefined
  onChange: (condition: PropertyFilterCondition | undefined) => void
  rangeMode: ReturnType<typeof initialPropertyFilterRangeMode>
  /** Once per chip. */
  showTotal?: boolean
  /** The names of ids that have one. */
  labels?: Map<string, string>
}

/** The values of a tag with how many features of the map view have each (tables only). */
const MapFilterValueControl = ({
  dataset,
  filterKey,
  condition,
  onChange,
  showTotal = false,
}: ControlProps) => {
  const counts = useMapFilterValueCounts(dataset, filterKey.key)
  const documented = filterKey.values.map((entry) => entry.value)
  const offered = [
    ...filterKey.values,
    ...(filterKey.kind === 'mixed'
      ? [{ value: mapFilterOtherValue, label: mapFilterOtherLabel }]
      : []),
    { value: mapFilterMissingValue },
  ]
  // A value the server did not list has no feature, unless it stopped listing (`truncated`):
  // then only the listed values have a count.
  const valueCounts =
    counts?.status === 'ok'
      ? Object.fromEntries(
          offered.flatMap(({ value }) => {
            if (value === mapFilterOtherValue) {
              if (counts.truncated) return []
              const other = Object.entries(counts.values)
                .filter(([entry]) => entry !== mapFilterMissingValue && !documented.includes(entry))
                .reduce((sum, [, count]) => sum + count, 0)
              return [[value, other]]
            }
            const count = counts.values[value]
            return count !== undefined || !counts.truncated ? [[value, count ?? 0]] : []
          }),
        )
      : undefined

  return (
    <>
      <PropertyFilterValues
        values={offered}
        selected={mapFilterSelectedValues(condition)}
        onChange={(values) => onChange(valuesCondition(values))}
        counts={valueCounts}
        collapseAfter={COLLAPSED_ROWS}
      />
      {showTotal && counts?.status === 'ok' ? (
        <p className="mt-1 border-t border-gray-200 px-1 pt-1 text-[11px] text-gray-500">
          {counts.matching.toLocaleString('de-DE')} von {counts.total.toLocaleString('de-DE')}{' '}
          Objekten im Kartenausschnitt
        </p>
      ) : null}
    </>
  )
}

/** Set from the inspector; the chip only takes entries out. */
const MapFilterIdsControl = ({ condition, onChange, labels }: ControlProps) => {
  const values = mapFilterSelectedValues(condition)
  return (
    <PropertyFilterValues
      values={values.map((value) => ({
        value,
        label: labels?.get(value),
      }))}
      selected={values}
      onChange={(next) => onChange(valuesCondition(next))}
      collapseAfter={COLLAPSED_ROWS}
    />
  )
}

const MapFilterControl = (props: ControlProps) => {
  const { filterKey, condition, onChange, rangeMode } = props
  switch (filterKey.kind) {
    case 'enum':
    case 'mixed':
    case 'list':
      return <MapFilterValueControl {...props} />
    case 'ids':
      return <MapFilterIdsControl {...props} />
    case 'text':
      return (
        <div className="flex flex-col gap-1.5 px-1 py-1">
          <MapFilterText
            filterKey={filterKey}
            text={condition?.kind === 'text' ? condition.q : ''}
            onChange={(text) => onChange(text === '' ? undefined : { q: text })}
          />
        </div>
      )
    case 'number':
      if (!filterKey.range) return null
      return (
        <PropertyFilterRange
          label={filterKey.label}
          bounds={filterKey.range}
          step={filterKey.range.step}
          value={condition?.kind === 'range' ? condition : {}}
          onChange={(next) => onChange(rangeCondition(next))}
          mode={rangeMode}
          formatValue={(value) => formatMapFilterNumber(filterKey, value)}
        />
      )
  }
}

type Props = {
  dataset: MapFilterDataset
  filterKey: MapFilterKey
  /** The conditions of the tag and its sub-keys, by key. */
  conditions: Map<string, MapFilterCondition>
  openOnMount: boolean
  onOpenedOnMount: () => void
  showDatasetName: boolean
  onChange: (key: string, condition: PropertyFilterCondition | undefined) => void
  onRemove: () => void
}

export const MapFilterChip = ({
  dataset,
  filterKey,
  conditions,
  openOnMount,
  onOpenedOnMount,
  showDatasetName,
  onChange,
  onRemove,
}: Props) => {
  const { mapParam } = useMapParam()
  const condition = conditions.get(filterKey.key)
  const labels = useRouteRelationLabels(
    filterKey.key === routeRelationsKey ? mapFilterSelectedValues(condition) : [],
  )
  const [rangeMode, setRangeMode] = useState(() =>
    initialPropertyFilterRangeMode(condition?.kind === 'range' ? condition : {}),
  )
  const [hintOpen, setHintOpen] = useState(false)
  const tooLow = mapParam.zoom < dataset.minzoom
  const incomplete = useIncompleteTiles(
    dataset.kind === 'static' && dataset.active ? dataset.renderedPmtilesUrl : undefined,
  )
  const withoutEffect = !dataset.active || tooLow
  const dependsOnZoom = dataset.active && (tooLow || incomplete !== undefined)
  const summaryOf = (countOnly: boolean) => {
    const textOf = (key: MapFilterKey, entry: MapFilterCondition | undefined) =>
      (countOnly ? mapFilterCountSummary(entry) : undefined) ??
      mapFilterConditionSummary(key, entry, labels)
    const subSummaries = filterKey.subKeys.flatMap((subKey) => {
      const subCondition = conditions.get(subKey.key)
      return subCondition ? [`${subKey.label}: ${textOf(subKey, subCondition)}`] : []
    })
    return [
      ...(condition || subSummaries.length === 0 ? [textOf(filterKey, condition)] : []),
      ...subSummaries,
    ].join(' · ')
  }
  const summary = summaryOf(false)
  const notice = !dataset.active
    ? `${frenchQuote(dataset.name)} ist ausgeblendet. Der Filter wirkt, sobald die Daten wieder auf der Karte sind.`
    : tooLow
      ? `Der Filter wirkt ab Zoomstufe ${dataset.minzoom}. Weiter draußen zeigt die Karte alle Daten.`
      : incomplete && `Auf der Karte können Treffer fehlen. ${incomplete}`
  const NoticeIcon = dependsOnZoom ? ZoomInfoIcon : InformationCircleIcon
  const label = `${dataset.name} · ${filterKey.label}`
  const chipName = showDatasetName ? label : filterKey.label
  const isLong = `${chipName}: ${summary}`.length > MAX_CHIP_CHARACTERS

  return (
    <ModeFilterPopover
      label={label}
      icon={FunnelIcon}
      triggerPrefix={chipName}
      value={isLong ? summaryOf(true) : summary}
      tooltip={notice ? `${label}: ${summary}\n${notice}` : `${label}: ${summary}`}
      active={conditions.size > 0}
      className="max-w-full min-w-0"
      triggerClassName={twJoin(chipClassName, withoutEffect && 'text-gray-400 opacity-80')}
      statusIcon={
        dependsOnZoom ? (
          <ZoomInfoIcon className="size-3.5 shrink-0 text-yellow-700" aria-hidden />
        ) : null
      }
      panelClassName="w-72 max-w-[calc(100vw-1rem)]"
      openOnMount={openOnMount}
      onOpenedOnMount={onOpenedOnMount}
      headingIcon={false}
      heading={
        <span className="flex min-w-0 flex-col text-xs">
          <span className="truncate font-normal text-gray-500">{dataset.name}</span>
          <span className="truncate">{filterKey.label}</span>
        </span>
      }
      headingAction={
        filterKey.kind === 'number' ? (
          <button
            type="button"
            onClick={() => setRangeMode(rangeMode === 'slider' ? 'numbers' : 'slider')}
            title={rangeMode === 'slider' ? 'Genaue Zahlen eingeben' : 'Mit dem Regler wählen'}
            className="cursor-pointer rounded px-1 font-normal text-gray-500 underline-offset-2 hover:text-gray-900 hover:underline"
          >
            {rangeMode === 'slider' ? 'Zahlen' : 'Regler'}
          </button>
        ) : filterKey.valuesDocTable ? (
          <TextHintToggle open={hintOpen} onToggle={() => setHintOpen(!hintOpen)} />
        ) : null
      }
    >
      {notice ? (
        <p className="mb-1 flex items-start gap-1 rounded bg-yellow-50 px-1.5 py-1 text-[11px] text-gray-700">
          <NoticeIcon className="mt-px size-4 shrink-0 text-yellow-700" aria-hidden />
          {notice}
        </p>
      ) : null}
      {hintOpen && filterKey.valuesDocTable ? (
        <TextHint docTable={filterKey.valuesDocTable} />
      ) : null}
      <MapFilterControl
        dataset={dataset}
        filterKey={filterKey}
        condition={condition}
        onChange={(next) => onChange(filterKey.key, next)}
        rangeMode={rangeMode}
        labels={labels}
        showTotal
      />
      {filterKey.subKeys.map((subKey) => (
        <MapFilterSubKeySection
          key={subKey.key}
          dataset={dataset}
          filterKey={subKey}
          condition={conditions.get(subKey.key)}
          onChange={(next) => onChange(subKey.key, next)}
        />
      ))}
      <div className="mt-1 border-t border-gray-200 pt-1">
        <button
          type="button"
          onClick={onRemove}
          className="flex w-full cursor-pointer items-center gap-1 rounded px-1 py-1 text-left text-xs text-gray-500 hover:bg-gray-50 hover:text-gray-900"
        >
          <TrashIcon className="size-3.5" aria-hidden="true" />
          Filter löschen
        </button>
      </div>
    </ModeFilterPopover>
  )
}
