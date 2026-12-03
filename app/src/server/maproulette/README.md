# MapRoulette rebuild

**Replaces the tasks of every enabled MapRoulette challenge with the current todos of its campaign.**

[`rebuildCampaignTasks`](./rebuildCampaignTasks.server.ts) reads the todos of each campaign from `public.todos_lines` ([`campaignTaskFeatures`](./campaignTaskFeatures.server.ts), at most 40 000, longest first) and uploads them to MapRoulette with `PUT /api/v3/challenges/{id}/tasks`. MapRoulette matches tasks by their feature id:

- new ids become new tasks
- changed tasks are updated and keep their status
- open tasks that are no longer in the upload are closed
- closed tasks that are in the upload again are reopened

The upload is atomic and logs the counts. MapRoulette no longer pulls data from us.

The todo priority sets the task priority with the reserved property `mr:priority` (`1` → `high`, `2` → `medium`, `3` → `low`). The old priority rules of API v2 are not used any more.

The task properties fill the placeholders of the challenge instruction on MapRoulette (`{{osmIdentifier}}`, `{{task_markdown}}`, `{{data_updated_at}}`, `{{blank}}`). The instruction itself is set with [MaprouletteCreate](../../../scripts/MaprouletteCreate/README.md).

## Tag fix campaigns

A campaign with `maprouletteChallenge.tagFix` gets a tag fix challenge: each task carries a `cooperativeWork` with the tags to set, which the mapper can apply in MapRoulette. The rule in [`tagFixes.server.ts`](./tagFixes.server.ts) names the todo the tasks come from (e.g. `malformed_traffic_sign`) and computes the suggestion from the raw OSM values in an internal processing table. Only ways with a safe suggestion become tasks: API v3 takes a tag fix only if every task of the challenge has one, and the type of a challenge is fixed by its first upload. When the raw table is missing, the campaign is skipped, so a tag fix challenge never gets tasks without a fix.

`cooperativeWork` uses the format of API v2 and is provisional in API v3 (https://github.com/maproulette/maproulette-backend/issues/1317).

API v3 is still marked unstable, see https://maproulette.org/api/v3/openapi.json.

## Token

`MAPROULETTE_TOKEN` is a personal access token with the scope `challenges:write` of the MapRoulette user `osm-verkehrswende-org`. MapRoulette has no UI for tokens yet. To create one, log in on https://maproulette.org as that user and run this in the browser console:

```js
fetch('/api/v3/me/tokens', {
  method: 'POST',
  credentials: 'include',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    name: 'tilda-geo rebuild',
    scopes: ['challenges:write'],
    expires_at: null,
  }),
})
  .then((r) => r.json())
  .then(console.log)
```

The token is shown only once. It does not expire, but stops working after 90 days without use. List or revoke tokens with `GET /api/v3/me/tokens` and `DELETE /api/v3/me/tokens/{id}`.

## Running it

Only production uploads, because only its database has the current todos and the challenges on maproulette.org are the real ones. Other environments answer with 409.

- Weekly by [`.github/workflows/generate-maproulette-tasks.production.yml`](../../../../.github/workflows/generate-maproulette-tasks.production.yml)
- By hand with "MapRoulette-Aufgaben erzeugen" in the admin area on tilda-geo.de

Both call `/api/private/generate-maproulette-tasks`, which starts the rebuild in the background. The counts per challenge are in the server log: `journalctl CONTAINER_NAME=app --since=2026-11-28 | grep 'MaprouletteRebuild'`.
