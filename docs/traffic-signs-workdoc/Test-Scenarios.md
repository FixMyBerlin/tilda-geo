# Traffic signs — test scenarios

Test links for the branch `traffic-signs` against the develop db (Berlin + Brandenburg, processed on
2026-12-05). The links open the region `radinfra` with the category "Verkehrszeichen" and the style
"Schilder und Zonen"; links with `f=` also open the Inspector. The `|` in `f=` is written as `%7C`, so
the Markdown tables keep the links whole.

## Setup

1. Worktree `tilda-geo-traffic-signs`, `.env.local` attaches to the develop stack
   (`DEV_ATTACH_STACK=default`, `DEV_PORT_SLOT=1`), so the branch runs on **5174** with the develop db.
2. `bun run dev` in `app/` (or the Browser pane configuration `tilda-app`).
3. The develop db already holds the output of this branch for `trafficSigns` and `trafficSignZones`.
   To run it again, from `app/`:

   ```bash
   bun run processing -- --preset berlin-brandenburg --diff-mode off --topics trafficSigns,trafficSignZones --skip-download 1 --skip-unchanged 0 --skip-warm-cache 1 --foreground
   ```

4. After the first run that creates `trafficSignZones`, restart the tiles container once
   (`docker restart tiles`): martin only publishes functions it finds at start.
5. A develop server on 5173 that restarts removes the layer order rows of this branch; the map then
   fails with "Map layer order: no entry for layer …". Add the rows again (or restart the 5174 server)
   — see memory note "Attached worktree rewrites layer order".

The data of `trafficSigns` in the develop db is the output of this branch. The develop checkout on 5173
reads the same table with its old debug style; that keeps working.

## Signs

| #   | Scenario                                                                | What to check                                                                                                                                                                                                                    | Link                                                                                                                                                                                                                |
| --- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Sign node with signs in both directions                                 | One card, two columns, two arrows. Inspector: "In Richtung des Weges" and "Gegen die Richtung des Weges"                                                                                                                         | [node/5396230876](http://127.0.0.1:5174/regionen/radinfra?map=19/52.476349/13.442473&config=15dg4lk.qi69x.0.0&v=4&f=20%7Cnode/5396230876%7C13.442473%7C52.476348) — since 2026-12-05 grouped into two poles, see 1a |
| 1a  | One sign mapped on the road and as a pole beside it                     | Only the pole shows a card; Inspector "Auch erfasst als" lists node/5396230876 with an OSM link (the road node has no card left, so hover highlights nothing)                                                                    | [node/8316863174](http://127.0.0.1:5174/regionen/radinfra?map=19.8/52.47628/13.44271&config=15dg4lk.qi69x.0.0&v=4&f=20%7Cnode/8316863174%7C13.442438%7C52.476321)                                                   |
| 2   | Tempo-20 zone sign `DE:274.1-20`                                        | Card and Inspector show the Tempo-20 picture (converter 0.7.1), not Tempo 30                                                                                                                                                     | [node/8316863130](http://127.0.0.1:5174/regionen/radinfra?map=19/52.476727/13.441641&config=15dg4lk.qi69x.0.0&v=4&f=20%7Cnode/8316863130%7C13.441641%7C52.476727)                                                   |
| 3   | Sign beside the road (`DE:250,1024-16`)                                 | Arrow faces away from the road; Inspector "Neben dem Weg"                                                                                                                                                                        | [node/10017992244](http://127.0.0.1:5174/regionen/radinfra?map=19/52.525581/13.441953&config=15dg4lk.qi69x.0.0&v=4&f=20%7Cnode/10017992244%7C13.441953%7C52.525581)                                                 |
| 4   | Sign only tagged on the way (`DE:260,1020-30`, both directions)         | Two derived cards 8 m into the road, facing the entering traffic; Inspector "Aus Weg-Tag abgeleitet", OSM link goes to the way                                                                                                   | [way/100832885 forward](http://127.0.0.1:5174/regionen/radinfra?map=19/52.49659/13.44038&config=15dg4lk.qi69x.0.0&v=4&f=20%7Cway/100832885/29787486/forward%7C13.440484%7C52.496556)                                |
| 5   | Column with more than 4 signs                                           | 4 signs plus a "+1" row                                                                                                                                                                                                          | [way/1100717694](http://127.0.0.1:5174/regionen/radinfra?map=19/52.476294/13.341265&config=15dg4lk.qi69x.0.0&v=4&f=20%7Cway/1100717694/26852196/forward%7C13.341265%7C52.476294)                                    |
| 6   | Free text and a second sign (`DE:250,"Radfahrer, Taxi …";DE:274.1[30]`) | White plate for the text, Tempo-30 zone sign below                                                                                                                                                                               | [node/4237649445](http://127.0.0.1:5174/regionen/radinfra?map=19/52.516610/13.380594&config=15dg4lk.qi69x.0.0&v=4&f=20%7Cnode/4237649445%7C13.380594%7C52.516610)                                                   |
| 7   | Unknown sign (`traffic_sign=yes`)                                       | Grey "?" placeholder                                                                                                                                                                                                             | [node/10105306454](http://127.0.0.1:5174/regionen/radinfra?map=19/52.500534/13.349651&config=15dg4lk.qi69x.0.0&v=4&f=20%7Cnode/10105306454%7C13.349651%7C52.500534)                                                 |
| 8   | Sign node on the joint of two ways (`DE:274-30`)                        | The node (240°) belongs to the way that continues in its direction, so there is no `SIGN_CONFLICT` with the `DE:274-50` of the way that ends there. That way's derived point for the opposite direction (`DE:274-50`, 45°) stays | [node/13923474046](http://127.0.0.1:5174/regionen/radinfra?map=19/51.467866/13.292874&config=15dg4lk.qi69x.0.0&v=4&f=20%7Cnode/13923474046%7C13.292874%7C51.467866)                                                 |
| 9   | Low zoom                                                                | Dots from zoom 13 to 15, cards from 15, a third smaller up to zoom 17                                                                                                                                                            | [Kreuzberg z14](http://127.0.0.1:5174/regionen/radinfra?map=14/52.4963/13.4247&config=15dg4lk.qi69x.0.0&v=4)                                                                                                        |

## Zones

| #   | Scenario                                               | What to check                                                                                           | Link                                                                                                                                                                                                                  |
| --- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 10  | Tagged Tempo-30 zone, 177 streets                      | Blue area, solid outline; Inspector "Tempo-30-Zone" with the zone sign, Straßenabschnitte 177           | [area/speed-30](http://127.0.0.1:5174/regionen/radinfra?map=15/52.541173/13.499755&config=15dg4lk.qi69x.0.0&v=4&f=20%7Carea/speed-30/1502790_6898570%7C13.490864%7C52.534537%7C13.511427%7C52.547602)                 |
| 11  | Assumed Tempo-30 zone (maxspeed 30, no zone tag)       | Paler area, dashed outline; Inspector "Tempo-30-Zone (vermutet)", "Vermutet: Tempolimit ohne Zonen-Tag" | [area/speed_assumed-30](http://127.0.0.1:5174/regionen/radinfra?map=16/52.472980/13.434673&config=15dg4lk.qi69x.0.0&v=4&f=20%7Carea/speed_assumed-30/1495540_6886100%7C13.427288%7C52.467504%7C13.441392%7C52.478373) |
| 11a | Assumed Tempo-20 zone next to an assumed Tempo-30 zone | Two areas that touch; Inspector shows the Tempo-20 zone sign                                            | [area/speed_assumed-20](http://127.0.0.1:5174/regionen/radinfra?map=16.9/52.476/13.4436&config=15dg4lk.qi69x.0.0&v=4&f=20%7Carea/speed_assumed-20/1496370_6886700%7C13.441602%7C52.475984%7C13.443382%7C52.476818)    |
| 12  | Gap in a Tempo-30 zone                                 | Orange street inside the zone; Inspector "Lücke in der Zone", no zone sign                              | [gap/speed-30](http://127.0.0.1:5174/regionen/radinfra?map=18/52.461543/13.376815&config=15dg4lk.qi69x.0.0&v=4&f=20%7Cgap/speed-30/1489100_6884010%7C13.376695%7C52.461393%7C13.376935%7C52.461693)                   |
| 13  | Living street area                                     | Yellow area; Inspector "Verkehrsberuhigter Bereich" with sign 325.1                                     | [area/living](http://127.0.0.1:5174/regionen/radinfra?map=16/52.530134/13.336921&config=15dg4lk.qi69x.0.0&v=4&f=20%7Carea/living/1484660_6896550%7C13.328791%7C52.526576%7C13.342950%7C52.533567)                     |
| 14  | Pedestrian zone (Alexanderplatz)                       | Purple area; Inspector "Fußgängerzone" with sign 242.1                                                  | [area/pedestrian](http://127.0.0.1:5174/regionen/radinfra?map=16/52.520899/13.411601&config=15dg4lk.qi69x.0.0&v=4&f=20%7Carea/pedestrian/1492970_6894860%7C13.405285%7C52.518537%7C13.415633%7C52.523253)             |
| 15  | Parking zone from a sign (`zone_value=yes`, Cottbus)   | Grey area; Inspector "Parkzone" (not "Parkzone: yes") with sign 290.1                                   | [area/parking-yes](http://127.0.0.1:5174/regionen/radinfra?map=18/51.753156/14.323492&config=15dg4lk.qi69x.0.0&v=4&f=20%7Carea/parking-yes/1594480_6755620%7C14.323254%7C51.752947%7C14.323743%7C51.753440)           |
| 16  | Selection of a zone                                    | Only the red inner ring, drawn above roads and buildings; the area keeps its colour                     | link 10, 11 or 11a                                                                                                                                                                                                    |

## Problems and hints

| #   | Scenario                                                                           | What to check                                                                                          | Link                                                                                                                                                               |
| --- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 17  | Hint `trafficsign_conflict_node_vs_way` (node `DE:105-20;DE:274-60`, way `DE:105`) | Category "Kampagnen", style "trafficsign_conflict_node_vs_way": the way is a pink line                 | [way/1450201264](http://127.0.0.1:5174/regionen/radinfra?map=18/52.3742/14.2160&config=15dg4lk.gikw5.27wr28.0&v=4&f=20%7Cnode/13301193933%7C14.216417%7C52.374528) |
| 18  | `SIGN_WITHOUT_ROAD` (`DE:244.1,1020-30` with no road within 20 m)                  | No map layer; the row is in `trafficSigns_errors`. The sign itself is a card without a direction arrow | [node/3095249760](http://127.0.0.1:5174/regionen/radinfra?map=19/52.536378/13.406931&config=15dg4lk.qi69x.0.0&v=4)                                                 |

## SQL for more examples

```sql
-- problems per type
SELECT tags->>'_error_type', count(*) FROM public."trafficSigns_errors" GROUP BY 1;
-- conflicts with the two signs
SELECT id, tags->>'kind', tags->>'node_sign', tags->>'way_sign', tags->>'way_id'
FROM public."trafficSigns_errors" WHERE tags->>'_error_type' = 'SIGN_CONFLICT';
-- poles that a sign node on the road repeats
SELECT id, tags->>'traffic_sign', tags->>'grouped_ids' FROM public."trafficSigns" WHERE tags ? 'grouped_ids';
-- areas and gaps per class
SELECT tags->>'kind', tags->>'zone_class', tags->>'zone_source', count(*)
FROM public."trafficSignZones" GROUP BY 1, 2, 3 ORDER BY 1, 2, 3;
```
