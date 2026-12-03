# US-005 — Civic Complaint Submission implementation plan

## Baseline and scope

The [clarified specification](spec.md) and [nine resolved decisions](gap-registry.md) govern the plan. US-001 identity, US-002 authentication and US-004 logout are complete and their required integration points are present. Preserve the existing US-003 profile flow and pre-existing worktree changes. The planned additions are the complaint submission API, persistence and protected frontend form. Existing routes and API contracts remain compatible. No new dependencies are planned.

## Mandatory reuse assessment

| Capability | Existing file or component | Action | Justification and compatibility impact |
| --- | --- | --- | --- |
| Citizen ownership | Backend Identity `User` and existing verified citizen principal | REUSE | Resolve the owner from the verified principal and reference canonical `users.id`. Preserve current role and identity semantics without a duplicate citizen model. |
| API authorization | `CitizenAuthenticationSecurity.java` and `CitizenAuthenticationFilter.java` | EXTEND | Add the exact complaint POST boundary to existing stateless Bearer protection and reuse current-role checking and 401/403 responses. Preserve registration, login, current-user and profile rules. |
| HTTP responses and validation | `ApiExceptionHandler.java`, Identity request and response DTO patterns | EXTEND | Preserve shared envelope conventions and add complaint-specific validation, conflict and size error mapping. Keep JSON strictness and the byte limit scoped to complaint POST. |
| Persistence infrastructure | PostgreSQL, Flyway and `V1__create_users.sql` | REUSE | Follow existing identity, UTC timestamp and integration conventions. Keep applied migrations and the users schema intact. |
| Complaint ownership and storage | No existing complaint module or table | CREATE | Add the next Flyway migration and complaint entity, repository, category and status definitions in the Complaints module. Keep complaint persistence owned by that module. |
| Creation, reference and replay | No equivalent complaint use case | CREATE | Add complaint-specific service, DTOs, mapping and HTTP boundary. Keep ownership, reference and replay decisions in the backend and database. |
| Auth and transport | `frontend/src/features/identity/useCitizenAuth.ts`, `frontend/src/services/api.ts` | EXTEND | Add authenticated complaint submission using existing Fetch and session-generation handling. Preserve verification, 401/403 transitions, expiry, logout and independent profile requests. |
| Protected navigation | `frontend/src/App.tsx`, `CitizenDashboard.tsx`, `LandingPage.tsx` | EXTEND | Add protected routing, fixed complaint return intent and working entry points. Maintain public fallback and existing ordinary login and logout destinations. |
| Form and presentation | `AccountFrame`, profile and registration form patterns, shared header and colors | REUSE | Apply compatible layout, labels, validation, focus and feedback patterns. Keep shared UI behavior intact. |
| Complaint UI and category catalog | No shared eight-category catalog or complaint form found | CREATE | Add a complaint feature page, normalized validation and a shared frontend category catalog consumed by landing and form. Verify parity with the authoritative backend definition. |
| Verification | Backend HTTP/PostgreSQL tests, frontend Playwright configuration and existing regression suites | REUSE | Add focused complaint coverage using the existing harnesses and disposable PostgreSQL. Preserve prior story coverage. |

## Backend, database and API integration

1. Add the next available versioned Flyway migration, expected V2 from the inspected inventory. Create the canonical complaints table with bigint identity bounded to safe JSON integers, restrictive user FK, unique reference, required fields, enum and PIN constraints, and equal database-generated initial timezone-aware timestamps. Recheck the migration inventory before implementation.
2. Persist replay metadata atomically with the complaint. Use a database uniqueness constraint scoped to citizen and UUID, with the immutable normalized request and committed response available for replay. Keep replay metadata for the complaint lifetime. On a matching concurrent retry, wait for the committing transaction and return its original 201 data. A mismatch returns 409. Handle the uniqueness outcome at a transaction boundary where rollback cannot poison subsequent lookup or allocation. A failed validation or rolled-back creation leaves the key reusable.
3. Generate a secure random `CL-` reference with 12 approved-format characters. Use the unique constraint to detect collisions and allow three additional allocations after the initial attempt. Distinguish reference collisions from citizen-key contention. Exhaustion returns generic 500 without persisting partial data.
4. Route authorized POST through complaint-local request handling. Run the existing Bearer and current-role checks before media type or body validation. Enforce 32,768 bytes both when length is declared and while reading a body without declared length. Bound the read before deserialization and return the exact 413 envelope. Apply local strict object parsing for duplicate, unknown and server-owned fields, wrong types and malformed JSON. Validate the key and normalize the approved fields before calling the complaint creation service.
5. Return the clarified 201 payload from committed data with `SUBMITTED`, the generated reference and UTC `createdAt`. Use standard 400, 401, 403, 409, 413, 415 and 500 envelopes. Keep complaint content, credentials and replay keys out of diagnostics. The new endpoint uses no complaint-specific rate limiter and preserves existing Bearer, CORS and CSRF boundaries.

## Frontend integration

1. Extend the route shell to protect `/complaints/new` and route the signed-out deep link through login with a fixed internal return to the form. Preserve the dashboard destination for ordinary login and the public landing destination for logout. Activate dashboard reporting and both primary landing CTAs only for verified citizens. Restore verification on landing through the shared auth hook and show public CTAs while unverified.
2. Build the responsive, accessible manual form using the shared category catalog and existing layout. Mirror normalization and code-point counts, validate independently, associate field messages and focus the first applicable error. Use existing global feedback patterns for recoverable failures.
3. Keep the draft, original normalized payload and UUID in form-session memory. Suppress repeated submit while pending. Send the UUID through the centralized Fetch client. For uncertain results, offer a manual replay of the original request. Require explicit acknowledgement before a modified logical submission starts with a new key. Let dispatched writes settle and check both form lifetime and auth generation before applying any response effects, including 401/403, navigation and feedback. Preserve auth on transport failure.
4. Confirm dirty cancellation, disable Cancel while pending, and allow navigation and logout. Show the committed reference and status in place, focus the success heading and announce the result. Back to Dashboard navigates to the existing dashboard. Report Another Issue resets to a blank form. Neither reload nor re-entry restores the draft or key.

## Ordering and verification

Establish the migration and persistence contract before wiring the service. Add targeted backend and browser tests before or alongside implementation. Frontend form and catalog work can use approved contract fixtures while backend tests are prepared. Integrate the route shell, authenticated Fetch and committed response after each boundary is ready. Run the application checks and record actual results during Implement.

| Criteria | Planned verification |
| --- | --- |
| AC-001, AC-002 | Browser coverage of Dashboard, both landing CTAs, public fallback, fixed post-login destination, ordinary login, keyboard and touch input. Compare backend category codes and frontend catalog against the approved labels. |
| AC-003, AC-010 | Matching frontend and backend validation vectors for field boundaries, Unicode whitespace, supplementary characters, CRLF, disallowed controls, exact codes and ASCII PIN. Verify accessible feedback, counters, focus and responsive layouts. |
| AC-004, AC-006 | Real PostgreSQL verifies migration from the prior schema, canonical owner, timestamps, reference and ID constraints, concurrent inserts, controlled collisions and exhaustion with no partial write. Verify the committed HTTP response. |
| AC-005, AC-011 | Verify authorization precedence, strict JSON and all error envelopes. Exercise exactly 32,768 bytes and oversized requests with and without declared length. Confirm legacy endpoints and authorization behavior remain compatible. |
| AC-007 | Exercise concurrent same-key submission, normalized equivalents, mismatch, citizen separation and rollback. Browser tests cover single dispatch, retained draft, same-payload retry, acknowledgement before a new key and absence of automatic retry. |
| AC-008, AC-009 | Verify cancel, reset, success focus and announcement, no browser storage, navigation and logout cleanup, expiry and role denial. Delay success and failure across navigation and re-login and check that old results cannot change the current form or session. |

Run the backend Maven Wrapper build and tests using isolated PostgreSQL, plus frontend lint, production build and Playwright regression and submission tests. Exercise real API/browser integration against the existing Vite proxy with isolated data. Document the accepted limits around lost in-memory replay keys and completion of dispatched writes after navigation or logout.

No unresolved clarification or prerequisite blockers were found for Plan. Tasks requires explicit authorization.
