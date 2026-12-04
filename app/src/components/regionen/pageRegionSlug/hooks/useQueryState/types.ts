export type UrlFeature = {
  id: number | string
  /** Registry source id (`url.ts`) or static dataset upload slug; parsed from the URL, a static dataset is the Adler-32 number of its slug. */
  sourceId: string | number
  /** Point `lng, lat` or bbox `minLng, minLat, maxLng, maxLat` */
  coordinates: [number, number] | [number, number, number, number]
}
