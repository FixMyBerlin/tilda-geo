# MapRoulette rebuild

**Replaces the tasks of every enabled MapRoulette challenge with the current todos of its campaign.**

[`rebuildCampaignTasks`](./rebuildCampaignTasks.server.ts) reads the todos of each campaign from `public.todos_lines` ([`campaignTaskFeatures`](./campaignTaskFeatures.server.ts): one task per OSM way, at most 40 000, longest first) and uploads them to MapRoulette with `PUT /api/v3/challenges/{id}/tasks`. MapRoulette matches tasks by their feature id (`way/123`):

- new ids become new tasks
- changed tasks are updated and keep their status
- open tasks that are not in the upload are closed
- closed tasks that are in the upload again are reopened

The upload of a challenge is atomic: one invalid feature rejects all of it (422). Lines that collapse to one point at the GeoJSON precision are therefore left out.

The todo priority becomes the task priority with the reserved property `mr:priority` (`1` → `high`, `2` → `medium`, `3` → `low`).

The task properties fill the placeholders of the challenge instruction (`{{osmIdentifier}}`, `{{task_markdown}}`, `{{data_updated_at}}`, `{{blank}}`). The instruction is set with [MaprouletteCreate](../../../scripts/MaprouletteCreate/README.md).

API docs: https://maproulette.org/api/v3/openapi.json (still marked unstable).

## Token

`MAPROULETTE_TOKEN` is a personal access token of the MapRoulette user `osm-verkehrswende-org` with the scope `challenges:write`. Create and revoke it on https://maproulette.org/settings/tokens. It is shown only once and stops working after 90 days without use.

## Running it

Only production uploads: only its database has the current todos, and the challenges on maproulette.org are the real ones. Other environments answer with 409.

- Weekly by [`.github/workflows/generate-maproulette-tasks.production.yml`](../../../../.github/workflows/generate-maproulette-tasks.production.yml)
- By hand with "MapRoulette-Aufgaben erzeugen" in the admin area on tilda-geo.de

Both call `/api/private/generate-maproulette-tasks`, which starts the rebuild in the background. The counts per challenge are in the server log: `docker logs --since 24h app 2>&1 | grep MaprouletteRebuild`.
