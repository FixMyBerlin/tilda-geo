# Search and links into it (`search`)

The search on the map finds place names (MapTiler geocoder) and exact places. Exact places are resolved without an external service; a message below the search field says when a place is not found.

| Input                                     | Result                                                                                                                                                 |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `19/52.499094/13.464331`                  | Zoom, latitude, longitude, the same format as the `map` param                                                                                          |
| `52.499094/13.464331`                     | Latitude, longitude; also with a comma or a space in between. Needs decimals with a dot                                                                |
| `way/24021390`, `w/24021390`, `w24021390` | OSM way; `node` / `n` and `relation` / `r` work the same. Found when a map table with an index on `id` has the element (`getOsmElementBbox.server.ts`) |
| Anything else                             | Place name                                                                                                                                             |

The map only moves a bit beyond the region. For a place further away, the message says that it is outside the region.

## Links

Add `search` to the URL of a region:

```
https://tilda-geo.de/regionen/radinfra?search=way/24021390
```

- Coordinates and OSM ids are selected right away: the map flies there and marks the point, or the bounding box of a way or relation. A place name opens the search with its results.
- The param works when the page loads. It is then removed from the URL, so a reload keeps the view the user moved to.
- Other params (`config`, `data`, `bg`) work as usual. `map` is not needed.
- The region must have the search enabled (`showSearch`).
- `__skipDialog=welcome` keeps the welcome dialog of the region closed.

To open the inspector for a feature, use the [`f` param](Features-Parameter-Deeplinks.md).
