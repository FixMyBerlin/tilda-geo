export type UrlFeature = {
  id: number | string
  sourceId: string
  /** Point `lng, lat` or bbox `minLng, minLat, maxLng, maxLat` */
  coordinates: [number, number] | [number, number, number, number]
}
