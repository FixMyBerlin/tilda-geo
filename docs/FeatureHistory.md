# History of bike ways and schools

TILDA rebuilds its tables from the OSM data of every night, so they only know the state of today. The table `history.features` keeps what changed from one run to the next. The leaderboards of [radinfra.de](https://github.com/FixMyBerlin/radinfra.de) and the [Schulabgleich](https://github.com/osmberlin/osm-schulabgleich) count from it.

- [migration.sql](../app/prisma/migrations/20261225120000_history_schema/migration.sql) creates the table. Its comments explain the columns.
- [featureHistory.ts](../processing/steps/afterthoughts/featureHistory.ts) compares the data after every run and writes the rows.
- [getFeatureHistoryChanges.server.ts](../app/src/server/api/feature-history/getFeatureHistoryChanges.server.ts) reads it for the API.

This is separate from the diffing of processing (`PROCESSING_DIFFING_MODE`), which compares two versions of our code on the same OSM data and does not keep the result.

## In short

Processing starts every night at 01:30 UTC on production ([generate-tiles.production.yml](../.github/workflows/generate-tiles.production.yml)) and loads the OSM data of that moment. It compares them with the run before. Every bike way and school with a relevant change in between counts once, for the person who edited it last. The next section says what is relevant.

## What is stored

The table has one row per version of an object, for the datasets `bikelanes` and `schools`. After each run, processing compares the new data with the versions that are still valid (`valid_to IS NULL`). An object without a difference costs nothing. Otherwise its version ends and a new one starts.

`FEATURE_HISTORY_DATASETS` in [featureHistory.ts](../processing/steps/afterthoughts/featureHistory.ts) defines which objects are stored and when a new version starts:

- `bikelanes`: a tag has a new value, except for those with `ignoreInHistory: true` in `topic-docs/roads_bikelanes/bikelanes.yaml`, or the line moved more than 1 m
- `schools` (places with `formalEducation` `school` or `college` in `poiClassification`): somebody edited the OSM object, or a tag has a new value, or the point moved more than 1 m

Good to know:

- **Our own rules:** `osm_edited` is `false` when nobody edited the OSM object since the run before. Then our rules or a neighboring object caused the change, and nobody gets a point.
- **Deleted objects:** OSM data does not say who deleted something. [featureHistoryDeletedBy.ts](../processing/steps/afterthoughts/featureHistoryDeletedBy.ts) asks the OSM API after every run and stores the answer in `deleted_*`. When the API fails, the next run asks again. When nobody edited the object, `ended_by` becomes `rules`.
- **Moved objects** get a new version, so a map of an earlier date can show the right place. The API leaves them out.
- **Redrawn objects** have a new id, for example when a bike lane that was tagged on the road (`way/4711/cycleway/left`) becomes a line of its own. The table has one deleted and one created object. The API recognizes the pair when the same person deleted and created the objects between the same two runs and they lie next to each other (`REDRAWN_WITHIN`). It then counts only the new object.
- **Split ways:** when somebody splits a way, one piece keeps the id and the other pieces get new ids. The table has them as created. The API recognizes a piece when it lies on a line that a way of the same person gave up in the same run (`SAME_LINE_WITHIN`). It then compares the piece with that way: with new tags it counts as changed, otherwise it does not count.
- **Merged ways:** when somebody merges two ways, one of them is gone and counts as deleted.
- **Several edits between two runs:** only the last one is visible. When several people edit the same object on one day, only the last of them gets the point.
- **Dates of the runs:** they come from `valid_from` and `valid_to`. A run without any change leaves no trace, so the last run always means the last run with a change, and `recordedUntil` stays at its date.
- **Skipped runs:** with `PROCESS_ONLY_BBOX`, with OSM data older than in the last run, or after an error nothing is stored. The next run compares with the last stored version.

## API

`GET /api/feature-history/bikelanes?month=2027-01` or `/api/feature-history/schools?month=2027-01`. Months and times are UTC.

The response has the names of OSM accounts, so it needs the header `Authorization: Bearer <FEATURE_HISTORY_API_KEY>`. Only the builds of the two projects use it, the key is a secret in their GitHub repositories. Never send it to a browser.

```json
{
  "month": "2027-01",
  "recordedFrom": "2026-12-30T21:20:00.000Z",
  "recordedUntil": "2027-01-21T21:20:00.000Z",
  "users": { "42": "Anna" },
  "changesets": {
    "111": {
      "userId": 42,
      "ids": ["way/4711/cycleway/left", "way/4712"],
      "created": 0,
      "redrawn": 1,
      "changed": 1,
      "deleted": 0,
      "changedTags": { "surface": 1, "lit": 1 }
    }
  }
}
```

- `recordedFrom`, `recordedUntil`: edits in this time are included. A month is complete when it lies between the two. `recordedUntil` stays behind as long as the OSM API did not say who deleted something.
- `users`: OSM user id → the name of the account at its last edit of the month
- `changesets`: OSM changeset → the account and the objects that it created, changed or deleted. `userId` is `null` when OSM has no id for the account, it is then missing in `users`. Objects that only moved are left out.
- `created`, `redrawn`, `changed`, `deleted`: how many objects of the changeset are of this kind. The old object of a redrawn one is not in `ids`, and neither are pieces of split ways without new tags.
- `changedTags`: tag of TILDA → number of changed objects in which it has a new value. One object can count for several tags. `surface_source` and `surface_confidence` count as `surface`. TILDA derives some values from others, so a new `surface` can also change `smoothness`. For schools it is often empty, because every edit counts, also of tags that TILDA does not store.

The numbers are per changeset, so a project can leave out accounts or changesets and add up the rest.

## Changing the structure

Nobody can rebuild this data. So the table changes only through Prisma migrations, processing only writes rows, and the schema `history` belongs in the database backup.

A tag that is new or that gets `ignoreInHistory: true` later starts a new version for every object that has it. Nobody gets points for that, but the table grows once.
