# US-003 — Citizen Profile Management tasks

**Stage** Implementation complete and verified.  
**Inputs** [Clarified specification](spec.md), [Plan and reuse assessment](plan.md), [resolved gap registry](gap-registry.md)

The story reuses the canonical users schema. Actual results are recorded in the [Implement evidence](../../docs/codex-evidence/US-003/implement.md).

## T-01 — Confirm isolated verification prerequisites

- [x] **Verified**
- **Traceability** FR-012, AC-014
- **Module** Build and verification
- **Expected touchpoints** Maven wrapper, frontend scripts, Playwright, isolated PostgreSQL and V1 metadata
- **Dependencies** None
- **Action** Confirm the existing toolchain, browser and isolated database. Reuse the existing schema and use test-only signing settings and a backend build copy or output separate from the configured backend.
- **Verification** Record tool versions, readiness and the existing uniqueness constraint and timestamp trigger. Report prerequisites that block verification.

## T-02 — Implement strict partial profile validation

- [x] **Verified**
- **Traceability** FR-003–FR-004, FR-007, AC-004–AC-006
- **Module** Identity inputs
- **Expected touchpoints** Existing IdentityInput and registration validators, profile request type/parser and unit tests
- **Dependencies** T-01
- **Action** Reuse frontend/backend-compatible US-001 name and mobile conventions on the backend. Track supplied fields, accept either or both, and reject empty, malformed, non-object, duplicate, unknown, read-only, null and wrong-type values. Preserve existing registration parsing and messages.
- **Verification** Verify accepted single-field and combined input, normalization and boundaries, exact field/request errors, omitted vs. null, and strict no-credential parsing. Re-run registration input tests.

## T-03 — Implement canonical profile persistence and concurrent updates

- [x] **Verified**
- **Traceability** FR-003, FR-005–FR-006, FR-012, AC-004, AC-007–AC-009
- **Module** Identity service and repository
- **Expected touchpoints** Canonical User, UserRepository, profile service, V1 constraints and PostgreSQL tests
- **Dependencies** T-01, T-02
- **Action** Load and lock the principal's canonical row in the write transaction and recheck current citizen role. Apply only supplied normalized values. Skip no-op writes and reuse the timestamp trigger. Flush valid changes atomically and translate the named phone constraint violation after rollback. Keep the existing migration untouched.
- **Verification** On isolated PostgreSQL verify actual and no-op timestamps, own number and foreign number behavior, cross-account claims with full rollback and latest-commit behavior for same-account edits. Verify non-overlapping edits preserve omitted fields.

## T-04 — Expose profile endpoints through existing Bearer security

- [x] **Verified**
- **Traceability** FR-001–FR-007, FR-009, AC-001–AC-009, AC-011–AC-012
- **Module** Identity API, security and common errors
- **Expected touchpoints** Profile controller, DTO/mapper, CitizenAuthenticationSecurity and filter, ApiExceptionHandler, HTTP tests
- **Dependencies** T-02, T-03
- **Action** Expose GET and PATCH /api/v1/citizens/me/profile through scoped stateless Bearer authorization and current-role enforcement, including safe HEAD behavior. Derive the account solely from the verified principal. Map success, validation, authentication, conflict, media-type and generic failures, and set no-store everywhere.
- **Verification** Assert exact six-field profile response and UTC timestamp; exact 200/400/401/403/409/415/500 contracts; no-store, no raw credentials or internal details; protected direct access and no account-selector leakage. Verify original auth and registration API behavior remains compatible.

## T-05 — Extend the shared client for protected profile requests

- [x] **Verified**
- **Traceability** FR-004, FR-006–FR-009, AC-004–AC-006, AC-010–AC-012
- **Module** Frontend shared API and Identity
- **Expected touchpoints** src/services/api.ts, profile request/response types, validation utility and contract fixtures
- **Dependencies** Approved API contract. No backend implementation dependency.
- **Action** Reuse the same-origin Bearer request boundary for GET and PATCH and preserve public credential-omitting behavior. Reject credential-bearing redirects, send only edited, normalized fields, and handle mapped field, mobile-conflict and transient errors.
- **Verification** Use fixtures to verify Bearer headers, omission of unchanged fields, parsing of the exact payload, safe error mapping and untouched registration/logout-free auth behavior.

## T-06 — Build the profile view and protected entry points

- [x] **Verified**
- **Traceability** FR-001–FR-004, FR-008–FR-011, AC-001–AC-006, AC-010–AC-011, AC-013
- **Module** Frontend Identity and layout
- **Expected touchpoints** Profile page, shared SiteHeader and form styles, dashboard Profile entry, initials UI and browser fixtures
- **Dependencies** Approved UI and API contracts. No backend implementation dependency.
- **Action** Reuse established layouts and form semantics. Add the editable name and mobile fields, read-only details, locally formatted month date, separate +91 and synchronized initials in the summary and right-side avatar. Provide dashboard and avatar links and accessible loading, focus, draft, pending, cancel and feedback states.
- **Verification** Verify responsive layout, single-part and multi-part initials, accessible link and field names, read-only behavior, no write on Cancel, disabled duplicate submission, preserved drafts and visible retry and feedback against fixtures.

## T-07 — Integrate protected routing and shared citizen updates

- [x] **Verified**
- **Traceability** FR-001, FR-006–FR-009, FR-011, AC-001, AC-003, AC-009–AC-012
- **Module** Frontend auth state and shell
- **Expected touchpoints** useCitizenAuth.ts, App.tsx, profile view/client integration and controlled browser fixtures
- **Dependencies** T-05, T-06
- **Action** Gate /profile using the existing auth flow. Integrate load, save and retry. Merge only current same-account successes, guard captured auth generation and prevent older /me success from replacing newer saved data. Preserve newer 401/403 decisions, token retention policy and protected-content withholding.
- **Verification** Test redirect on expiry/definitive 401, 403 retaining token with hidden data, retry after network/5xx, late profile responses, stale /me and shared initials/welcome updates with no extra login. Assert public route behavior is preserved.

## T-08 — Run real API integration and regression verification

- [x] **Verified**
- **Traceability** FR-005–FR-009, FR-012, AC-001–AC-014
- **Module** Backend/frontend verification
- **Expected touchpoints** Maven HTTP and persistence suites, isolated PostgreSQL, Playwright fixtures and existing checks
- **Dependencies** T-04, T-07
- **Action** Run real Bearer GET/PATCH coverage on isolated PostgreSQL and browser fixture coverage. Check same-account and cross-account races, timestamp behavior and response/log redaction. Re-run landing, registration, login and dashboard regression checks.
- **Verification** Capture real test results, with representative desktop, tablet and mobile layout and keyboard coverage. Live browser-to-API profile verification may supplement the required suites. Record any unverified requirement.

## T-09 — Document contract and verification workflow

- [x] **Verified**
- **Traceability** FR-003, FR-005–FR-012, AC-004, AC-007–AC-014
- **Module** Documentation
- **Expected touchpoints** Profile API and workflow guide, references to current guides and test setup
- **Dependencies** T-04, T-07
- **Action** Document the approved API, own-account boundary, partial and no-op behavior, concurrent conflicts, auth and retry behavior and isolated verification. Use configuration names and synthetic examples.
- **Verification** Review the guide against actual code and contracts. Confirm no secrets, sensitive fixtures or operational claims without evidence.

## T-10 — Run final checks and close acceptance evidence

- [x] **Verified**
- **Traceability** AC-001–AC-014
- **Module** Story verification
- **Expected touchpoints** Backend/frontend builds, test results, Git diff, story tracker and Implement evidence
- **Dependencies** T-08, T-09
- **Action** Run applicable automated checks, Maven and frontend builds and lint. Review all criteria, route compatibility, security and Git scope. Update task/story status with observed results.
- **Verification** All 14 criteria must have evidence before completion. Explicitly record any blocked checks and keep related work open. Verify no schema migration or unrelated changes.

## Safe parallel work

- T-05 and T-06 can proceed against approved fixtures independently of T-02–T-04. Coordinate shared Identity files if ownership overlaps.
- T-07 requires the frontend client and view, and can use fixtures while T-04 finishes. T-08 joins the secured API, database tests and integrated frontend verification.
- T-08 and T-09 can proceed in parallel after both dependencies are satisfied. T-10 follows both.

Implementation verification used the existing Maven wrapper and Java 17 compiler target on JDK 21, Node 24, disposable PostgreSQL 17 and headless Edge.
