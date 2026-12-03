# US-003 — Implement evidence

## Build

- Reused the canonical User entity, repository, registration input conventions, V1 phone uniqueness and timestamp trigger, Bearer authentication, shared header, form styles and API client. Extended repository locking, scoped security, common error mapping, frontend route composition and citizen auth state.
- Added profile DTOs, parser, service, mapper and controller in Identity, and the protected profile view, initials and form/client behavior in the frontend. The existing dashboard Profile card now links to the profile.
- Added `GET` and `PATCH /api/v1/citizens/me/profile`. No schema migration, dependency or credential configuration change. The backend build used a separate copy without the configured dotenv file or workspace build output.

## Test

| Check | Observed result |
| --- | --- |
| `mvnw.cmd -o -B clean package` with the disposable PostgreSQL instance and generated test signing config | Passed all 12 tests, including profile HTTP/database integration and US-001/US-002 regressions. Built the executable JAR with the Java 17 target on JDK 21. |
| `npm test -- --workers=1` with headless Edge | Passed all 10 Playwright tests. Profile coverage used controlled fixtures. Live login and registration used the packaged backend and Vite proxy against isolated PostgreSQL. |
| `npm run lint` and `npm run build` | Both passed. |
| Final backend and live service log scans | No matches for synthetic passwords, raw JWT patterns, or the profile internal-error test fixture in the checked logs. |

## Review

| Criteria | Evidence |
| --- | --- |
| AC-001–AC-003 | Browser tests covered the dashboard and header profile links, direct unverified navigation, read-only details, local month formatting, the canonical phone input and matching multi-part/single-part initials. HTTP checks verified the exact six-field profile payload. |
| AC-004–AC-006 | Bearer HTTP tests exercised name, mobile and combined changes, canonical normalization, omitted fields, unchanged no-op timestamps, prohibited and malformed fields and boundary cases. Browser checks covered invalid field feedback and read-only presentation. |
| AC-007–AC-009 | Real PostgreSQL proved exact duplicate response and full rollback of a combined edit, one successful concurrent claim, preservation of omitted values during simultaneous same-account writes and a later name write taking precedence. HTTP tests rejected account selectors and checked created/updated timestamps. |
| AC-010–AC-012 | Browser fixtures verified shared profile name updates, stale /me handling, late save after denial, pending/Cancel controls, draft retention and retry, and token handling for 401, 403 and transient errors. Real HTTP verified expired and invalid authentication, current-role denial, no-store, the generic 500 and redacted payloads. |
| AC-013–AC-014 | Browser checks covered 360, 768 and 1280 pixel viewports, field/focus/action semantics and profile behavior. The required backend, frontend, and existing route regressions and applicable builds passed. |

The separate live browser-to-profile round trip was optional and was outside this run. The real profile HTTP suite used disposable PostgreSQL, and the Playwright profile suite exercised the browser with controlled responses.

## Document

- Added the [citizen profile guide](../../citizen-profile.md). Updated the [task checklist](../../../specs/US-003-citizen-profile-management/tasks.md) and [story tracker](../../../specs/story-index.md).
- Reviewed the Git change scope for Identity, security, frontend, tests and story documentation. Changes are uncommitted. Generated outputs, browser reports, database files and secret values are excluded.
