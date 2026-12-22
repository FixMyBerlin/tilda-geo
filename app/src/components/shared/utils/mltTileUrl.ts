/** Accept header that Martin answers with MapLibre Tiles (MLT) instead of MVT, see docs/Tile-Cache.md. */
export const mltAcceptHeader = 'application/vnd.maplibre-tile'

/**
 * URL for a `<Source encoding="mlt">`, a tile template or a TileJSON (Martin copies the query into
 * its tile URLs). MapLibre asks for MLT with the Accept header; the parameter does not select the
 * format. It only gives MLT an own entry in the browser cache, which may still hold MVT bytes for
 * the plain URL.
 */
export const mltTileUrl = (url: string) => `${url}?encoding=mlt`
