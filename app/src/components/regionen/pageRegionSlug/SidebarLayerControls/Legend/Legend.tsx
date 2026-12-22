import { useState } from 'react'
import { twJoin } from 'tailwind-merge'
import type { SubcategoryId } from '@/components/regionen/pageRegionSlug/mapData/typeId'
import type {
  FileMapDataSubcategoryHiddenStyle,
  FileMapDataSubcategoryStyle,
  FileMapDataSubcategoryStyleLegend,
} from '@/components/regionen/pageRegionSlug/mapData/types'
import { useMapFilterPatch } from '../../mapFilter/useMapFilterPatch'
import { createSubcatStyleKey } from '../../utils/sourceKeyUtils/sourceKeyUtilsTilda'
import { DetailToggle } from '../DetailToggle'
import { useExpanded, useExpandedActions } from '../expanded-store'
import { LegendIconArea } from './LegendIcons/LegendIconArea'
import { LegendIconCircle } from './LegendIcons/LegendIconCircle'
import { LegendIconHeatmap } from './LegendIcons/LegendIconHeatmap'
import { LegendIconLine } from './LegendIcons/LegendIconLine'
import { LegendIconText } from './LegendIcons/LegendIconText'
import type { LegendIconTypes } from './LegendIcons/types'
import { LegendNameDesc } from './LegendNameDesc'
import { type LegendFilter, useLegendMapFilter } from './useLegendMapFilter'

/** Longer legends start collapsed as an icon grid; expand to the full list. */
export const LEGEND_COMPACT_THRESHOLD = 3

type Props = {
  subcategoryId: SubcategoryId
  styleConfig: FileMapDataSubcategoryStyle | FileMapDataSubcategoryHiddenStyle | undefined
}

const iconFromLegend = (legend: FileMapDataSubcategoryStyleLegend) => {
  if (!legend?.style?.type && !legend?.style?.color) {
    console.warn('pickIconFromLegend: missing data', {
      type: legend?.style?.type,
      style: legend?.style?.color,
    })
    return null
  }
  const { type, color, width, dasharray } = legend.style
  return iconByStyle({ type, color, width, dasharray })
}

const iconByStyle = ({
  type,
  color,
  width,
  dasharray,
}: {
  type: LegendIconTypes
  color: FileMapDataSubcategoryStyleLegend['style']['color']
  width?: FileMapDataSubcategoryStyleLegend['style']['width']
  dasharray?: FileMapDataSubcategoryStyleLegend['style']['dasharray']
}) => {
  switch (type) {
    case 'line':
      return (
        <LegendIconLine color={color} width={width || 4} strokeDasharray={dasharray?.join(',')} />
      )
    // TODO: Rename to lineBorder and introduce circleBorder, maybe fillBorder
    // TOOD: And maybe rename fill to area or square?
    case 'border':
      return (
        <div className="relative h-full w-full">
          <div className="absolute inset-0.5 z-10">
            <LegendIconLine color="white" width={4} strokeDasharray={dasharray?.join(',')} />
          </div>
          <div className="absolute inset-0 z-0">
            <LegendIconLine color={color} width={7} strokeDasharray={dasharray?.join(',')} />
          </div>
        </div>
      )
    case 'circle':
      return <LegendIconCircle color={color} className="h-full w-full" />
    case 'fill':
      return <LegendIconArea color={color} />
    case 'text':
      return <LegendIconText color={color} />
    case 'heatmap':
      return <LegendIconHeatmap color={color} />
    case 'symbol':
      return <LegendIconText color={color} />
    default:
      return <>TODO</>
  }
}

/**
 * Layer-config legend names may include light HTML (`<br>`, `&nbsp;`). The hover label and
 * `aria-label` need plain text.
 */
const legendLabelPlain = (name: string) =>
  new DOMParser().parseFromString(name, 'text/html').body.textContent?.trim() ?? ''

type LegendsProps = {
  legends: FileMapDataSubcategoryStyleLegend[]
  /** Only for legends whose entries have a `filter`. */
  legendFilter: ReturnType<typeof useLegendMapFilter> | undefined
}

/** A swatch with a filter: hovering previews it on the map, a click toggles it. */
const FilterSwatch = ({
  legend,
  filter,
  outOfView,
  className,
}: {
  legend: FileMapDataSubcategoryStyleLegend
  filter: LegendFilter
  outOfView: boolean
  className: string
}) => {
  const { isSet, toggle, hoverProps } = useMapFilterPatch(
    { [filter.table]: { [filter.key]: filter.condition } },
    { previewOn: 'hover' },
  )
  const label = legendLabelPlain(legend.name)
  return (
    <button
      type="button"
      {...hoverProps}
      onClick={toggle}
      aria-pressed={isSet}
      aria-label={outOfView ? `${label}, nicht im Ausschnitt` : label}
      className={twJoin(
        className,
        // The ring grows outwards and moves nothing.
        'cursor-pointer rounded-xs hover:bg-black/5 hover:ring-2 hover:not-aria-pressed:ring-black/5 aria-pressed:ring-2 aria-pressed:ring-yellow-500',
        // Entries the view does not hold are greyed out until hovered.
        outOfView && 'opacity-40 grayscale hover:opacity-100 hover:grayscale-0',
      )}
    >
      <div className="size-3.5">{iconFromLegend(legend)}</div>
    </button>
  )
}

const LegendSwatch = ({
  legend,
  legendFilter,
  className,
}: {
  legend: FileMapDataSubcategoryStyleLegend
  legendFilter: LegendsProps['legendFilter']
  className: string
}) => {
  if (legend.filter && legendFilter) {
    return (
      <FilterSwatch
        legend={legend}
        filter={legend.filter}
        outOfView={legendFilter.isOutOfView(legend.filter)}
        className={className}
      />
    )
  }

  return (
    <div className={className}>
      <div className="size-3.5">{iconFromLegend(legend)}</div>
    </div>
  )
}

/**
 * Container query: two columns once the legend has room (e.g. the mobile layer sheet); the narrower
 * desktop sidebar stays a single column.
 */
const LegendList = ({ legends, legendFilter }: LegendsProps) => (
  <div className="grid grid-cols-1 gap-x-4 gap-y-1.5 @[17rem]:grid-cols-2">
    {legends.map((legendData) => (
      <div className="group relative flex items-start gap-1.5" key={legendData.id}>
        <LegendSwatch
          legend={legendData}
          legendFilter={legendFilter}
          className="-m-0.75 flex size-5 flex-none items-center justify-center"
        />
        <LegendNameDesc name={legendData.name} desc={legendData.desc} />
      </div>
    ))}
  </div>
)

const LegendCompactGrid = ({ legends, legendFilter }: LegendsProps) => {
  const [shown, setShown] = useState<FileMapDataSubcategoryStyleLegend>()
  return (
    // Negative margin: cells pad the swatch for the hover target; without it the swatches sit
    // further from the toggle and the left edge than the icons of the detailed list.
    <div
      className="relative -m-0.75 grid w-full grid-cols-[repeat(auto-fill,minmax(1.25rem,1.25rem))]"
      // After a tap the label stays, so touch shows the name of the swatch just tapped.
      onPointerLeave={(event) => event.pointerType !== 'touch' && setShown(undefined)}
      onBlur={() => setShown(undefined)}
    >
      {/* One label in a fixed spot above the grid, so it never covers the next swatch. */}
      {shown && (
        <div
          aria-hidden
          className="pointer-events-none absolute right-0 bottom-full z-10 mb-0.5 w-max max-w-full rounded bg-gray-900/90 px-1.5 py-0.5 text-xs text-white shadow-md"
        >
          {legendLabelPlain(shown.name)}
        </div>
      )}
      {legends.map((legendData) => (
        <div
          key={legendData.id}
          onPointerEnter={() => setShown(legendData)}
          onFocus={() => setShown(legendData)}
        >
          <LegendSwatch
            legend={legendData}
            legendFilter={legendFilter}
            className="flex size-5 items-center justify-center"
          />
        </div>
      ))}
    </div>
  )
}

const LegendEntries = ({ compact, ...props }: LegendsProps & { compact: boolean }) => {
  if (compact) return <LegendCompactGrid {...props} />

  return <LegendList {...props} />
}

/** Only legends with filters read the map filter and count their entries in the view. */
const FilterLegendEntries = (props: Omit<Parameters<typeof LegendEntries>[0], 'legendFilter'>) => (
  <LegendEntries {...props} legendFilter={useLegendMapFilter(props.legends)} />
)

/**
 * Legend entries with the compact ⇄ detailed toggle; shared by TILDA layers and static datasets.
 * `legendKey` identifies the legend in the session store that remembers the expanded state.
 */
export const LegendItems = ({
  legendKey,
  legends,
  showToggle = true,
}: {
  legendKey: string
  legends: FileMapDataSubcategoryStyleLegend[]
  /** Off when the caller renders its own toggle for the same `legendKey`. */
  showToggle?: boolean
}) => {
  const expanded = useExpanded(legendKey)
  const { expand, collapse } = useExpandedActions()

  const canToggle = legends.length > LEGEND_COMPACT_THRESHOLD
  const compact = canToggle && !expanded

  return (
    <div className="@container space-y-1.5">
      {canToggle && showToggle && (
        <DetailToggle
          expanded={expanded}
          onToggle={() => (expanded ? collapse(legendKey) : expand(legendKey))}
          label={expanded ? 'Kompakte Legende' : 'Detaillierte Legende'}
        />
      )}
      {legends.some((legend) => legend.filter) ? (
        // `key`: the counts of another legend must not grey out the entries while new ones load.
        <FilterLegendEntries key={legendKey} legends={legends} compact={compact} />
      ) : (
        <LegendEntries legends={legends} compact={compact} legendFilter={undefined} />
      )}
    </div>
  )
}

export const Legend = ({ subcategoryId, styleConfig }: Props) => {
  const legends = styleConfig?.legends

  // Guard: Hide UI when no legends present for active style
  if (!styleConfig || !legends?.length) {
    return null
  }

  return (
    <section className="relative mt-2 mb-1">
      <header className="sr-only">Legende</header>
      <LegendItems
        legendKey={createSubcatStyleKey(subcategoryId, styleConfig.id)}
        legends={legends}
      />
    </section>
  )
}
