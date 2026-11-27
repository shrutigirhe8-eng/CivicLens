# US-001 — Citizen Registration tasks

**Stage** Implementation complete and verified.  
**Inputs** [Specification](spec.md), [Plan and reuse assessment](plan.md), [resolved gap registry](gap-registry.md)

The completion record and criterion-level verification are in the [Implement evidence](../../docs/codex-evidence/US-001/implement.md).

## T-01 — Confirm build and database prerequisites

- [x] **Verified**
- **Traceability** FR-010, AC-017
- **Module** Build and verification
- **Expected touchpoints** Maven wrappers, POM, frontend manifest and lockfile, PostgreSQL and Flyway metadata
- **Dependencies** None
- **Action** Reuse the existing entry points. Confirm dependency resolution and Java 17 compatibility, frontend install/build tooling, access to isolated PostgreSQL, and whether the target has a canonical users table or Flyway history.
- **Verification** Record actual versions and readiness. Classify the schema as fresh, compatible, or incompatible. Escalate incompatible schema to the owner before migration and record any verification blocker.

## T-02 — Establish the canonical identity schema

- [x] **Verified**
- **Traceability** FR-005, FR-006, FR-008, FR-010, AC-010, AC-016
- **Module** Identity persistence
- **Expected touchpoints** Flyway migration directory, users entity, role code, repository and PostgreSQL integration tests
- **Dependencies** T-01
- **Action** Reuse a compatible canonical table or add one versioned migration for a fresh schema. Map generated numeric BIGINT identity, required columns, database-maintained timezone-aware timestamps, constrained roles and separate unique keys for canonical email and phone. Retain Hibernate validation.
- **Verification** Run Flyway then Hibernate validation against isolated PostgreSQL. Verify generated IDs, required fields, each unique constraint, initial timestamp equality, and update behavior. Preserve existing applied migrations and data.

## T-03 — Establish password encoding

- [x] **Verified**
- **Traceability** FR-007, FR-014, AC-009, AC-012
- **Module** Identity and security
- **Expected touchpoints** POM, Argon2id encoder configuration and unit tests
- **Dependencies** T-01
- **Action** Extend the existing build with justified compatible Argon2id support. Calibrate encoder settings and expose a narrowly scoped encoder for registration.
- **Verification** Prove accepted long and Unicode passwords are hashed in full, encoded hashes are self-describing, equal passwords get independently salted hashes, and verification accepts and rejects the correct inputs.

## T-04 — Implement the registration use case

- [x] **Verified**
- **Traceability** FR-002, FR-004–FR-010, FR-014, AC-002–AC-007, AC-009–AC-012, AC-016
- **Module** Identity service
- **Expected touchpoints** Validation, normalization, service, mapper, repository queries, DTOs and service/PostgreSQL tests
- **Dependencies** T-02, T-03
- **Action** Apply approved field rules and canonicalization, assign CITIZEN server-side, store only the encoded password, and create the account atomically. Handle uniqueness failures after rollback and prefer email when both committed conflicts are observable.
- **Verification** Verify normalized persistence, server-owned role, duplicate precedence for the same and different rows, and independent concurrent email and phone conflicts on PostgreSQL. The loser leaves no partial account.

## T-05 — Implement registration HTTP contracts

- [x] **Verified**
- **Traceability** FR-004, FR-009, FR-011, FR-012, FR-014, AC-001–AC-007, AC-011–AC-012
- **Module** Identity API and common
- **Expected touchpoints** Registration controller, request/response DTOs, shared exception handler and MVC tests
- **Dependencies** T-04
- **Action** Reuse Spring MVC and Bean Validation. Bind only the declared JSON fields, reject duplicate JSON keys and coercion, and map malformed/extra data, unsupported media types, duplicates and unexpected failures to the specified contracts.
- **Verification** Assert 201, 400, 409, 415 and 500 bodies and status behavior, error priority, generic request errors, and absence of credentials or internal error details. Exercise role and confirmation field injection and unrelated handler behavior.

## T-06 — Implement the registration limiter

- [x] **Verified**
- **Traceability** FR-012, FR-015, AC-018–AC-019
- **Module** Identity request boundary and configuration
- **Expected touchpoints** Request guard, limiter, application properties and controlled-clock tests
- **Dependencies** T-01
- **Action** Add atomic per-direct-IP rolling-window accounting in memory. Count successful and unsuccessful attempts, including throttled attempts as planned. Externalize limit/window with 5 and 15-minute defaults, expire idle state, ignore forwarded headers and calculate integer Retry-After seconds.
- **Verification** Use isolated limiter and request-guard tests to verify concurrent accounting, default and overridden limits, aging, ignored forwarding headers, distinct IPs, and the exact 429 JSON and header. T-07 separately verifies the guard runs before hashing or database access in the integrated request path.

## T-07 — Wire anonymous access and throttling into the API

- [x] **Verified**
- **Traceability** FR-001, FR-009, FR-012, FR-015, AC-011, AC-013, AC-018–AC-019
- **Module** Security and Identity
- **Expected touchpoints** POM, security configuration, limiter wiring and MVC/security tests
- **Dependencies** T-05, T-06
- **Action** Extend the build with compatible Spring Security support. Explicitly allow anonymous registration POST and scope any CSRF exemption to that credentialless JSON endpoint. Invoke the limiter at the registration boundary and preserve unrelated routes.
- **Verification** Verify credentialless registration, exact 429 on excess traffic before hash/database calls, continued 409 responses within budget, and unchanged unrelated route/security behavior. Verify excluded login and token behavior is absent.

## T-08 — Build registration UI and placeholder

- [x] **Verified**
- **Traceability** FR-001–FR-003, FR-012–FR-014, AC-008, AC-013–AC-015, AC-020
- **Module** Frontend Identity and app shell
- **Expected touchpoints** React app composition, registration and placeholder components, shared API client, Vite config, frontend interaction tests
- **Dependencies** Stable specification contract, no backend task dependency
- **Action** Extend existing React/Vite composition. Add public /register and non-functional /login, same-origin API calls and dev proxy, local confirmation, loading and duplicate-submit prevention, field and form error mapping, accessible controls, and transient success feedback.
- **Verification** Use contract fixtures to verify only four fields are sent, mismatch blocks submission, passwords are cleared on success, navigation announces success, 429 appears at form level, and keyboard, focus, field errors, announcements and narrow layout behave as specified.

## T-09 — Run browser-to-API integration checks

- [x] **Verified**
- **Traceability** FR-001, FR-010–FR-015, AC-001, AC-013–AC-015, AC-018–AC-020
- **Module** Frontend/backend integration
- **Expected touchpoints** Browser smoke tests, same-origin server/proxy and isolated PostgreSQL
- **Dependencies** T-07, T-08
- **Action** Exercise the real UI, public registration API and migrated PostgreSQL together with isolated test state.
- **Verification** Verify a real registration returns 201, persists a citizen, and navigates to the placeholder with success feedback. Confirm the same-origin setup and approved error feedback across the client boundary.

## T-10 — Document operational limits and verification setup

- [x] **Verified**
- **Traceability** FR-015, AC-017, AC-020
- **Module** Project documentation
- **Expected touchpoints** Relevant setup, API and operational documentation
- **Dependencies** T-06, T-07, T-08
- **Action** Document verified configuration keys and defaults, the 429 contract, single-instance/direct-IP assumptions, counter resets, independent replicas, shared-IP limits, residual enumeration risk and the isolated verification workflow.
- **Verification** Review documentation against actual configuration and observed behavior. Confirm it includes no secret values and adds no deployment or infrastructure dependency.

## T-11 — Verify acceptance and repository scope

- [x] **Verified**
- **Traceability** AC-001–AC-020
- **Module** Story verification
- **Expected touchpoints** Maven wrapper, backend and frontend test suites, frontend lint/build, Git diff, tracker and evidence
- **Dependencies** T-09, T-10
- **Action** Run required backend and frontend tests and applicable builds. Review each criterion, migrations, authorization, compatibility and Git diff. Record actual results and update story artifacts.
- **Verification** All applicable checks pass and each AC has evidence before marking the story complete. Record skipped or blocked checks explicitly and keep affected implementation tasks open.

## Safe parallel work

- T-08 can proceed against contract fixtures while backend work runs. Reserve real integration for T-09.
- After T-01, T-02, T-03, and T-06 can proceed independently. Coordinate edits if test setup or Maven configuration overlaps. T-07 integrates both backend request paths.
- T-09 and T-10 can proceed independently once their prerequisites are satisfied. T-11 follows both.

## Readiness constraints

Dependency resolution and the Java 17 compilation target were verified. Tests used JDK 21 and an isolated PostgreSQL 17.11 instance. The configured database initially had empty Flyway history and no canonical users table. A follow-up found the new migration recorded there and zero user rows. The verification suite used the isolated database.
