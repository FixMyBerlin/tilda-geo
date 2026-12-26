import {
  AGE_BAND_COLORS,
  ageBandColorExpression,
  type DateRange,
  parseIsoDateStartMs,
  PHOTO_TYPE_COLORS,
  photoTypeColorExpression,
  type PhotoTypeFilter,
  yearsAgoMs,
} from '@osm-editor-kit/street-imagery'
import {
  DEFAULT_MAX_AGE_YEARS,
  type StreetImageryStyleId,
} from '@osm-editor-kit/street-imagery/url-param'
import type { DataDrivenPropertyValueSpecification } from 'maplibre-gl'

type StreetImageryStyle = {
  name: string
  /** Entries with a `photoType` filter the photos to that type when clicked. */
  legend: { id: string; name: string; color: string; photoType?: PhotoTypeFilter }[]
  /** Colour of the view shapes; zoomed out also of dots and lines. */
  color: DataDrivenPropertyValueSpecification<string>
}

/** Fixed at load, so the layer paint stays the same between renders. */
const LOADED_AT = Date.now()

export const streetImageryStyleNames: Record<StreetImageryStyleId, string> = {
  type: 'Fototyp',
  age: 'Alter',
}

export const getStreetImageryStyle = (
  styleId: StreetImageryStyleId,
  date: DateRange,
): StreetImageryStyle => {
  if (styleId === 'type') {
    return {
      name: streetImageryStyleNames.type,
      legend: [
        {
          id: 'flat',
          name: 'Klassische Fotos',
          color: PHOTO_TYPE_COLORS.flat,
          photoType: 'flat',
        },
        {
          id: 'panorama',
          name: '360° Fotos',
          color: PHOTO_TYPE_COLORS.panorama,
          photoType: 'pano',
        },
      ],
      color: photoTypeColorExpression,
    }
  }

  // The colours run from the start of the date filter to today, so they fit any filter.
  const cutoff = date.from
    ? parseIsoDateStartMs(date.from)
    : yearsAgoMs(DEFAULT_MAX_AGE_YEARS, LOADED_AT)
  return {
    name: streetImageryStyleNames.age,
    legend: [
      { id: 'new', name: 'Neueste', color: AGE_BAND_COLORS.new },
      { id: 'mid', name: 'Mittel', color: AGE_BAND_COLORS.mid },
      { id: 'old', name: 'Ältere', color: AGE_BAND_COLORS.old },
      ...(date.from
        ? []
        : [{ id: 'outdated', name: 'Älter als 2 Jahre', color: AGE_BAND_COLORS.outdated }]),
    ],
    color: ageBandColorExpression(
      cutoff,
      LOADED_AT,
    ) as DataDrivenPropertyValueSpecification<string>,
  }
}
