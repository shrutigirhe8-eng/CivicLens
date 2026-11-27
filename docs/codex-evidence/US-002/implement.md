# US-002 — Implement evidence

## Build

- Reused the canonical User entity, role codes, existing Argon2id encoder, rolling-window limiter, Spring Security infrastructure, Vite proxy, common account frame and header. Extended the Identity repository, strict input handling, API exception mapping and shared frontend client. Added the Spring-managed JOSE dependency, auth endpoints, JWT configuration, login security filter/chain, centralized frontend auth state, and login and dashboard views. The login limiter uses a separate instance with its own configuration.
- Added `POST /api/v1/auth/login` and `GET /api/v1/auth/me`. Login success is the only response with an access token. Protected requests use `Authorization: Bearer`, and auth endpoints set no-store. The app uses no authentication cookies.
- Inspected V1 and the canonical model. Used and validated V1 only in disposable PostgreSQL. US-002 introduces no migration or new table. Backend builds ran from an isolated copy excluding the working dotenv file and workspace build output.

## Test

| Check | Observed result |
| --- | --- |
| `mvnw.cmd -o -B clean package` with isolated PostgreSQL and generated test signing configuration | Passed. 11 tests, zero failures, errors or skips. Compiled with release 17 on JDK 21 and produced an executable JAR. |
| `npm test -- --workers=1` with headless Edge, packaged backend, Vite HTTP proxy and isolated PostgreSQL | Passed all seven tests, including live registration and live login/refresh. |
| `npm run lint` and `npm run build` | Both passed. |
| Packaged startup with the signing key omitted | Startup rejected the missing key. The isolated Flyway history contained only successful V1, and the disposable database was stopped after verification. |
| Backend build and live application log scans | No matches for synthetic password fixtures, internal auth failure fixtures, or raw JWT patterns in the checked logs. |

An initial isolated context run found the required local dotenv file absent. A blank fixture in the isolated copy and process-local test settings allowed the final test runs. The configured development database and dotenv file were outside verification.

## Review

| Criteria | Evidence |
| --- | --- |
| AC-001–AC-007 | Real HTTP tests cover successful token payload, exact generic 401, missing and invalid fields, 415, malformed payloads, no token on failure, and equal encoder work for missing, wrong-password and administrator cases. |
| AC-008–AC-013 | JWT and HTTP tests cover HS256 and approved claims, signature tampering, algorithm and claims rejection, time boundaries, missing authentication and deleted subject, role change and insufficient access, and Bearer requests without Origin. |
| AC-014–AC-017 | Playwright covered login and protected-route redirects, reload through /me, focus checks, sessionStorage, timed expiry and 401 clearing, and token retention with hidden citizen content on 403 or transient failure. The live smoke exercised real registration, login and restoration. |
| AC-018, AC-021 | Real HTTP tests verify the exact 429 and Retry-After, ignored forwarded headers, bypass of parser/lookup/hash on rejection, rolling-window reset and atomic admission under concurrent requests. |
| AC-019–AC-020 | HTTP tests check no-store on auth responses, no authentication cookies, and response shapes. Log scans found no sensitive fixtures. US-001 backend and browser regressions passed, including independence of the registration budget. |
| AC-022 | Backend and frontend automated tests, lint and builds passed. Production HTTPS is documented. |

## Document

- Added the [citizen authentication guide](../../citizen-authentication.md), added blank signing-configuration keys to the environment template, and updated the [task checklist](../../../specs/US-002-citizen-login-and-jwt-authentication/tasks.md) and [story tracker](../../../specs/story-index.md).
- Reviewed change scope and whitespace. Changes are uncommitted. Generated outputs, browser reports, disposable database files, and secrets are excluded from the deliverables.
