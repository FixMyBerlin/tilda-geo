# Maxspeed (`maxspeed`, `maxspeed_conditional`)

How `roads` gets its speed limits from OSM. The user-facing meaning of the values is in `topic-docs/roads_bikelanes/roads.yaml`; this file explains the translation from OSM tags, with real examples to refer to.

Counts and examples: OSM data of 2026-12-02 for Berlin and 2026-10-27 for Germany, all roads with `maxspeed:conditional`, `maxspeed:forward:conditional` or `maxspeed:backward:conditional` (Berlin 4,053, Germany 27,598). They are a snapshot; the linked ways may have changed since.

## Two speeds

TILDA describes a road with two speeds:

| Field                            | Meaning                                                                                                                              |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `maxspeed`                       | Speed on workdays (Mo–Fr) during the day. Also used by `bikelanes` and `routing`.                                                    |
| `maxspeed_conditional`           | The other speed. Empty with a category means no limit.                                                                               |
| `maxspeed_conditional_category`  | When the other speed applies: `night`, `night_and_weekend`, `weekend`, `day`, `direction`, `weather`, `vehicle`, `other`, `invalid`. |
| `maxspeed_conditional_direction` | `forward` or `backward` when the other speed applies to one direction only; empty for both.                                          |
| `maxspeed_details`               | Every speed that was read, see [Details](#details).                                                                                  |

OSM writes either speed in `maxspeed:conditional`. `maxspeed=50` + `30 @ (Mo-Fr 07:00-17:00)` and `maxspeed=30` + `50 @ (Mo-Fr 00:00-07:00,17:00-24:00; Sa,Su 00:00-24:00)` describe the same road; both give `maxspeed=30` and `maxspeed_conditional=50` (`night_and_weekend`).

`maxspeed` first comes from `maxspeed`, `maxspeed:forward|backward`, the type of the limit or the road class (`maxspeed_direct`, `maxspeed_from_type`, `maxspeed_inferred`). `maxspeed_conditional.lua` then reads the conditional keys. When a rule covers the day on workdays, its speed replaces `maxspeed` (`maxspeed_source=maxspeed_conditional_tag`). Berlin: 1,802 roads, all to 30 km/h or less; Germany: 13,241, of them 12,232 to 30 km/h or less.

## Counts

All roads with one of the three conditional keys (OSM data of 2026-12-02 for Berlin, 2026-10-27 for Germany):

| Value                                          | Berlin | Germany |
| ---------------------------------------------- | -----: | ------: |
| Ways                                           |  4,053 |  27,598 |
| `maxspeed` from a conditional rule             |  1,802 |  13,241 |
| … of them 30 km/h or less                      |  1,802 |  12,232 |
| `night`                                        |  2,197 |  11,334 |
| `night_and_weekend`                            |  1,626 |  10,142 |
| `weekend`                                      |      6 |      66 |
| `day` (short day rule or one direction)        |     33 |     894 |
| `direction`                                    |      0 |       1 |
| `weather`                                      |     31 |   2,810 |
| `vehicle`                                      |      0 |     797 |
| `other`                                        |      2 |     395 |
| `invalid` (logged in `roads_bikelanes_errors`) |      2 |     128 |
| No second speed (same speed as `maxspeed`)     |    156 |   1,031 |
| Second speed in one direction only             |     42 |   1,189 |

## Details

`maxspeed_details` lists every speed TILDA read for a road, separated by `;`, so a reader sees what the two speeds leave out (several rules, rules per direction, `Mo-Sa`):

- First the speed of `maxspeed`; per direction when `maxspeed:forward|backward` differ: `forward 70;backward 50`.
- Then each readable rule in OSM order, with the direction of its key and its condition: `50;30 (Mo-Fr 07:00-17:00);backward 30 (wet)`. A condition keeps the `;` between its rules, so split the details only outside brackets: in `30 (Mo-Fr 06:00-08:00; 13:00-16:00)` the second rule applies every day, in `30 (Mo-Fr 06:00-08:00,13:00-16:00)` both apply Mo–Fr.
- The condition is the normalized text of `parse_condition_times`. Like the details of parking `condition_category`, only known atoms are published (`condition_syntax.lua`); others become `other_condition`, comments in quotes too. Germany: 282 of 27,470 ways, mostly `09+`, typos (`maxweightraiting`), year ranges (`2021 Jun-2023 Apr`) and dates.
- Unreadable rules are left out; they are listed in `roads_bikelanes_errors`.
- Empty when a road has one speed and no rule. Directions follow the published line like `maxspeed_conditional_direction`.

## Rules

1. Every rule with only weekdays and times sets one or more of three slots: **day on workdays**, **day on weekends and holidays**, **night**. A slot without a rule keeps the speed from `maxspeed`. When rules overlap, the lower speed wins.
2. **Day or night:** a time range is day when at least half of it lies within 07:00–19:00, night when more than half lies outside. A whole day (`00:00-24:00`, a day without time) is both.
3. **Workdays or weekend:** a rule counts for workdays when it names a day from Mo to Fr, or no days. It counts for the weekend when it names `Su` or `PH`, or no workday at all. So `Mo-Sa` counts as workdays only, and `Sa` alone as weekend.
4. A rule sets the **night** only when it counts for workdays. `Sa,Su 00:00-24:00` stays on the weekend. Days marked `off` are left out of a rule: `07:00-17:00; Sa,Su off` counts for Mo–Fr. A rule that sets no slot (weekend nights only, `Sa 22:00-06:00`; only `PH off`) gives the second speed with category `other`.
5. **Short day rules:** when the day ranges of a rule cover less than half of the day window on each workday (less than 6 hours, e.g. school start or rush hours), they do not replace `maxspeed`. Overlapping ranges count once. They give the second speed with category `day`. Night and weekend ranges of the same rule still set their slots.
6. The **category** compares the slots with the day on workdays: night and weekend both differ with the same speed → `night_and_weekend`; only the night → `night`; only the weekend → `weekend`; else a short day rule → `day`. With no difference there is no second speed.
7. Rules under **other conditions** (`wet`, `snow`, `hgv`, `weight>7.5`, dates) give the second speed only when no time rule does. Their category is `weather`, `vehicle` or `other`.
8. **Directions:** `maxspeed:forward:conditional` and `maxspeed:backward:conditional` work like the plain key for one direction. `maxspeed` takes the faster direction (like `maxspeed:forward|backward` without conditions). A direction without its own `maxspeed:forward|backward` starts from `maxspeed`. A day rule that makes only one direction slower gives category `day` with that direction. A direction that is always slower (`maxspeed:forward=30` + `maxspeed:backward=50`) gives its speed with category `direction`, unless a rule gives a second speed (Berlin 107, Germany 48,054 roads, OSM data of 2026-12-04 and 2026-10-25). The direction follows the published line and is swapped with it on `oneway=-1`.
9. **Unreadable values** are listed in `roads_bikelanes_errors` (`SANITIZED_VALUE`) and give `invalid` when no key has a readable rule. Unreadable are broken syntax (brackets), values without a speed, and times or weekdays the shared readers leave over: hour-only ranges (`Mo-Fr 07-17`), broken times (`06:00-17:030`, `??:00`), times with dots (`07.00-17.00`), unknown weekdays (`Mo-Thu`, `Mo-Fa`, `Mon-Fri`, `Thu`). Readable rules of the same value are still used.
10. **No limit:** `none` as a speed means no limit. `none` during the day on workdays leaves `maxspeed` empty; `none` at other times leaves `maxspeed_conditional` empty with its category.
11. Vehicle-specific keys (`maxspeed:hgv:conditional` 1,206 ways in Germany, `maxspeed:bus:conditional`, `maxspeed:lanes:conditional`) are not read. Metadata keys (`source:maxspeed:conditional`, `maxspeed:type:conditional`) give no speed.

Spellings are normalized by the shared readers (`topics/helper/parse_conditional_value.lua`, `parse_condition_times.lua`, `condition_syntax.lua`): `30@(…)`, `mo-fr`, `Mo - Fr 06:00 - 18:00`, `7:00`, German weekdays (`Di`, `So`), `PH off`.

## Common values

| OSM                                                           | Berlin | Germany | `maxspeed` | Second speed           | Example                                               |
| ------------------------------------------------------------- | -----: | ------: | ---------: | ---------------------- | ----------------------------------------------------- |
| `maxspeed=50` + `30 @ (22:00-06:00)`                          |  1,966 |   6,034 |         50 | 30 `night`             | [w4068090](https://www.openstreetmap.org/way/4068090) |
| `maxspeed=50` + `30 @ (Mo-Fr 06:00-18:00)`                    |    898 |   1,319 |         30 | 50 `night_and_weekend` | [w4380644](https://www.openstreetmap.org/way/4380644) |
| `maxspeed=50` + `30 @ (Mo-Fr 07:00-17:00)`                    |    277 |   2,534 |         30 | 50 `night_and_weekend` | [w4692328](https://www.openstreetmap.org/way/4692328) |
| `maxspeed=50` + `30 @ (06:00-18:00)` (every day)              |     91 |     212 |         30 | 50 `night`             | [w4583394](https://www.openstreetmap.org/way/4583394) |
| `maxspeed=50` + `30 @ (Mo-Sa 06:00-22:00)`                    |      0 |     184 |         30 | 50 `night_and_weekend` | [w3042243](https://www.openstreetmap.org/way/3042243) |
| `maxspeed=50` + `30 @ wet`                                    |     25 |     160 |         50 | 30 `weather`           | [w4788475](https://www.openstreetmap.org/way/4788475) |
| `maxspeed=100` + `80 @ wet`                                   |      0 |     349 |        100 | 80 `weather`           | [w4056273](https://www.openstreetmap.org/way/4056273) |
| `maxspeed=none` + `130 @ (06:00-20:00)`                       |      0 |     387 |        130 | no limit `night`       | [w4218485](https://www.openstreetmap.org/way/4218485) |
| `maxspeed=none` + `80 @ wet`                                  |      0 |     511 |      empty | 80 `weather`           | [w4008010](https://www.openstreetmap.org/way/4008010) |
| `maxspeed=50` + `30 @ (weight>7.5)`                           |      0 |      65 |         50 | 30 `vehicle`           | [w5082518](https://www.openstreetmap.org/way/5082518) |
| `maxspeed=30` + `30 @ (22:00-06:00)` (rule repeats the speed) |     42 |     131 |         30 | none                   | [w4066952](https://www.openstreetmap.org/way/4066952) |

## Weekdays

| OSM                                                                       | Germany | `maxspeed` | Second speed           | Note                                                                   | Example                                                     |
| ------------------------------------------------------------------------- | ------: | ---------: | ---------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------- |
| `maxspeed=50` + `30 @ (Mo-Fr 07:00-17:00; PH off)`                        |      29 |         30 | 50 `night_and_weekend` | `PH off` is read; holidays count as weekend anyway.                    | [w4291764](https://www.openstreetmap.org/way/4291764)       |
| `maxspeed=50` + `30 @ (Mo-Sa 06:00-22:00)`                                |     184 |         30 | 50 `night_and_weekend` | Saturday counts as workday here but as weekend in the category.        | [w3042243](https://www.openstreetmap.org/way/3042243)       |
| `maxspeed=50` + `30 @ (Sa,Su,PH 06:00-22:00)`                             |       6 |         50 | 30 `weekend`           |                                                                        | [w1052598013](https://www.openstreetmap.org/way/1052598013) |
| `maxspeed=50` + `30 @ (Sa-So; PH)` (German `So`, no time)                 |       7 |         50 | 30 `weekend`           | A whole day on the weekend does not set the night of the week.         | [w39734978](https://www.openstreetmap.org/way/39734978)     |
| `maxspeed=30` + `50 @ (Mo-Fr 00:00-07:00,17:00-24:00; Sa,Su 00:00-24:00)` |      14 |         30 | 50 `night_and_weekend` | Same road as `50` + `30 @ (Mo-Fr 07:00-17:00)`, written the other way. | [w45768208](https://www.openstreetmap.org/way/45768208)     |
| `maxspeed=50` + `30 @ (Di, Do 17:00-22:00, Sa, So 09:00-17:00)`           |       1 |         50 | 30 `night_and_weekend` | 17–22 h is mostly outside 07–19 h, so it counts as night.              | [w10596462](https://www.openstreetmap.org/way/10596462)     |
| `maxspeed=60` + `30 @ (Mo-Thu 07:00-17:00; Fr 07:00-16:00)`               |       2 |         60 | `invalid`              | Three-letter weekdays (`Thu`) are not read; listed as error.           | [w257153164](https://www.openstreetmap.org/way/257153164)   |

## Times of day

| OSM                                                                       | Germany | `maxspeed` | Second speed           | Note                                                                                | Example                                                   |
| ------------------------------------------------------------------------- | ------: | ---------: | ---------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `maxspeed=50` + `30 @ (22:00-08:00)`                                      |      18 |         50 | 30 `night`             | 1 of 10 hours in the day window.                                                    | [w4817143](https://www.openstreetmap.org/way/4817143)     |
| `maxspeed=50` + `30 @ (04:00-08:00)`                                      |       6 |         50 | 30 `night`             | 1 of 4 hours in the day window.                                                     | [w35554704](https://www.openstreetmap.org/way/35554704)   |
| `maxspeed=50` + `30 @ (Mo-Fr 06:00-08:00)`                                |      13 |         50 | 30 `day`               | One hour in the day window: short day rule.                                         | [w123074725](https://www.openstreetmap.org/way/123074725) |
| `maxspeed=50` + `30 @ (Mo-Fr 07:00-08:00, 13:00-15:00)` (school times)    |       3 |         50 | 30 `day`               | 3 hours: short day rule.                                                            | [w147557793](https://www.openstreetmap.org/way/147557793) |
| `maxspeed=80` + `50@(06:00-10:00,18:00-22:00)` (rush hours)               |       8 |         80 | 50 `night`             | The morning is a short day rule, the evening is night; the night wins the category. | [w27062621](https://www.openstreetmap.org/way/27062621)   |
| `maxspeed=30` + `50 @ (Mo-Fr 00:00-07:00,14:00-24:00; Sa,Su 00:00-24:00)` |       4 |         30 | 50 `night_and_weekend` | 14–19 h is a short day rule; night and weekend keep 50.                             | [w104834482](https://www.openstreetmap.org/way/104834482) |

## Directions

| OSM                                                                                               | Germany | `maxspeed` | Second speed              | Example                                                     |
| ------------------------------------------------------------------------------------------------- | ------: | ---------: | ------------------------- | ----------------------------------------------------------- |
| `maxspeed=50` + `maxspeed:backward:conditional=30 @ (22:00-06:00)`                                |      18 |         50 | 30 `night` `backward`     | [w4970008](https://www.openstreetmap.org/way/4970008)       |
| `maxspeed=50` + `maxspeed:forward:conditional=30 @ (Mo-Fr 06:00-18:00)`                           |      28 |         50 | 30 `day` `forward`        | [w30701988](https://www.openstreetmap.org/way/30701988)     |
| `maxspeed:forward=50`, `maxspeed:backward=30` + `maxspeed:forward:conditional=30 @ (06:00-18:00)` |       3 |         30 | 50 `night` `forward`      | [w144887742](https://www.openstreetmap.org/way/144887742)   |
| Same rule in both directions (`fw` and `bw` `30 @ (22:00-06:00)`)                                 |       4 |         50 | 30 `night`, no direction  | [w1190624129](https://www.openstreetmap.org/way/1190624129) |
| `maxspeed:forward=50` + `maxspeed:backward=30`, no conditional (always slower in one direction)   |  48,054 |         50 | 30 `direction` `backward` | [w4543953](https://www.openstreetmap.org/way/4543953)       |

## Other conditions and errors

| OSM                                                     | Germany | `maxspeed` | Second speed           | Note                                                              | Example                                                     |
| ------------------------------------------------------- | ------: | ---------: | ---------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------- |
| `maxspeed=120` + `none @ (22:00-06:00)`                 |      18 |        120 | no limit `night`       |                                                                   | [w4014680](https://www.openstreetmap.org/way/4014680)       |
| `maxspeed=50` + `30 @ (2026 Nov 09+)`                   |      56 |         50 | 30 `other`             | Dates are not read; the speed may already or no longer apply.     | [w23226926](https://www.openstreetmap.org/way/23226926)     |
| `maxspeed=30` + `none @ (destination)`                  |      52 |         30 | no limit `vehicle`     | Access words count as vehicle conditions.                         | [w23434140](https://www.openstreetmap.org/way/23434140)     |
| `maxspeed=20` + `30 @ (Mo-Fr 06:00-18:00)`              |       5 |         30 | 20 `night_and_weekend` | The conditional speed is higher than `maxspeed`; read as written. | [w1466083116](https://www.openstreetmap.org/way/1466083116) |
| `30 @ (Mo-Fr 06:00-18:00` (missing bracket)             |       2 |         50 | `invalid`              | Listed in `roads_bikelanes_errors`.                               | [w1442119418](https://www.openstreetmap.org/way/1442119418) |
| `30 @ Mo-Fr (06:00-18:00)` (bracket after the weekdays) |      10 |         50 | `invalid`              | Listed in `roads_bikelanes_errors`.                               | [w22737781](https://www.openstreetmap.org/way/22737781)     |
| `maxspeed:conditional=30 @ (22:00-06:00)` as value      |       6 |         50 | `invalid`              | Listed in `roads_bikelanes_errors`.                               | [w50924152](https://www.openstreetmap.org/way/50924152)     |
| `30 @ (Mo-Fr 6-18)` (hours without minutes)             |       3 |         50 | `invalid`              | Listed in `roads_bikelanes_errors`.                               | [w9160890](https://www.openstreetmap.org/way/9160890)       |

## Known limits

Counts: roads with `maxspeed:conditional`, `maxspeed:forward:conditional` or `maxspeed:backward:conditional`, OSM data of 2026-12-04 for Berlin (4,053 roads) and 2026-10-25 for Germany (27,598). The percentages refer to these roads.

### One second speed per road

A road gets one second speed. When a road has several, this one wins: night and weekend, then the short day rule, then the other conditions (`weather`, `vehicle`, `other`). The rest is lost.

| Lost                                                                            | Berlin | Germany |   % DE | Example                                                                                 |
| ------------------------------------------------------------------------------- | -----: | ------: | -----: | --------------------------------------------------------------------------------------- |
| Short day rule next to night or weekend (rush hours in the morning and evening) |      0 |      28 | 0.10 % | [w27062621](https://www.openstreetmap.org/way/27062621) `50@(06:00-10:00,18:00-22:00)`  |
| Other condition next to a time rule                                             |      0 |       9 | 0.03 % | [w171955466](https://www.openstreetmap.org/way/171955466) `30 @ wet;30 @ (22:00-06:00)` |
| Weekend next to a night with another speed                                      |      0 |       0 |    0 % |                                                                                         |

### One second speed for both directions

When the two directions get different second speeds, a time or other condition wins over `direction`; otherwise the lower speed wins and `maxspeed_conditional_direction` names its direction. The second speed of the other direction is lost.

| Forward / backward                                   | Berlin | Germany | Example                                                                              |
| ---------------------------------------------------- | -----: | ------: | ------------------------------------------------------------------------------------ |
| `direction` and `night` (the night wins)             |      4 |      30 | [w4868471](https://www.openstreetmap.org/way/4868471) `30 @ (22:00-06:00)`           |
| `direction` and `weather` (the weather wins)         |      0 |      57 | [w4837226](https://www.openstreetmap.org/way/4837226) `50 @ wet`                     |
| `direction` and `vehicle` (the vehicle wins)         |      0 |       3 | [w60366938](https://www.openstreetmap.org/way/60366938) `50 @ (weight > 7.5)`        |
| Same category, different speeds (the lower wins)     |      0 |      49 | [w50014661](https://www.openstreetmap.org/way/50014661) `30 @ (08:00-20:00)`         |
| `day` and `night` (one direction slower at day only) |      0 |       4 | [w220001954](https://www.openstreetmap.org/way/220001954) `30 @ (07:00-19:00)`       |
| `night_and_weekend` and `night`                      |      0 |       1 | [w169984729](https://www.openstreetmap.org/way/169984729) `30 @ (Mo-Fr 07:00-16:00)` |
| Total                                                |      4 |     144 | 0.10 % of Berlin, 0.52 % of Germany                                                  |

### `Mo-Sa` and Saturday rules

Saturday is a workday for `maxspeed` but part of the weekend in `maxspeed_conditional_category` (`night_and_weekend`): on Saturdays the speed of `maxspeed` applies, not the second speed. The other way round, a rule for Saturday alone sets the whole weekend: `30 @ (Mo-Fr 07:00-17:00; Sa 08:00-12:00)` gives `maxspeed=30` and `50` `night`, although Sunday daytime is 50 as well; the week chart shows it right. Berlin 0, Germany 869 (3.15 %), e.g. [w3042243](https://www.openstreetmap.org/way/3042243) `30 @ (Mo-Sa 06:00-22:00)`.

### Rare cases

- Sunrise/sunset times and open ends (`20:00+`) are not read and give `other`. No road in Berlin or Germany has them.
- Short day rules are counted per `speed @ (condition)` part: `30 @ (Mo-Fr 07:00-09:00); 30 @ (Mo-Fr 12:00-17:00)` gives `day`, the same ranges in one part replace `maxspeed`. No road in Berlin or Germany has short parts that together cover 6 hours.
- A day rule on a single workday replaces `maxspeed` for all workdays: `maxspeed=50` + `20 @ (We 07:00-14:00)` gives `maxspeed=20` and `50` `night_and_weekend`. No road in Berlin has one.
- School holidays (`SH`) count as weekend: `maxspeed=30` + `50 @ (SH)` gives `50` `weekend`. Berlin: 1 road.
- A comment in quotes turns a time rule into `other`: `30 @ (Mo-Fr 07:00-17:00 "Schule")` gives `30` `other` and keeps `maxspeed=50`.
- On a oneway road a rule for the open direction (`maxspeed:forward:conditional`) gives the second speed with that direction, never `maxspeed`.
- `maxspeed` can not hold "no limit". `maxspeed=none` + `120 @ (wet)` gives no `maxspeed`; `maxspeed:forward=30` + `maxspeed:backward=none` gives `maxspeed=30` and the second speed `30` `direction`. `maxspeed_details` keeps `none`. Berlin: 4 roads with `none` in the details.
- When the plain `maxspeed` is higher than both `maxspeed:forward` and `maxspeed:backward`, `maxspeed` takes the plain value, `maxspeed_details` the direction values.
