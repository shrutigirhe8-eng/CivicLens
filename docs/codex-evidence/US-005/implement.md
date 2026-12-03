# US-005 — Implementation evidence

## Build

- Added the Complaints module, citizen-only `POST /api/v1/complaints` and Flyway V2. The complaint row holds the original normalized fields, server-assigned result and citizen-scoped UUID in one transaction. PostgreSQL uniqueness guards concurrent replay and public reference allocation.
- Reused the existing citizen principal, Bearer chain, error envelopes, auth hook, centralized Fetch client, route shell, header and frontend styling. Added the complaint form and one shared frontend category catalog. No dependencies or deployment configuration changed.
- Scoped the strict JSON boundary and 32 KiB byte limit to the authorized complaint POST. Preserved prior endpoint behavior and did not change the users schema or V1.

## Verification

- Offline Maven verification and packaging passed with 15 tests against isolated PostgreSQL. The suite exercised V1 and V2 migration, authentication precedence, invalid request inputs, the exact byte boundary, over-limit bodies with and without Content-Length, replay contention, reference collisions and protected user foreign keys. Maven 3.9.11 used the existing task-local cache and an approved unsandboxed run for Java archive access.
- The full Playwright run passed 24 tests in headless Edge through an externally started Vite server and a packaged backend connected to a separate isolated PostgreSQL database. Live complaint submission verified the actual returned reference and all eight frontend category codes against the real API. Existing registration, login, landing, profile and logout checks passed.
- Five focused complaint checks passed on the final frontend, including simulated browser snapshot reset and a delayed result after logout and sign-in as another citizen. Frontend lint and the production build passed.
- The first browser pass exposed assertions tied to retired homepage copy and dashboard placeholders, plus a storage assertion that included a tooling-owned key. Updated the assertions and reran the suite with a fresh backend process to keep existing rate limits in effect.

## Review

| Criteria | Verification |
| --- | --- |
| AC-001, AC-002 | Protected deep link, fixed post-login destination, both verified landing actions, public fallback, dashboard link, native category input and live category-code consistency. |
| AC-003, AC-010 | Frontend and backend boundary cases, Unicode normalization, strict category and PIN validation. Browser checks covered validation focus, confirmation controls and three viewport widths. |
| AC-004, AC-005, AC-006, AC-011 | Real HTTP and PostgreSQL verified the committed response, principal-derived ownership, initial UTC timestamps, strict errors, role checks, constraints, bounded collision recovery and the complaint-only body limit. |
| AC-007, AC-008, AC-009 | Browser verification covered single dispatch, manual replay, modified-submission acknowledgement, retained recoverable input, confirmation, reset, stale form results and protected routes. Backend verification covered concurrent replay, citizen separation and reuse after failed attempts. |

The [citizen-facing guide](../../civic-complaint-submission.md) documents how to retry and what can happen if a key is lost or a dispatched complaint commits after leaving the form.
