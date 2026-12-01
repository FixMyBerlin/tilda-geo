"""Persists Flächenfinder results to PostGIS `space_finder.*` (keyed by run_id).

Geometries are transformed to EPSG:3857 (like TILDA's `public` tables)
so Martin's ST_AsMVT functions can work on them directly.
"""
from __future__ import annotations

import geopandas as gpd
from shapely.geometry import MultiPolygon

HEX_COLUMNS = [
    "run_id", "h3_id", "resolution", "geom",
    "mce_gesamtscore", "score_bedarf", "score_bebauung",
    "score_radweg", "score_zielorte",
    "score_hangneigung", "score_oepnv",
    "score_vegetation", "score_kreuzung", "score_parken", "score_tempo30", "score_platz", "score_fussgaengerzone",
    "score_bestand", "score_eigendaten", "score_bewohnerbedarf", "score_versiegelung",
    "versiegelung_anteil_pct", "cluster_area_m2",
    "eignungsklasse", "gebaeude", "fahrbahn", "hinterhof", "zu_steil", "eigendaten_ausschluss", "eigendaten_details",
]


def _write_hexagons(engine, frame: gpd.GeoDataFrame, run_id: int) -> int:
    """Write a hexagon grid (fine or aggregated) to PostGIS.

    Expects a `resolution` column in the frame; missing score columns are
    added as NULL.
    """
    if frame is None or not len(frame):
        return 0
    hx = frame.to_crs("EPSG:3857").rename_geometry("geom")
    hx["run_id"] = run_id
    for col in HEX_COLUMNS:
        if col not in hx.columns and col != "geom":
            hx[col] = None
    hx = hx.set_geometry("geom")[HEX_COLUMNS]
    hx.to_postgis("scenario_hexagons", engine, schema="space_finder", if_exists="append", index=False)
    return len(hx)


def _to_multipolygon(geom):
    if geom is None or geom.is_empty:
        return None
    if geom.geom_type == "Polygon":
        return MultiPolygon([geom])
    return geom


def write_results(
    engine,
    conn,
    run_id: int,
    hex_proj: gpd.GeoDataFrame,
    vegetation: gpd.GeoDataFrame | None = None,
    carriageways: gpd.GeoDataFrame | None = None,
    hex_agg: gpd.GeoDataFrame | None = None,
):
    """Write hexagons + vegetation + carriageway areas for `run_id`.

    `hex_proj` is the fine BASE grid, `hex_agg` the coarse aggregate for
    low zoom levels; both go into the same table with their respective
    `resolution`. Returns (hex_count, veg_count, carriageway_count), where
    `hex_count` only counts the fine (BASE) hexagons.
    """

    # Idempotency: remove any existing rows of this run.
    with conn.cursor() as cur:
        cur.execute("DELETE FROM space_finder.scenario_hexagons WHERE run_id = %s", (run_id,))
        cur.execute("DELETE FROM space_finder.scenario_vegetation WHERE run_id = %s", (run_id,))
        cur.execute("DELETE FROM space_finder.scenario_carriageways WHERE run_id = %s", (run_id,))

    hex_count = _write_hexagons(engine, hex_proj, run_id)
    _write_hexagons(engine, hex_agg, run_id)

    veg_count = 0
    if vegetation is not None and len(vegetation):
        vg = vegetation.to_crs("EPSG:3857")
        vg = vg.rename_geometry("geom")
        vg["geom"] = vg["geom"].apply(_to_multipolygon)
        vg = vg[vg["geom"].notna()]
        vg["run_id"] = run_id
        for col in ("ndvi", "flaeche_m2", "ndvi_min", "cir_source"):
            if col not in vg.columns:
                vg[col] = None
        vg = vg.set_geometry("geom")[["run_id", "geom", "ndvi", "flaeche_m2", "ndvi_min", "cir_source"]]
        if len(vg):
            vg.to_postgis("scenario_vegetation", engine, schema="space_finder", if_exists="append", index=False)
        veg_count = len(vg)
        del vg

    carriageway_count = 0
    if carriageways is not None and len(carriageways):
        cw = carriageways.to_crs("EPSG:3857")
        cw = cw.rename_geometry("geom")
        cw["geom"] = cw["geom"].apply(_to_multipolygon)
        cw = cw[cw["geom"].notna()]
        cw["run_id"] = run_id
        if "width_m" not in cw.columns:
            cw["width_m"] = None
        cw = cw.set_geometry("geom")[["run_id", "geom", "width_m"]]
        if len(cw):
            cw.to_postgis("scenario_carriageways", engine, schema="space_finder", if_exists="append", index=False)
        carriageway_count = len(cw)
        del cw

    print(
        f"   ✓ written: {hex_count} hexagons, {veg_count} vegetation areas, "
        f"{carriageway_count} carriageway areas (run_id={run_id})"
    )
    return hex_count, veg_count, carriageway_count
