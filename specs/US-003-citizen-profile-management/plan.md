# US-003 — Citizen Profile Management plan

**Stage** Plan complete  
**Inputs** [Clarified specification](spec.md), [seven resolved gaps](gap-registry.md), [CivicLens governance](../../constitution.md)

## Scope and prerequisites

Add own-account profile viewing and editing through the protected `/profile` page and `GET` and `PATCH /api/v1/citizens/me/profile`. US-001 and US-002 are recorded complete and their relevant implementation and tests are present. Preserve their API and auth behavior and existing landing, registration, login and dashboard behavior. No schema migration, additional identity table, profile administration, credential changes, uploads, logout or complaint functionality.

Repository inspection found the V1 unique phone constraint and timestamp trigger, canonical Identity types, scoped Bearer security, shared frontend authentication hook, and profile placeholder. There is no profile endpoint or page. No dependency blocker was found during static review. Toolchain, isolated PostgreSQL and browser readiness must be confirmed before executable verification.

## Mandatory reuse assessment

| Capability | Existing component or file | Action | Justification and compatibility impact |
| --- | --- | --- | --- |
| Canonical profile data | `User.java`, role enum and `V1__create_users.sql` | REUSE table and role, EXTEND entity | Read the existing timestamp and expose bounded name/mobile changes through the canonical entity. Keep credentials, identity, role and creation date outside update logic. |
| Concurrent writes | `UserRepository.java`, V1 unique phone constraint and update trigger, registration constraint handling | EXTEND repository, REUSE constraints | Add a same-account locking lookup and rely on the unique constraint for cross-account races. Preserve registration queries, trigger and migration. |
| Input handling | `IdentityInput.java`, `RegistrationInput.java` and frontend registration validation | EXTEND | Reuse strict JSON parsing and name/mobile normalization and messages. Preserve registration's required fields and keep PATCH optional-field semantics in profile. |
| Profile contract and use case | No profile-specific controller, service or DTO | CREATE | Add focused Identity code for the six-field profile contract, transactional updates and response mapping. Keep the current-user DTO compatible. |
| Bearer authorization | `CitizenAuthenticationSecurity.java`, `CitizenAuthenticationFilter.java`, verified principal, `CitizenTokens.java` | EXTEND matching, REUSE authentication | Match the profile API and require current citizen authority. Preserve existing login/register matching, token policy and independent throttling. |
| Error contracts | `common/ApiExceptionHandler.java` and existing auth errors | EXTEND | Add scoped profile validation, media type, conflict and generic errors with exact messages and no-store. Preserve existing envelopes and scope. |
| Shared HTTP client | `frontend/src/services/api.ts` | EXTEND | Share same-origin protected request mechanics for current-user and profile GET/PATCH. Keep public requests credential-omitting and reject credential-bearing redirects. |
| Shared authentication state | `useCitizenAuth.ts`, `App.tsx` and existing `/me` response | EXTEND | Add the profile route and same-account update handling. Preserve existing expiry, denial, retry and token retention behavior. |
| Layout, form and profile entry | `SiteHeader`, `AccountFrame`, dashboard placeholder, shared CSS and Identity form styles | REUSE layout, EXTEND dashboard, CREATE profile and initials UI | Keep header placement and public actions. Replace the Profile placeholder with a real link, add the protected header shortcut, and reuse existing theme and field feedback patterns. |
| Verification | Backend HTTP/JUnit patterns, isolated PostgreSQL and Playwright fixture suites | EXTEND | Add real database/HTTP profile coverage and browser fixtures. Keep all applicable account and public-page regressions. A live browser-to-API profile round trip is optional. |

## Backend, persistence and security

- Add profile controller, request parsing, profile DTO/mapper and service under the Identity module. Scope strict JSON, malformed/media-type handling, body rejection and no-store behavior to the new contract. Read only the verified principal's account ID. Return exactly the six approved fields and success messages. Serialize `createdAt` as a UTC ISO 8601 instant. Never serialize the entity or include password hashes, credentials, or internal details in responses or logs.
- Reuse the US-002 stateless Bearer chain and current-account role check through explicitly scoped profile matching for supported requests, including safe handling of HEAD on the read path. Apply the approved 401 and 403 envelopes and no-store to success and error paths. No cookies, forwarded authentication changes, new login throttling behavior, or changes to existing protected or public APIs.
- Track physical presence of editable fields in PATCH. Reject empty, malformed, non-object, duplicate, unknown, read-only, null or wrong-type input with the documented 400 conventions. Normalize and validate submitted names and phones with the US-001 rules, preserving omission. Return the approved 415 for unsupported PATCH media types.
- In a write transaction, lock and reload the canonical row by authenticated ID before comparing or applying changes. Recheck current citizen role against the locked row. This serializes same-account writers and lets each compare against the most recent committed values. Update only supplied fields after normalization. Return the current profile on a valid no-op without issuing an update. Actual writes use the existing trigger and preserve `created_at`.
- Flush within the transaction and let the existing unique phone constraint decide cross-account races, including registration racing with a profile update. Translate the named phone-constraint violation to the exact 409 once the write has rolled back, so a losing combined update persists neither field. Preserve generic 500 for other persistence failures. No precheck substitutes for the database constraint.

## Frontend and integration

- Extend the route shell so `/profile` uses the same protected-route gate as `/dashboard`. Make the dashboard Profile entry and right-side avatar link to `/profile`. Render matching initials in the header and summary using the first visible character of the first and last whitespace-separated name parts, uppercase where applicable, with one for a single-part name.
- Add focused profile feature code using the existing theme, shared layout and form styles. Fetch through the same-origin Bearer client. Render name/mobile as editable, and email, role, numeric ID and creation date as read-only. Format the date locally with the month written out. Display +91 independently of the ten-digit mobile value.
- Maintain fetched/saved values separately from draft values. Submit changed editable fields only, prevent duplicate saves and Cancel while pending, and update the saved snapshot from the response. Cancel restores the last authoritative values in place without a request. Preserve draft on eligible failures, map 409 to the mobile field, associate errors and focus the first invalid field, provide explicit transient-failure retry, and announce save and failure feedback. Do not prompt on ordinary navigation away.
- Merge the confirmed same-account name into shared state immediately after a successful PATCH. Tie profile results to the active auth context and track data freshness separately from authorization. An older successful `/me` response may refresh authorization only as appropriate, with the newer confirmed name preserved. A newer definitive 401/403 takes precedence and invalidates affected profile results. Suppress late results from superseded identities or contexts.
- On definitive 401/expiry clear authentication, hide profile data and replace navigation to login. On 403 retain the token, clear citizen authorization, hide profile data and show Access denied. On network/5xx retain token and use the appropriate profile-operation or verification retry state. Keep public routes, existing dashboard functionality and login/`/me` contracts compatible.

## Verification strategy

| Criteria | Planned verification |
| --- | --- |
| AC-001–AC-003 | Browser fixtures for dashboard entry, direct unauthorized route, green header link and matching summary initials, single-part names, local date, read-only details and +91 presentation. HTTP GET asserts exact six-field body. |
| AC-004–AC-006 | Real Bearer HTTP checks for name-only, phone-only and combined PATCH, normalization, omitted field preservation, exact envelopes, no-op timestamps, bad format/media type and strict payload rejection. Browser verifies editable boundaries and field feedback. |
| AC-007–AC-009 | Isolated PostgreSQL checks for own number, conflict with another account, concurrent cross-account claim and rollback, same-account non-overlapping and overlapping edits, immutable creation time, and update timestamp. Attempt account-selector injection and verify isolation. |
| AC-010–AC-012 | Browser tests with controlled responses for success merge, stale `/me`, superseded auth results, pending actions, cancel, retry and 401/403/expiry behavior. HTTP verifies no-store, exact auth/generic errors and absence of sensitive fields. |
| AC-013–AC-014 | Keyboard, accessible names/state and responsive desktop/tablet/mobile fixtures. Run isolated real Bearer HTTP integration, browser fixtures, landing/registration/login/dashboard regressions and applicable builds and lint. |

Use synthetic accounts, test-only signing settings and isolated PostgreSQL. Use a separate backend build copy or output to avoid reloading an active configured backend. No dependency additions are planned. Document the API and verification workflow, and report actual outcomes and any unverified evidence during Implement.

## Sequencing

Confirm environment and canonical schema, then implement and test backend validation, persistence and secured API. Frontend layout and profile client work can proceed against the approved contract fixtures. Integrate authentication-state handling and verify races, response contracts and regressions before closing acceptance criteria.

No builds, runtime checks or application edits occurred during Plan. Tasks requires an explicit request.
