import { motion } from 'motion/react'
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
  const firstShare = shares[0]!
  const activeShare = shares[activeIndex] ?? firstShare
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
        <ValueDisclosureButton hasBody={shares.length > 1}>
          {/* One label line high; `pt-0.5` centers the bar on the lowercase letters */}
          <div className="flex h-4 items-center pt-0.5">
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
                    activeIndex !== index && 'opacity-35 group-data-open/button:opacity-100',
                  )}
                  onPointerEnter={() => setActiveIndex(index)}
                />
              ))}
            </div>
          </div>
          {/* Stays in place when open, showing the first entry in full above the panel's list, so only
              the panel's height animates */}
          <div className="pt-0.5 text-xs leading-tight">
            <motion.div
              key={activeIndex}
              initial={{ opacity: 0.2 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.15 }}
              className="group-data-open/button:hidden"
            >
              {legendOf(activeShare, true)}
            </motion.div>
            <div className="hidden group-data-open/button:block">{legendOf(firstShare)}</div>
          </div>
        </ValueDisclosureButton>
        <ValueDisclosurePanel>
          {/* Same gap to the first line as between the entries */}
          <ul className="-mt-0.5 space-y-0.5">
            {shares.slice(1).map((share, index) => (
              <li key={`${share.label}-${index}`}>{legendOf(share)}</li>
            ))}
          </ul>
        </ValueDisclosurePanel>
      </ValueDisclosure>
    </TagsTableRow>
  )
}
