import { FormattedNumber } from 'react-intl'
import type { CompositTableRow } from '../compositTableRows/types'
import { TagsTableRow } from '../TagsTableRow'
import { ChartSwatch } from './ChartSwatch'
import type { InspectorPieChart } from './inspectorChart.schema'
import { pieSlices } from './pieSlices'

type Props = CompositTableRow & { chart: InspectorPieChart }

export const TagsTableRowPie = ({ sourceId, tagKey, properties, chart }: Props) => {
  const slices = pieSlices(chart, properties)
  const total = slices.reduce((sum, slice) => sum + slice.value, 0)

  if (!slices.length) {
    return <TagsTableRow sourceId={sourceId} tagKey={tagKey} tagValue={null} />
  }

  const gradientStops = slices.map((slice, index) => {
    const start = slices.slice(0, index).reduce((sum, { value }) => sum + value, 0)
    return `${slice.color} ${(start / total) * 100}% ${((start + slice.value) / total) * 100}%`
  })

  return (
    <TagsTableRow sourceId={sourceId} tagKey={tagKey}>
      <div className="flex items-center gap-3">
        <div
          role="img"
          aria-label={slices
            .map((slice) => `${slice.label}: ${slice.value}${chart.unit ? ` ${chart.unit}` : ''}`)
            .join(', ')}
          className="size-14 shrink-0 rounded-full"
          style={{ background: `conic-gradient(${gradientStops.join(', ')})` }}
        />
        <ul className="min-w-0 space-y-0.5">
          {slices.map((slice) => (
            <li key={slice.key} className="flex items-start gap-1.5">
              <ChartSwatch color={slice.color} />
              <span>
                {slice.label}: <FormattedNumber value={slice.value} />
                {chart.unit ? ` ${chart.unit}` : null}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </TagsTableRow>
  )
}
