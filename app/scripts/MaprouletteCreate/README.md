# About

**A script to create or update MapRoulette (MR) challenges** with MapRoulette API v3 (`POST /challenges`, `PATCH /challenges/{id}`, see https://maproulette.org/api/v3/openapi.json). It uses `MAPROULETTE_TOKEN`, see [src/server/maproulette/README.md](../../src/server/maproulette/README.md#token).

- It takes the campaigns from `src/data/radinfra-de/campaigns/`
- It skips those that have MR deactivated (some are just visual representations)
- Without a challenge `id` it creates the challenge and prints the new `id`. Add it to the campaign file by hand.
- With an `id` it updates the challenge: name, description, instruction, difficulty, changeset comment and source, info link. It also removes the old `remoteGeoJson` URL from its metadata. It does not change whether the challenge is listed, unless you pass `--publish`.
- The data comes from [defaults](./default.const.ts) merged with the campaign data. The same data is used to build the campaign pages at https://radinfra.de/kampagnen/

A new challenge starts unlisted and without tasks. To publish it:

1. `bun run maproulette-create -- --filter NEW_CAMPAIGN`, then add the printed `id` to the campaign file and deploy
2. Run the weekly task upload by hand ("MapRoulette-Aufgaben erzeugen" in the admin area), see [src/server/maproulette/README.md](../../src/server/maproulette/README.md)
3. Run `bun run maproulette-create -- --filter NEW_CAMPAIGN --publish` to list it

## Params

- `--filter FOOBAR` only processes campaigns whose id contains `FOOBAR`
- `--dry-run` prints what would be sent without sending it
- `--publish` also lists the challenges (`visibility: public`). Use it with `--filter`, so hidden challenges stay hidden.

## Not available in API v3

These settings of the old API v2 script are gone:

- **Project:** API v3 has no projects yet; new challenges belong to the token's user (`osm-verkehrswende-org`). The existing challenges stay in project `57749`.
- **Priority rules:** the weekly task upload sets the priority of each task with `mr:priority` instead.
- **Task widget layout:** new challenges get MapRoulette's default layout. Existing challenges keep theirs. The old layout is in the git history of `default.const.ts`.
