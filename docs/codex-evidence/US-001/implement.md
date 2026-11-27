# US-001 — Implement evidence

## Build

- Reused the Spring Boot bootstrap, Maven wrappers, MVC, JPA, Flyway, PostgreSQL settings, and existing backend smoke test. Added the Identity registration layers, shared API exception handler, and endpoint-scoped security, Argon2id and limiter. Spring Security configuration and web modules preserve the unrelated actuator route behavior. The Argon2id provider is pinned to Bouncy Castle 1.87. [Bouncy Castle release notes](https://www.bouncycastle.org/resources/new-release-bouncy-castle-java-1-87/)
- Reused the React entry point, Vite and TypeScript tooling. Replaced the starter demo with registration and a login placeholder, added one shared API client and same-origin development proxy, and added Playwright as verification tooling only.
- Added `V1__create_users.sql` for the canonical identity table, uniqueness constraints, role constraint, and database-maintained timestamps. Added public `POST /api/v1/auth/register` with the approved 201, 400, 409, 415, 429 and 500 contracts.
- Used the packaged encoder dependencies for a local measurement. The selected Argon2id parameters use 19 MiB, two iterations, and one lane. Twenty synthetic encodes after five warmups averaged 52.8 ms on this workstation. Deployment performance was outside this measurement.

## Test

| Command or check | Actual result |
| --- | --- |
| `mvnw.cmd -B clean package` with the disposable datasource | Passed. Seven tests, zero failures, errors or skips. Produced the executable JAR. Compiled with `--release 17` and ran on JDK 21. A separate JDK 17 runtime was unavailable. |
| Flyway and Hibernate startup against disposable PostgreSQL 17.11 | Flyway applied V1 to an empty schema, and later startup validated the migration and JPA mappings. |
| `npm test` with installed headless Edge and real backend smoke enabled | Passed all three tests. The live test used Vite, the packaged application and the disposable database. A database row-count check confirmed exactly one additional citizen. |
| `npm run lint` and `npm run build` | Both passed. |
| Final backend build log scan | No matches for synthetic password or forced-error fixtures or identifier values in duplicate constraint details. The initial integration run exposed test input in debug logging. The request parser now reads the stream directly and the final log check passed. |

## Review

| Acceptance criteria | Verification |
| --- | --- |
| AC-001–AC-007 | Real HTTP integration asserted 201, exact duplicate 409 responses, required/type/format validation and the minimum-password 400. Parser tests exercised canonicalization, Unicode, malformed JSON, duplicate keys and unexpected fields. |
| AC-008 | Browser interaction test showed confirmation mismatch, focused the associated field and sent no POST. |
| AC-009–AC-012 | Real PostgreSQL assertions verified stored Argon2id, independent salts, full-length Unicode password verification, automatic role and timestamp behavior. API assertions covered privilege input rejection, response field count and generic 500 handling. |
| AC-013–AC-015 | Public API worked without credentials and actuator health stayed available. Browser tests verified keyboard navigation, narrow layout, loading and duplicate submission protection, accessible errors, live success navigation and network feedback. |
| AC-016 | Parallel HTTP requests for each unique identifier produced one success and one matching 409. PostgreSQL had exactly one row for the competing key. |
| AC-017 | Backend and frontend checks and builds passed as recorded above. |
| AC-018–AC-019 | Controlled-clock and concurrent limiter tests verified defaults, rolling expiry, request accounting, address isolation and overrides. Real HTTP verified forwarded header spoofing did not change the budget, 409 responses remained available, and 429 included the approved body and timing header. Mockito spies verified the blocked request did not reach the encoder or repository. |
| AC-020 | Browser test verified form-level 429 feedback and the operational guide covers restart, replica and shared-IP limitations. |

The configured PostgreSQL database had no users table and zero Flyway entries in the initial read-only check. During the work, a subsequent read-only check found successful V1 and zero users. The process that applied the migration was unconfirmed. The authorized build and browser verification used the separate disposable database. The configured schema was preserved in its observed state. The disposable service started for verification was stopped.

## Document

- Added the [registration and verification guide](../../citizen-registration.md) and updated the [task checklist](../../../specs/US-001-citizen-registration/tasks.md) and [story tracker](../../../specs/story-index.md).
- Reviewed Git scope for backend, frontend, tests and story documentation. Build outputs, local environment values, browser reports and database files are excluded from the deliverables. Changes are uncommitted.
