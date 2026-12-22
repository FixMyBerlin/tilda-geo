import {
  createStreetImageryParamSchema,
  type StreetImageryParam as PackageStreetImageryParam,
} from '@osm-editor-kit/street-imagery/url-param'

/** Providers that show photos on the map. Their adapters are registered in `streetImageryConfig.ts`. */
export const streetImageryProviderIds = ['mapillary', 'panoramax'] as const
export type StreetImageryProviderId = (typeof streetImageryProviderIds)[number]

/** `?photos=` — street imagery on the map. Absent: off. An invalid part only drops itself. */
export const zodStreetImageryParam = createStreetImageryParamSchema(streetImageryProviderIds)

export type StreetImageryParam = PackageStreetImageryParam<StreetImageryProviderId>
