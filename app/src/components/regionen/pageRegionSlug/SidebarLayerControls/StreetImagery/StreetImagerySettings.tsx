import { isIsoDate } from '@osm-editor-kit/street-imagery'
import {
  PhotoDateRangeFilter,
  StreetImageryLocaleProvider,
  useStreetImageryCapturedAt,
} from '@osm-editor-kit/street-imagery-react'
import {
  DEFAULT_MAX_AGE_YEARS,
  STREET_IMAGERY_STYLE_IDS,
} from '@osm-editor-kit/street-imagery/url-param'
import { useState } from 'react'
import { twJoin, twMerge } from 'tailwind-merge'
import { useMapParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useMapParam'
import {
  mapControlButtonGroupSegmentClassName,
  mobileControlButtonClassName,
} from '../../mobile/mobileControlButton.const'
import {
  getStreetImageryStyle,
  streetImageryStyleNames,
} from '../../streetImagery/streetImageryStyles'
import { useStreetImageryParam } from '../../streetImagery/useStreetImageryParam'

const DATE_INPUTS_ID = 'street-imagery-date-inputs'
const dateInputs = [
  { key: 'from', label: 'Von' },
  { key: 'to', label: 'Bis' },
] as const

const lineCount = (count: number) =>
  count === 1 ? '1 Aufnahmefahrt' : `${count.toLocaleString('de')} Aufnahmefahrten`

/** Colouring and date filter of the photo layers. */
export const StreetImagerySettings = () => {
  const { providers, style, date, photoType, setStyle, setDate, setPhotoType } =
    useStreetImageryParam()
  const { mapParam } = useMapParam()
  const { capturedAt, counts } = useStreetImageryCapturedAt({
    mapId: 'mainMap',
    zoom: mapParam.zoom,
    providers,
    photoType,
  })
  const [dateInputsOpen, setDateInputsOpen] = useState(false)

  if (providers.length === 0) {
    return (
      <p className="text-xs text-gray-500">
        Stil und Filter gelten für Mapillary und Panoramax. Aktiviere eine der beiden Ebenen.
      </p>
    )
  }

  return (
    <div className="space-y-2">
      <div>
        <p className="text-xs text-gray-500">Stil</p>
        {/* One connected toggle, as the buttons above. */}
        <div className="isolate mt-1 flex -space-x-px rounded-md shadow-sm">
          {STREET_IMAGERY_STYLE_IDS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={style === id}
              onClick={() => setStyle(id)}
              className={twMerge(
                mobileControlButtonClassName,
                mapControlButtonGroupSegmentClassName,
                'h-7 flex-1 cursor-pointer text-xs font-medium first:rounded-l-md last:rounded-r-md',
                style === id && 'z-10 bg-yellow-400 text-gray-950 hover:bg-yellow-400',
              )}
            >
              {streetImageryStyleNames[id]}
            </button>
          ))}
        </div>
        <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-gray-700">
          {getStreetImageryStyle(style, date).legend.map((entry) => {
            const dot = (
              <span
                className="size-2.5 flex-none rounded-full"
                style={{ backgroundColor: entry.color }}
              />
            )
            if (!entry.photoType) {
              return (
                <li key={entry.id} className="flex items-center gap-1">
                  {dot}
                  {entry.name}
                </li>
              )
            }
            const only = photoType === entry.photoType
            return (
              <li key={entry.id}>
                <button
                  type="button"
                  aria-pressed={only}
                  title={only ? 'Wieder alle Fotos zeigen' : `Nur ${entry.name} zeigen`}
                  onClick={() => setPhotoType(only ? undefined : entry.photoType)}
                  className={twJoin(
                    '-mx-1 flex cursor-pointer items-center gap-1 rounded px-1 hover:bg-yellow-100',
                    only && 'bg-yellow-400 text-gray-950 hover:bg-yellow-400',
                    photoType && !only && 'text-gray-400 line-through',
                  )}
                >
                  {dot}
                  {entry.name}
                </button>
              </li>
            )
          })}
        </ul>
        {/* The legend of the other style has no type entries: the filter stays visible here. */}
        {photoType && style !== 'type' && (
          <p className="mt-1 text-xs text-gray-700">
            Nur {photoType === 'pano' ? '360° Fotos' : 'klassische Fotos'} ·{' '}
            <button
              type="button"
              onClick={() => setPhotoType(undefined)}
              className="cursor-pointer underline decoration-gray-300 underline-offset-2 hover:text-gray-950"
            >
              alle zeigen
            </button>
          </p>
        )}
      </div>

      <div>
        <div className="flex items-baseline justify-between gap-2 text-xs">
          <p className="text-gray-500">Filter</p>
          <button
            type="button"
            aria-expanded={dateInputsOpen}
            aria-controls={DATE_INPUTS_ID}
            onClick={() => setDateInputsOpen(!dateInputsOpen)}
            className="cursor-pointer text-gray-700 underline decoration-gray-300 underline-offset-2 hover:text-gray-950"
          >
            nach Datum
          </button>
        </div>
        {/* Zoomed out the marks count track lines, not photos: say so in their tooltips. */}
        <StreetImageryLocaleProvider
          locale="de"
          messages={counts === 'lines' ? { dateFilter: { photoCount: lineCount } } : undefined}
        >
          <PhotoDateRangeFilter
            value={date}
            onChange={setDate}
            capturedAt={capturedAt}
            recommendedMaxAgeYears={DEFAULT_MAX_AGE_YEARS}
            // The panel is narrow: fewer years give the year lines and their labels room.
            maxYears={5}
            // Exact days are below, one row each, so the full date fits.
            dateInputs="none"
            allDatesAction={false}
          />
        </StreetImageryLocaleProvider>
        {dateInputsOpen && (
          <div id={DATE_INPUTS_ID} className="mt-1.5 space-y-1 text-xs text-gray-500">
            {dateInputs.map(({ key, label }) => (
              <label key={key} className="flex items-center gap-2">
                <span className="w-7 flex-none">{label}</span>
                <input
                  type="date"
                  value={date[key] ?? ''}
                  onChange={(event) => {
                    const day = event.target.value
                    if (day === '') setDate({ ...date, [key]: undefined })
                    else if (isIsoDate(day)) setDate({ ...date, [key]: day })
                  }}
                  className="min-w-0 flex-1 rounded-md border-gray-300 px-2 py-1 text-sm text-gray-900 focus:border-yellow-500 focus:ring-yellow-500"
                />
              </label>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
