# External API token

A browser app on another origin (the iD editor fork, a map app) has no TILDA cookie. It exchanges the user's OpenStreetMap access token for a short-lived **TILDA token** of one scope and sends it as `Authorization: Bearer` to that API: `notes` ([External-Notes-API.md](External-Notes-API.md)) or `uploads` ([Uploads.md](Uploads.md#auth)). Access rules: [Permissions.md](Permissions.md).

Code, the source of truth for scopes, lifetimes, apps and error codes: `app/src/server/auth/externalApiToken.const.ts`, `app/src/server/api/auth/osmToken.server.ts` (exchange), `app/src/server/auth/externalSession.server.ts` (Bearer check), `app/src/server/api/util/externalApiResponses.server.ts` (errors).

## Exchange

`POST /api/auth/osm-token?scope=<scope>` with `Authorization: Bearer <OSM access token>`. TILDA asks OSM (`/oauth2/token/info`, always production OSM, also from development and staging) whose token it is and which OSM application it was issued to, and returns a token for an existing TILDA user. It creates no account and never stores the OSM token. The token only says who the user is; role and region membership are checked on every request. When it expires, the client exchanges the OSM token again.

## Allowed OSM apps

Whoever holds a user's OSM token could ask for a TILDA token for that user, so only the OSM applications in `EXTERNAL_API_OSM_APPS` get one. An app on the list reads everything its scope gives the user, for `uploads` every private file of their regions. So only apps of FixMyCity go there, with the scopes they need.

**The redirect URIs are part of the rule.** Every origin registered as redirect URI of an OSM application can get an OSM token for it, and then a TILDA token. When the list changes, review the redirect URIs in the OSM settings of that application and keep them to origins of FixMyCity. Scopes apply per OSM application, so an app that needs fewer scopes gets an OSM application of its own.

Adding or removing an app is a code change with review. Tokens of a removed app work until they expire, or delete their rows (see [Operations](#operations)).

## Errors

Errors are JSON `{ "error": "<code>", "message": "…" }`, codes in `externalApiResponses.server.ts` and, for notes, [External-Notes-API.md](External-Notes-API.md#errors). For a client: `401` → exchange again or log in, `403` → no access for this user or app, `429` → wait `Retry-After` seconds. Only failed attempts count towards the rate limit (`app/src/server/api/util/failedAuthRateLimit.server.ts`); a valid token always works.

## CORS

Any origin may call these routes, without cookies (no `credentials`); the token is the access check. Code: `app/src/server/api/util/cors.ts`.

## Operations

To end all external sessions of a user, delete their rows in `ExternalApiToken`. Writes through the notes API appear in the audit log with `changeSource: EXTERNAL_API`.
