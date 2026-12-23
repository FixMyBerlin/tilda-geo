# Permissions

Who can see and do what in TILDA Geo. This is the central reference for humans and agents. When you change an access check, update the matching row here and the test named in it.

Two things are easy to mix up:

- **Access** (this document) is enforced on the server: server functions, API routes, and route loaders.
- **Display** (navigation buttons, lock icons, disabled menu items) only mirrors access. Hiding a button is never the protection, because every server function can be called directly.

## Roles

| Role   | How you get it                                             | Scope                                                                     |
| ------ | ---------------------------------------------------------- | ------------------------------------------------------------------------- |
| Guest  | Not signed in                                              | Public pages, PUBLIC regions                                              |
| User   | Signed in with OpenStreetMap                               | Same as guest, plus own profile and OSM notes under their own OSM account |
| Member | A `Membership` row for that region (set in `/admin/users`) | Member-only features of that region                                       |
| Admin  | `User.role = ADMIN` in the database                        | Everything. Counts as a member of every region                            |

Sign-in is OpenStreetMap OAuth only; email/password is disabled (`app/src/server/auth/auth.server.ts`). Membership is the only per-region permission. There are no per-feature or per-category roles.

Core helpers in `app/src/server/authorization/`:

| Helper                                                                | Answers                                                                               |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `checkRegionAuthorization`                                            | May this session open the region at all? (region status, see below)                   |
| `getRegionHasPermissions`                                             | Is this session a member or admin of the region?                                      |
| `canAccessMemberModeForRegion`                                        | Both: region is open to them **and** they are member/admin. Use for member-only reads |
| `authorizeRegionMemberByRegionSlug` / `authorizeRegionMemberByNoteId` | Throws unless member/admin. Use for member writes                                     |

**Rule of thumb:** region status decides whether the region opens. It never grants access to member-only data. A member-only read on a PUBLIC region must use `canAccessMemberModeForRegion`, not `checkRegionAuthorization`.

## Region status

| Status        | Who can open the region                                |
| ------------- | ------------------------------------------------------ |
| `PUBLIC`      | Everyone who knows the URL                             |
| `PRIVATE`     | Members and admins                                     |
| `DEACTIVATED` | Admins only. Others see "Diese Region ist deaktiviert" |

`promoted` is separate from status and does not change access. The public `/regionen` overview lists only promoted PUBLIC regions.

When a region is denied, the page data is redacted before it reaches the client (`redactRegionForDeniedAccess.server.ts`): map, mask, bbox, categories, background sources, exports, contract, welcome, and logo are removed. Only slug, name, status, and product stay for the denied screen.

Tests: `redactRegionForDeniedAccess.server.test.ts`, `app/tests/pages/region-welcome.spec.ts`, `app/tests/pages/docs-region-downloads.spec.ts`. `checkRegionAuthorization.server.test.ts` (status × viewer table).

## Public pages

| Page                                         | Access                          | Notes                                                                                                                             |
| -------------------------------------------- | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `/` (marketing)                              | Public                          | Indexed                                                                                                                           |
| `/kontakt` (incl. Impressum), `/datenschutz` | Public                          | `noindex`                                                                                                                         |
| `/docs/$tableName`                           | Public                          | `noindex`. Optional `?r=<region>` adds region context only when the region is open to the viewer; downloads there need membership |
| `/access-denied`, `/oAuthError`              | Public                          | `noindex`                                                                                                                         |
| `/settings/user`                             | Signed-in users (404 otherwise) | `noindex`. Edits only the user's own profile                                                                                      |

Non-production builds are `noindex` globally (`app/src/routes/__root.tsx`).

Tests: `app/tests/smoke/public-routes.spec.ts` (renders only, does not check `noindex`).

## Admin area

- `/admin/*` requires `role = ADMIN` (`app/src/routes/admin.tsx` → cached `currentUserQueryOptions`). Signed-in non-admins go to `/access-denied`, guests to sign-in.
- Every server function used by the admin UI calls `requireAdmin`, either in the `*.functions.ts` handler or in the `queries/` / `mutations/` file it calls. One exception: reading the map layer order (`getMapLayerOrderFn`) is public, because every map needs it; saving it is admin-only.
- Configuration is admin-only: regions, memberships, QA configs, map dataset uploads and categories, region contracts, data schema, API tokens, private background maps, and the region links of Prüflisten.

Tests: `app/tests/pages/admin.stubbed-auth.spec.ts` (non-admin and guest are turned away). Individual `requireAdmin` call sites have no unit tests.

## HTTP API (`app/src/routes/api`)

| Location                            | Guard                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `api/admin/*`                       | `guardAdminApi`: Bearer `AdminApiToken` (minted by an admin). A few routes use the admin session instead                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `/mcp`                              | `guardAdminApi` (Bearer `AdminApiToken`). Hinweise, Prüflisten, QA and Flächenfinder tools then run the member functions as the token owner                                                                                                                                                                                                                                                                                                                                                                                                             |
| `api/private/*`                     | `ATLAS_API_KEY` (system hooks)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `api/auth/*` (Better Auth)          | Sign-in, callback and sign-out are public; the rest needs the session cookie. `get-access-token` and `refresh-token` answer 404 (`disabledAccountPaths`), so the stored OSM token is only used on the server and never returned to the browser. Test: `app/src/server/auth/authAccountOptions.server.test.ts`                                                                                                                                                                                                                                           |
| `api/auth/osm-token`                | Public, the caller proves its OSM identity with an OSM access token, and OSM tells which OSM application the token was issued to. Only applications on the allow-list `EXTERNAL_API_OSM_APPS` (FixMyCity's own apps, per scope) get an `ExternalApiToken` (1 hour) for `?scope=notes` or `?scope=uploads` (the scope is required). Failed attempts are rate limited per IP, in a bucket of their own; a request without a token is not counted. See [External-API-Token.md](External-API-Token.md)                                                      |
| `api/notes/$regionSlug/$folderId/*` | `ExternalApiToken` (Bearer, scope `notes`). Then `canAccessMemberModeForRegion`: member or admin, a DEACTIVATED region is `404` for non-admins. Any browser origin may call it. See [External-Notes-API.md](External-Notes-API.md)                                                                                                                                                                                                                                                                                                                      |
| `api/*` (top level)                 | Mixed, per route: none for public data (boundaries, map style, stats, campaigns, OSM notes RSS, OSMCha2 changeset RSS), member/admin for region data (`private-backgrounds.$slug.$z.$x.$y`, `regions.$regionSlug.space-finder-tiles.$layer.$z.$x.$y` (also needs `spaceFinderEnabled`, and the run must belong to the region), `uploads.$slug` (non-public uploads: cookie, or an `uploads` token, see below), `notes.$regionSlug.download`, `regions.$regionSlug.uploads-csv`, `export.*`), `ATLAS_API_KEY` for `regions`, `uploads`, `uploads.create` |

Three kinds of keys:

- **`AdminApiToken`**: per admin, revocable, admin-equivalent for `api/admin/*` and `/mcp`.
- **`ATLAS_API_KEY`**: one shared secret passed as `?apiKey=`. On `export.*` and `notes.$regionSlug.download` it replaces the member/admin check (including for DEACTIVATED regions). Treat it as admin-equivalent for those routes.

- **`ExternalApiToken`**: per user, short-lived, one scope per token: `notes` for the external notes API, `uploads` for reading non-public uploads at `api/uploads/$slug`. It carries who the user is, not what they may do: role and region membership are read on every request, so it never gives more access than the user's own login. Anyone who holds a user's OSM token could exchange it, so the exchange only serves OSM OAuth2 applications on the allow-list `EXTERNAL_API_OSM_APPS` (`externalApiToken.const.ts`, checked with OSM's token info). An app on the list reads every private upload the signed-in user may see in TILDA, not single datasets, so only FixMyCity's own apps are listed. Adding an app is a code change. Only an OSM user who already has a TILDA account gets one (no account is created by the exchange). Not accepted by `requireAuth`, server functions, `api/admin/*` or `/mcp`.

`checkApiKey` accepts every request when `NODE_ENV=development`. Never set that on a reachable deployment.

Tests: `checkApiKey.server.test.ts` (`ATLAS_API_KEY`, incl. the development skip), `guardAdminApi.server.test.ts` (`/mcp` and `api/admin/*` tokens: missing, unknown, revoked, demoted owner; a valid token works while the IP is rate limited), `authGuards.server.test.ts` (`guardRegionMembership`, `guardRegionMembershipBySessionOrToken`: Bearer vs cookie vs `Basic`, wrong scope, expired, rate limit), `isAdminOrRegionMember.server.test.ts` (the member rule: admin, member, DEACTIVATED, no regions), `getUploadsForRegion.server.test.ts` (the list of uploads of a region follows the same rule). `osmToken.server.test.ts` (token exchange: OSM rejects the token or is down, app not on the list or not for the scope, no TILDA account, only the hash stored, scope `notes` / `uploads` / missing / unknown, rate limit: own bucket per IP, request without a token not counted), `uploadsBearerAccess.server.test.ts` (non-public upload with a token: member, admin, non-member, wrong scope, expired, no regions, 304 / 206 / CSV / external source, 429; cookie answers `private, max-age=3600, must-revalidate`; permission before format; `Basic` falls back to the cookie; preflight), `proxyCors.server.test.ts` (CORS headers also on proxy errors, S3 HEAD), `proxyExternalUrl.test.ts` and `handleCsvExport.test.ts` (304 for a matching `If-None-Match`, HEAD without the file) and `externalNotes.server.test.ts` (expired / unknown / wrong-scope token incl. `uploads`, wrong origin and preflight). Export membership: `app/tests/pages/docs-region-downloads.spec.ts`.

## Region data

| Data                      | Read                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Change                                                |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Categories (map layers)   | Follows region access. No per-category access                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Admin (region config)                                 |
| Calculator ("Summieren")  | Its own mode, see below. Offered when the region has a category with a dataset to sum                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | n/a                                                   |
| Static datasets / uploads | `public` flag per upload. Non-public files need member/admin of a linked region (a membership of a DEACTIVATED region does not count; an upload without regions is admin-only), checked on the file route (`api/uploads.$slug.ts`) before the format, and the same member rule (`app/src/server/authorization/isAdminOrRegionMember.server.ts`) decides which non-public uploads the region page lists. Cookie, or a Bearer `uploads` token of an allowed OSM app. Answers of non-public files are `private, max-age=3600, must-revalidate`, so a removed member can still see a file the browser cached for up to one hour. Non-public entries show a lock icon. See [Uploads.md](Uploads.md#auth) | Admin                                                 |
| Exports                   | Region config decides **which** tables. Downloading **always** needs member/admin (or `ATLAS_API_KEY`), also on PUBLIC regions. A membership of a DEACTIVATED region does not count, so only admins export those                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Admin (region config)                                 |
| Private background maps   | Member, admin, also on PUBLIC regions. The region loader lists them only for members; every tile is checked again on `api/private-backgrounds.$slug.$z.$x.$y.ts`. A membership of a DEACTIVATED region does not count                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Admin, through the MCP only (`private_backgrounds_*`) |

**Member rule of region files** (`isAdminOrRegionMember`, used by `guardRegionMembership` and `guardRegionMembershipBySessionOrToken`): admin, or a membership of at least one of the given regions; memberships of DEACTIVATED regions do not count and an empty region list is admin-only. It applies to non-public uploads, `export.*`, `notes.$regionSlug.download` and `regions.$regionSlug.uploads-csv`. The external notes API uses `canAccessMemberModeForRegion`, which gives the same answer for member and admin and also hides DEACTIVATED regions.

**Private background maps** (`PrivateBackgroundSource`) are background maps whose tile URL contains a secret token. The token must never reach a browser, not even a member's: the map requests tiles from our own route, which fetches the upstream tile on the server and returns the image only (no redirect, no upstream headers or error text). They are created, changed and deleted through the admin MCP (`private_backgrounds_*`) only. The upstream URL is write-only: neither the MCP nor the admin UI (`/admin/private-backgrounds`, a read-only list) returns it, and it is left out of the audit log, which records only that it was replaced (`tilesUrlChangedAt`). Changes to the linked regions are audited too, as they decide who may load the tiles. Tiles are raster images only (no SVG) and browsers may reuse them for seven days, also after sign-out or after a membership ends (accepted: those tiles were already delivered to that browser). The attribution is HTML written by admins and is not sanitized. Guests and non-members do not see these maps in the selector; a shared link with such a `bg` value falls back to the default map for them.

Tests: `docs-region-downloads.spec.ts` (export: guest denied on PUBLIC, admin allowed), `regionModalAccess.test.ts` (which tables are offered). Non-public upload files: `app/tests/pages/uploads-access.stubbed-auth.spec.ts` (guest 401, non-member 403, member passes). Private background tiles: `proxyPrivateBackgroundTile.server.test.ts` (guest 401, non-member 403, DEACTIVATED region excluded, token never in the response or the log).

## Region modes

The mode routes (`app/src/routes/regionen/$regionSlug/*.tsx`) first require region access (parent layout), then redirect non-members of member-only modes to `/access-denied`. Navigation buttons follow `deriveAvailableModes` and `isMemberOnlyMode` in `availableModes.ts`. The server functions below enforce the same rules on their own.

| Mode                              | Opens for                                                                                                                                     | Shown in navigation when                                                              |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Map (default)                     | Everyone with region access, also for the counts of the map filter (`getMapFilterValueCountsFn`). Nothing is stored; the filter is URL only   | Always                                                                                |
| Hinweise (`/hinweise`)            | Region access. Member-only when the region has internal notes and no OSM notes                                                                | Region has OSM or internal notes enabled. Otherwise the route redirects to the map    |
| Qualitätssicherung (`/qa`)        | Members and admins                                                                                                                            | Member/admin and at least one QA config                                               |
| Prüflisten (`/prueflisten`)       | Members and admins                                                                                                                            | Member/admin (also before the first list exists)                                      |
| Flächenfinder (`/flaechenfinder`) | Members and admins, only when the region has `spaceFinderEnabled` (default off). The flag applies to admins too                               | Member/admin and `spaceFinderEnabled`. Otherwise the route redirects to the map       |
| Summieren (`/summieren`)          | Everyone with region access, also for the sums the server computes (`getCalculatorSumsFn`). Nothing is stored; areas and dataset are URL only | Region has a category with a dataset to sum. Otherwise the route redirects to the map |

Tests: `availableModes.test.ts`, `app/tests/smoke/region-modes.spec.ts` (guests denied; Summieren open to guests), `app/tests/smoke/map-filter.spec.ts` (filter and its counts open to guests), `app/tests/pages/modes-access.stubbed-auth.spec.ts` (signed-in non-member denied, plain member allowed), `canAccessMemberModeForRegion.server.test.ts`.

### Hinweise: OSM notes

- **Read:** fetched in the browser from the public OSM API. Visible wherever the Hinweise page opens.
- **Create:** any signed-in user, posted to openstreetmap.org under their own OSM account (`createOsmNote.server.ts`). Not tied to a region or membership, because the note lands in public OSM data anyway. The compose UI only exists where OSM notes can be read (Hinweise mode, and the inspector link when the region has OSM notes), so this is an accepted gap.
- **Member badge** on an OSM username: only if that OSM account has a `Membership` for this region. A TILDA login without membership is not enough. The list of region members (OSM name + TILDA names) is member/admin-only (`getRegionMemberOsmNames`). Guests never see the badge.

### Hinweise: internal notes

Internal notes are always member-only, including on PUBLIC regions.

| Action                                     | Who                                                                                                                    | Code                                                                                   |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| List / read                                | Member, admin                                                                                                          | `getNotesAndCommentsForRegion`, `getNoteAndComments`, `api/notes.$regionSlug.download` |
| Create note, comment                       | Member, admin                                                                                                          | `createNote`, `createNoteComment`                                                      |
| Resolve / reopen                           | Any member, admin                                                                                                      | `updateNoteResolvedAt`                                                                 |
| Edit / delete note or comment              | **Author only** (must also be member). Admins get no bypass                                                            | `updateNote`, `deleteNote`, `updateNoteComment`, `deleteNoteComment`                   |
| Create / rename folder                     | Member, admin                                                                                                          | `createNoteFolder`, `updateNoteFolder`                                                 |
| Delete folder                              | Member, admin: only empty folders linked to this region only. Admin (`/admin/note-folders`): empty folders, no cascade | `deleteNoteFolder`, `deleteNoteFolderForAdmin`                                         |
| Move note to another folder                | Member, admin                                                                                                          | `moveNoteToFolder`                                                                     |
| Change which regions a folder is linked to | Admin only                                                                                                             | `updateNoteFolderForAdmin`                                                             |

Folders (`NoteFolder`) are assigned to regions in `/admin/note-folders` (admin-only). OSM as a virtual folder in the Hinweise dropdown is not a `NoteFolder` row. Member writes bind the note/comment/folder to the acting region (`assertNoteInRegion` / `assertFolderInRegion`, or the same constraint in the lookup `where`).

The same list / read / create / comment / resolve actions are available to external clients (the iD editor fork) under `api/notes/$regionSlug/$folderId`. They call the functions above with a session built from an `ExternalApiToken` instead of the cookie (`memberCaller.server.ts`), so the member checks are the same. Writes are audited with the user and `changeSource: EXTERNAL_API`. Edit, delete and folder actions are not offered there.

The admin MCP (`/mcp`, tools `note_folders_*`, `notes_*`, `note_comments_*`) offers every action of the table; `note_folders_update` is the admin update (rename and region links). It calls the same functions with the owner of the `AdminApiToken` as session (`adminApiMemberCaller`), so the rules above hold: the owner is an admin and passes the member check in every region, but edits and deletes only own notes and comments, and deletes only empty folders linked to one region. A rejected call answers "Not allowed: …" and names the rule. Writes are audited with the owner and `changeSource: API`.

Tests: `getNotesAndCommentsForRegion.server.test.ts` (non-member gets nothing). `externalNotes.server.test.ts` (external API: member vs non-member incl. PUBLIC region, folder not linked to the region, note of another folder). `notesAuthorOnly.server.test.ts` (edit/delete of notes and comments: author only, another member and admin rejected; lookups scoped to the acting region). `notesMutationsRegion.server.test.ts` (resolve/comment reject notes outside the acting region). `deleteNoteFolder.server.test.ts` (non-empty and shared folders blocked). `moveNoteToFolder.server.test.ts` (target folder must belong to the region). `buildMcpServer.integration.test.ts` (MCP: round-trip, audit attribution, edit/delete of another author rejected).

### Qualitätssicherung

Everything is member/admin-only: navigation, map styles (status colors), area list, evaluations, and comments. Status colors are loaded through an authorized server function, never through public tiles ([QA-Map-Status-Payload.md](./QA-Map-Status-Payload.md)).

| Action                                                  | Who                                                                                                                           |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Read configs, area list, map status, evaluations, users | Member, admin (`canAccessMemberModeForRegion`; the config must belong to the region)                                          |
| Create evaluation (status + comment)                    | Member, admin (`createQaEvaluation`). Author edits the comment (`updateQaEvaluationBody`); status and delete are not editable |
| Create / edit / delete QA config                        | Admin                                                                                                                         |

The admin MCP (`/mcp`, tools `qa_configs_*`, `qa_areas_list`, `qa_evaluations_*`) offers the actions of the table except the map status and the user list. As for Hinweise it calls the same functions with the owner of the `AdminApiToken` as session, so config writes pass the admin form's validation, an evaluation is created as the token owner and only the author edits its comment. `qa_evaluations_create` reads the numbers of the cell from the map table on the server.

Tests: `app/tests/pages/qa-mode.stubbed-auth.spec.ts` (admin happy path), mode tests above. `qaConfigAdminOnly.server.test.ts` (config create/update/delete reject non-admins). `buildMcpServer.integration.test.ts` (MCP: round-trip, invalid indicator rejected, comment of another evaluator rejected).

### Prüflisten

Everything is member/admin-only. A list can be linked to several regions; the acting region must be one of them.

| Action                                                | Who                                                                                                           |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Read lists, entries, GeoJSON download                 | Member, admin                                                                                                 |
| Create list (linked to the acting region)             | Member, admin                                                                                                 |
| Rename list                                           | Member, admin                                                                                                 |
| Delete list                                           | Member, admin: only empty lists linked to this region only. Admin (`/admin/review-lists`): any list, cascades |
| Change which regions a list is linked to              | Admin only (`updateReviewListForAdmin`)                                                                       |
| Create, edit, delete entries; upload GeoJSON; comment | Member, admin. Author edits and deletes own comment (`updateReviewEntryComment`, `deleteReviewEntryComment`)  |
| Answer Prüfkriterien of an entry                      | Member, admin (`setReviewEntryChecklistAnswer`)                                                               |

The admin MCP (`/mcp`, tools `review_lists_*`, `review_entries_*`, `review_entry_comments_*`) offers the member actions of the table except the GeoJSON upload and download. As for Hinweise it calls the same functions with the owner of the `AdminApiToken` as session, so it deletes only empty lists linked to one region. `review_lists_update` is the admin update (rename and region links).

Tests: `reviewListMutationsAuth.server.test.ts` (every member mutation rejects non-members before DB access; rename cannot change region links; shared lists cannot be deleted by members), `getReviewEntry.server.test.ts`, `app/tests/pages/review-lists-mode.stubbed-auth.spec.ts`.

### Flächenfinder

Every Flächenfinder server function (`app/src/server/space-finder/queries/` and `mutations/`) goes through `authorizeSpaceFinderRegion`, directly or via `authorizeSpaceFinderArea` / `authorizeSpaceFinderVariant`: member or admin of the region, **and** `spaceFinderEnabled`. Without the flag the call throws, so the mode is closed for direct requests as well as in the navigation. Any member may edit and run any Gebiet or Variante of the region. `createdBy` on Gebiet and Variante is attribution only and can be null (the user was deleted).

The admin MCP (`/mcp`, tools `space_finder_*`) can list, create and update Gebiete and Varianten incl. their factors and start a calculation. As for Hinweise it calls the same functions with the owner of the `AdminApiToken` as session, so a region without `spaceFinderEnabled` answers "Not allowed: …". It cannot delete a Gebiet or Variante. Writes are audited with `changeSource: API`.

**Result tiles** (hex scores, vegetation, carriageways, census population) are member-only and are not on the public tiles host. The map loads them from `api/regions.$regionSlug.space-finder-tiles.$layer.$z.$x.$y.ts`, which checks in one query that the run is finished (`COMPLETE` or `EMPTY`) and belongs to the region in the URL, that the region has `spaceFinderEnabled` and that the user is a member (admins skip the membership; the flag applies to them too). Non-members get 403 for every failing reason (no membership, flag off, run of another region, unknown or unfinished run or slug), so run ids and slugs cannot be probed; admins get 404. A membership of a DEACTIVATED region still counts here, as in the server functions above. The MVT functions live in the `space_finder` schema, which Martin does not publish. Nginx answers `403` for any `space_finder_*` path on the cached tile host. The cacheless host reaches Martin directly, except those same paths, which Traefik sends to nginx and which also get `403`. A successful check is reused in-process for 60 seconds per user, region and run (denials are not cached), so a membership that ends can still load tiles for up to a minute. Browsers may reuse a tile for seven days (`private`), including an empty tile, also after sign-out or after a membership ends (accepted, same as private backgrounds). Before this route existed the tiles were served publicly with `immutable` caching, so browsers and proxies may still hold older copies; those cannot be recalled.

Tests: `authorizeSpaceFinderRegion.server.test.ts` (flag off rejects members and admins), `availableModes.test.ts`, `serveSpaceFinderTile.server.test.ts` (guest 401, bad input 400 before any query, non-member 403, admin 404, run status and region in the check).

## Comments

Comments share the access of the object they belong to. Only the author edits or deletes a comment (and must still be a member); admins get no bypass. Edits are written with `runWithAuditContextAsync` (audit log with user, IP, `MEMBER_FORM`), and the UI shows "aktualisiert" with `updatedAt`.

| Feature        | Edit own comment                             | Delete own comment | Admin edits others |
| -------------- | -------------------------------------------- | ------------------ | ------------------ |
| Internal notes | Yes (`updateNoteComment`)                    | Yes                | No                 |
| QA evaluations | Yes, comment only (`updateQaEvaluationBody`) | No                 | No                 |
| Prüfeinträge   | Yes (`updateReviewEntryComment`)             | Yes                | No                 |

Tests: `updateQaEvaluationBody.server.test.ts`, `updateReviewEntryComment.server.test.ts`, `deleteReviewEntryComment.server.test.ts`, `notesAuthorOnly.server.test.ts`.

## Known gaps and open decisions

- **Author vs. admin:** product memory was "author or admin may edit". The code is author-only everywhere. Decide before adding an admin bypass.
- **Exports:** members-only is not a per-region setting; it is always on.
- **Not tested on purpose:** each individual `requireAdmin` call site in admin server functions (covered by the `/admin` route guard test and code review).
