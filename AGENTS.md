TypeScript: No return types (use satisfies instead if possible); Prefer `type` over `interface`.

Code Comments: Only add comments that provide context/meaning not already expressed by types or names. Avoid JSDoc that duplicates function signatures. Never remove existing comments—update them when the code changes. Only delete a comment when it is clearly obsolete or misleading after your edit; do not strip comments just because they seem redundant.

Most agent commands run from `app/`. Do not hand-craft `docker compose` for db/tiles — use `bun run dev` (predev). Local Docker / isolation: [`docs/docker-local-development.md`](docs/docker-local-development.md).

Permissions: Access rules (roles, region status, member-only modes, API keys) live in [`docs/Permissions.md`](docs/Permissions.md). Update it and the tests it names whenever you change an access check.

Bundle size: Route options that are not split (`validateSearch`, `beforeLoad`, `head`) and everything they import ship to every page. Keep large data behind server functions, mount closed dialogs and rarely shown UI with `React.lazy`, and read Prisma enums from `@/prisma/generated/enums` in client code. After a change that adds imports to shared code, run `bun run build && bun run bundle-budget --report` from `app/` (`--route <id>` for any route); `check-pre-push` fails when a route goes over its budget.

Refactoring: When moving or renaming exports, update all importers and delete the old export—do not add re-export shims (`export { x } from '…'`) or `@deprecated` wrappers. Leave no forwarding layer. Exception: staged migrations (e.g. URL/config version migrations) may keep temporary compatibility code until the migration is complete.

Performance: For slow pages, N+1 queries or a performance review, read the real query statistics first, see [`docs/Database-Performance.md`](docs/Database-Performance.md).

Topic docs (`topic-docs/`): These are documentation for people who use the published TILDA data, not for OSM mappers or developers. Read [`topic-docs/README.md`](topic-docs/README.md#audience) before writing labels, descriptions or chapters. Processing changes go into `processing/CHANGELOG.md`; the topic docs only change when the meaning of a published value changes.
