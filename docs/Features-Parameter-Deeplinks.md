# Features Parameter (`f`) - Deeplink Specification

This document explains how to construct the `f` URL parameter to create deeplinks that open the inspector for specific map features.

## Deeplink Components

A working deeplink needs these URL parameters together:

| Parameter | Purpose                                                  |
| --------- | -------------------------------------------------------- |
| `map`     | Positions the viewport near the feature (`zoom/lat/lon`) |
| `config`  | Ensures the referenced layers are visible                |
| `data`    | Same for static datasets (instead of `config`)           |
| `f`       | Selects the feature(s) to highlight and inspect          |

All must be set correctly for the deeplink to work. If the layer is not visible, or the `map` viewport is too far away, the feature won't be shown.

**Example URL:**

```
https://tilda-geo.de/regionen/radinfra?map=13/52.4989/13.4329&config=1v92rco.7h39.4pt3i8&f=10|way/964321958|13.414382|52.487661|13.419178|52.488275&v=2
```

## `f` Parameter Format

```
f=feature1,feature2,feature3...
```

Each feature:

```
sourceNumericId|featureId|coord1|coord2                       # Point
sourceNumericId|featureId|coord1|coord2|coord3|coord4         # Line/Polygon
```

| Field           | Type             | Description                                                               |
| --------------- | ---------------- | ------------------------------------------------------------------------- |
| sourceNumericId | number           | Numeric ID for the data source                                            |
| featureId       | number or string | The feature's ID from the source data                                     |
| coord1, coord2  | number           | For points: `longitude\|latitude`. For other geometries: `minLon\|minLat` |
| coord3, coord4  | number           | For non-point geometries only: `maxLon\|maxLat` (bounding box)            |

## `sourceNumericId`

The `sourceNumericId` maps a source name to a numeric ID for compact URLs.

### For TILDA data

The [mapping in `url.ts`](../app/src/components/regionen/pageRegionSlug/hooks/useQueryState/useFeaturesParam/url.ts) provides the `sourceNumericId` for each TILDA source (e.g., `atlas_bikelanes`, `atlas_roads`). Mapillary photos are not selected with `f` anymore: street imagery has its own `photos` param.

### For static data

Agents: build the link with the MCP tool `map_dataset_feature_link` instead of by hand.

The `sourceNumericId` is the Adler-32 (uint32) of the upload slug (= dataset folder name), see `serializeFeaturesParam()` in [`featuresParamCodec.ts`](../app/src/components/regionen/pageRegionSlug/hooks/useQueryState/useFeaturesParam/featuresParamCodec.ts). `data` takes `<upload slug>--<subId>` (just the slug for the primary view).

### Matching

The map selects the feature whose source **and** `featureId` match, so two visible sources with the same id do not mix. If no rendered source matches, the id alone counts only when one data source has it.

## `featureId`

The `featureId` is the feature's unique identifier.

### For TILDA data

TILDA sources use OSM-derived IDs:

- **String format**: `way/1010110070`, `node/12345` (OSM type/ID)
- **Numeric**: Some sources use plain numeric IDs

### For static data

- With `featureIdKeys` in `meta.ts`: the property `_feature_id` (e.g. `0003_0124.01-0`). Stable across uploads. See [StaticDatasets README](../app/scripts/StaticDatasets/README.md#feature-ids-and-deep-links).
- Without: an Adler-32 hash of the feature JSON in `feature.id`. It changes with every upload, so links break.

## Coordinates (`coord1`, `coord2`, `coord3`, `coord4`)

Use **EPSG:4326** (WGS84, degrees) for latitude and longitude in `map` and `f`.

- **Points**: 2 coordinates → `longitude|latitude`
- **Lines/Polygons**: 4 coordinates → bounding box `minLon|minLat|maxLon|maxLat`
- **Precision**: 6 decimal places maximum

The coordinates are used to:

1. Check if the selected features are visible in the current map view (`allUrlFeaturesInBounds`)
2. Pan/zoom the map to show the selected features (`fitBounds`)

See [`util.ts`](../app/src/components/regionen/pageRegionSlug/SidebarInspector/util.ts) for these functions.

## Examples

### Point (Traffic signs)

```
f=20|776457396685869|13.64569|52.378193
```

- `sourceNumericId`: 20 (`atlas_trafficSigns`)
- `featureId`: `776457396685869`
- `coord1|coord2`: Point at lon=13.64569, lat=52.378193 (EPSG:4326)

### Line (Bikelanes)

```
f=10|way/1010110070|13.645427|52.37763|13.646221|52.378219
```

- `sourceNumericId`: 10 (`atlas_bikelanes`)
- `featureId`: `way/1010110070`
- `coord1|coord2|coord3|coord4`: Bounding box (EPSG:4326)

### Polygon (Parking Areas)

```
f=5|9718|9.118744|48.948085|9.119004|48.948291
```

- `sourceNumericId`: 5 (`lars_parking_areas`)
- `featureId`: `9718`
- `coord1|coord2|coord3|coord4`: Bounding box (EPSG:4326)

### Multiple Features

```
f=10|way/12345|13.4|52.5|13.5|52.6,21|776457396685869|13.64569|52.378193
```

Comma-separated list of features.
