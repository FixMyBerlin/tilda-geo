import { WeekChart } from '../weekChart/WeekChart'
import { type Direction, type MaxspeedEntry, maxspeedWeek, type Speed } from './maxspeedWeek'

// The colors of the map style "Höchstgeschwindigkeit", per lower bound of its legend
const SPEED_COLORS: [number, string][] = [
  [80, '#b80505'],
  [60, '#e92d07'],
  [50, '#fc7c40'],
  [40, '#eeb449'],
  [30, '#2cb587'],
  [0, '#08aec4'],
]
const NO_LIMIT_COLOR = '#6b7280'

const speedColor = (speed: Speed) =>
  speed === 'none'
    ? NO_LIMIT_COLOR
    : (SPEED_COLORS.find(([bound]) => speed >= bound)?.[1] ?? NO_LIMIT_COLOR)

type Props = {
  details: string
  formatNumber: (value: number) => string
  directionLabel: (direction: Direction) => string
}

/** The speeds of `maxspeed_details` as a week, colored like the map style, and the other conditions. */
export default function MaxspeedWeekChart({ details, formatNumber, directionLabel }: Props) {
  const week = maxspeedWeek(details)
  if (week.directions.length === 0 && week.conditions.length === 0) return null

  const speedText = (speed: Speed) =>
    speed === 'none' ? 'keine Begrenzung' : `${formatNumber(speed)} km/h`
  const runStyle = ({ speed, entry }: MaxspeedEntry) => ({
    color: speedColor(speed),
    text: speed === 'none' ? '∞' : formatNumber(speed),
    // Dark text on the light colors below 50 km/h
    darkText: speed !== 'none' && speed < 50,
    tooltip: `${speedText(speed)}\nOSM: ${entry}`,
  })

  return (
    <div className="space-y-2 pb-1">
      {week.directions.length > 0 && (
        <WeekChart
          blocks={week.directions.map(({ direction, rows }) => ({
            key: direction ?? 'both',
            label: direction && directionLabel(direction),
            rows,
          }))}
          runStyle={runStyle}
        />
      )}
      {week.conditions.length > 0 && (
        <ul className="list-disc pl-3">
          {week.conditions.map(({ direction, speed, condition }, index) => (
            <li key={index}>
              {speedText(speed)} <code className="wrap-break-word">({condition})</code>
              {direction && `, ${directionLabel(direction)}`}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
