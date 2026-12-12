# About

**A script to create or update MapRoulette (MR) challenges** with `POST /api/v3/challenges` and `PATCH /api/v3/challenges/{id}` (see https://maproulette.org/api/v3/openapi.json). It uses `MAPROULETTE_TOKEN`, see [src/server/maproulette/README.md](../../src/server/maproulette/README.md#token).

- It takes the campaigns from `src/data/radinfra-de/campaigns/`
- It skips those that have MR deactivated (some are just visual representations)
- Without a challenge `id` it creates the challenge and prints the new `id`. Add it to the campaign file by hand.
- With an `id` it updates the challenge: name, description, instruction, difficulty, changeset comment and source, info link. It also clears `remoteGeoJson` from the metadata. It changes whether the challenge is listed only with `--publish`.
- The data comes from [defaults](./default.const.ts) merged with the campaign data. The same data is used to build the campaign pages at https://radinfra.de/kampagnen/

A new challenge starts unlisted and without tasks. To publish it:

1. `bun run maproulette-create -- --filter NEW_CAMPAIGN`, then add the printed `id` to the campaign file and deploy
2. Run the task upload by hand ("MapRoulette-Aufgaben erzeugen" in the admin area), see [src/server/maproulette/README.md](../../src/server/maproulette/README.md)
3. Run `bun run maproulette-create -- --filter NEW_CAMPAIGN --publish` to list it

## Params

- `--filter FOOBAR` only processes campaigns whose id contains `FOOBAR`
- `--dry-run` prints what would be sent without sending it
- `--publish` also lists the challenges (`visibility: public`). Use it with `--filter`, so hidden challenges stay hidden.

## Limits

- **Project:** a new challenge belongs to the token's user (`osm-verkehrswende-org`), not to a project. The older challenges are in project `57749`.
- **Task priority:** set per task by the upload (`mr:priority`), not on the challenge.
- **Task widget layout:** a new challenge gets MapRoulette's default layout.
