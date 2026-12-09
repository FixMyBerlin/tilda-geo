import { Fragment } from 'react'
import { twJoin } from 'tailwind-merge'
import { Tooltip } from '@/components/shared/Tooltip/Tooltip'
import { MINUTES_PER_SLOT, SLOTS_PER_DAY, type WeekRow } from './weekSlots'

const AXIS_HOURS = [0, 6, 12, 18, 24]
// Runs shorter than 3 hours have no room for a text
const MIN_TEXT_SLOTS = (3 * 60) / MINUTES_PER_SLOT

const time = (slot: number) => {
  const minutes = slot * MINUTES_PER_SLOT
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`
}

const percent = (slot: number) => `${(slot / SLOTS_PER_DAY) * 100}%`

type WeekChartBlock<T> = { key: string; label?: string; rows: WeekRow<T>[] }
// How a run of a value looks: its color, a short text inside the bar and the text of its tooltip
type WeekChartStyle = { color: string; text?: string; darkText?: boolean; tooltip: string }

type Props<T> = {
  blocks: WeekChartBlock<T>[]
  runStyle: (value: T) => WeekChartStyle
}

/**
 * A small week: per block one bar per group of days, 0:00–24:00 from left to right. Hovering or
 * focusing a stretch shows its days, time and `tooltip`.
 */
export const WeekChart = <T,>({ blocks, runStyle }: Props<T>) => {
  return (
    <div className="grid grid-cols-[auto_1fr] items-center gap-x-1.5 gap-y-px">
      {blocks.map(({ key, label, rows }, index) => (
        <Fragment key={key}>
          {label && (
            <p className={twJoin('col-span-2 font-medium', index > 0 && 'mt-1.5')}>{label}</p>
          )}
          {rows.map(({ days, runs }) => (
            <Fragment key={days}>
              <span className="text-[10px] leading-3 whitespace-nowrap">{days}</span>
              <div className="relative h-3.5 overflow-hidden rounded-sm bg-gray-100">
                {runs.map((run) => {
                  const style = runStyle(run.value)
                  const tooltip = `${days} ${time(run.from)}–${time(run.to)}: ${style.tooltip}`
                  return (
                    <div
                      key={run.from}
                      className="absolute inset-y-0"
                      style={{
                        left: percent(run.from),
                        width: percent(run.to - run.from),
                        backgroundColor: style.color,
                      }}
                    >
                      <Tooltip text={tooltip} className="size-full">
                        <span
                          tabIndex={0}
                          aria-label={tooltip}
                          className={twJoin(
                            'flex size-full cursor-help items-center justify-center text-[9px] leading-none font-medium',
                            'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-900',
                            style.darkText ? 'text-gray-900' : 'text-white',
                          )}
                        >
                          {run.to - run.from >= MIN_TEXT_SLOTS && style.text}
                        </span>
                      </Tooltip>
                    </div>
                  )
                })}
              </div>
            </Fragment>
          ))}
        </Fragment>
      ))}
      <span />
      <div className="relative h-2.5 text-[9px] leading-none whitespace-nowrap text-gray-400">
        {AXIS_HOURS.map((hour, index) => (
          <span
            key={hour}
            className={twJoin(
              'absolute',
              index === AXIS_HOURS.length - 1
                ? '-translate-x-full'
                : index > 0 && '-translate-x-1/2',
            )}
            style={{ left: `${(hour / 24) * 100}%` }}
          >
            {hour}:00
          </span>
        ))}
      </div>
    </div>
  )
}
