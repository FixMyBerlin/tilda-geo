import { Fragment, useState } from 'react'
import { useIntl } from 'react-intl'
import { twJoin } from 'tailwind-merge'
import { getInspectorValueTranslationKey } from '@/data/topicDocs/inspector'
import type { CompositTableRow } from '../compositTableRows/types'
import { TagsTableRow } from '../TagsTableRow'
import { ConditionalFormattedValue } from '../translations/ConditionalFormattedValue'
import { cleanKey, KEY_IF_PRESENCE } from '../utils/cleanKey'
import { ValueDisclosure, ValueDisclosureButton, ValueDisclosurePanel } from '../ValueDisclosure'
import { ChartSwatch } from './ChartSwatch'
import type { InspectorShareBarChart } from './inspectorChart.schema'
import { parseShares, type Share } from './parseShares'

const DEFAULT_FALLBACK_COLOR = '#9ca3af' // gray-400
const REST_COLOR = '#e5e7eb' // gray-200
// Labels may end in a context like `path (footAndCyclewayShared_isolated)`; the color belongs to the value before it.
const TRAILING_CONTEXT = /\s*\([^()]*\)$/
const LABEL_WITH_CONTEXT = /^(.*?)\s*\(([^()]*)\)$/
const CONTEXT_SEPARATOR = ' / '

type Props = CompositTableRow & { chart: InspectorShareBarChart }

export const TagsTableRowShareBar = ({
  sourceId,
  tagKey: uncleanKey,
  properties,
  chart,
}: Props) => {
  const tagKey = cleanKey(uncleanKey)
  const value = properties[tagKey]
  const shares = parseShares(value)
  // The text lists the value of the feature first, so that entry is shown until another one is hovered.
  const [activeIndex, setActiveIndex] = useState(0)
  const intl = useIntl()

  if (!shares) {
    if (!value && uncleanKey.includes(KEY_IF_PRESENCE)) return null
    return <TagsTableRow sourceId={sourceId} tagKey={tagKey} tagValue={value ?? null} />
  }

  const colorOf = (share: Share) =>
    (share.isRest ? REST_COLOR : undefined) ??
    chart.colors[share.label] ??
    chart.colors[share.label.replace(TRAILING_CONTEXT, '')] ??
    chart.fallbackColor ??
    DEFAULT_FALLBACK_COLOR
  const translate = (tagValue: string) =>
    chart.translationKey ? (
      <ConditionalFormattedValue
        sourceId={sourceId}
        tagKey={chart.translationKey}
        tagValue={tagValue}
      />
    ) : (
      tagValue
    )
  const hasFullTranslation = (label: string) =>
    Boolean(
      chart.translationKey &&
      intl.messages[getInspectorValueTranslationKey(sourceId, chart.translationKey, label)!],
    )
  // A label with a translation of its own stays whole, `Fahrradstraße /-zone (Z 244)`. Otherwise value and
  // context are translated on their own, `path (mixedTrafficFoot)` → `Weg (Sonstige Wege)`. A context may
  // name several values, `path (a / b)`, each translated on its own.
  const labelOf = (share: Share) => {
    if (share.isRest) return 'Rest (Werte unter 1 %)'
    const [, valuePart, context] = share.label.match(LABEL_WITH_CONTEXT) ?? []
    if (!valuePart || !context || hasFullTranslation(share.label)) return translate(share.label)
    return (
      <>
        {translate(valuePart)} (
        {context.split(CONTEXT_SEPARATOR).map((part, index) => (
          <Fragment key={part}>
            {index > 0 && CONTEXT_SEPARATOR}
            {translate(part)}
          </Fragment>
        ))}
        )
      </>
    )
  }
  const activeShare = shares[activeIndex] ?? shares[0]!
  // The preview under the bar keeps to one line; the open panel lists every share in full. Without
  // `contain: inline-size` the unwrapped line would widen the table cell instead of ending in "…".
  const legendOf = (share: Share, oneLine = false) => (
    <div className={twJoin('flex items-start gap-1.5', oneLine && '[contain:inline-size]')}>
      <ChartSwatch color={colorOf(share)} />
      <span className={twJoin('min-w-0', oneLine ? 'truncate' : 'wrap-anywhere')}>
        {share.percentText} {labelOf(share)}
      </span>
    </div>
  )

  return (
    <TagsTableRow sourceId={sourceId} tagKey={tagKey}>
      <ValueDisclosure>
        <ValueDisclosureButton>
          <div
            className="flex h-3 w-full gap-px overflow-hidden rounded-sm"
            onPointerLeave={() => setActiveIndex(0)}
          >
            {shares.map((share, index) => (
              <div
                key={`${share.label}-${index}`}
                style={{ width: `${share.width}%`, backgroundColor: colorOf(share) }}
                // Closed, the bar dims all but the entry the line below describes; open, the list
                // names every entry, so the bar shows the same colors as the list
                className={twJoin(
                  'h-full min-w-0.5 transition-opacity',
                  activeIndex !== index && 'opacity-60 group-data-open/button:opacity-100',
                )}
                onPointerEnter={() => setActiveIndex(index)}
              />
            ))}
          </div>
          {/* Collapses while open, the panel then repeats this entry in full. Same timing as
              MotionCollapse, so the row does not jump when the line goes and the panel comes. */}
          <div className="grid grid-rows-[1fr] transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.4,0,0.2,1)] group-data-open/button:grid-rows-[0fr] group-data-open/button:opacity-0">
            <div className="overflow-hidden">
              <div className="pt-1">{legendOf(activeShare, true)}</div>
            </div>
          </div>
        </ValueDisclosureButton>
        <ValueDisclosurePanel>
          <ul className="space-y-0.5">
            {shares.map((share, index) => (
              <li key={`${share.label}-${index}`}>{legendOf(share)}</li>
            ))}
          </ul>
        </ValueDisclosurePanel>
      </ValueDisclosure>
    </TagsTableRow>
  )
}
