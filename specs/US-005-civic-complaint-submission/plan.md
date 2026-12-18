# US-005 — Amended Plan: Multiple Complaints and Geographical Duplicate Detection

## Scope and prerequisites

Clarify is complete: the original nine decisions and GAP-010–GAP-028 are resolved. This plan covers the existing multiple-complaint bug fix/regression protection and the approved duplicate-detection amendment. It does not authorize Tasks or Implement.

US-001 identity, US-002 Bearer authentication and US-004 logout are complete prerequisites. Preserve US-005 image upload, confirmed coordinates, reverse geocoding, private storage, idempotency and stale-session behavior.

### Mandatory verification prerequisite

Before implementation verification, provision an isolated PostgreSQL database and set test-only environment values:

- `CIVICLENS_TEST_DB_URL=jdbc:postgresql://127.0.0.1:<port>/<database>`
- `CIVICLENS_TEST_DB_USERNAME=<test-user>`
- `CIVICLENS_TEST_DB_PASSWORD=<test-password>`
- `CIVICLENS_COMPLAINTS_STORAGE_ROOT=<isolated-private-test-directory>`
- duplicate radius property set to its default 25 metres unless a boundary test overrides it.

Run Flyway against the isolated database only. No production reset, destructive migration or real credentials are permitted. Backend integration tests are incomplete until this prerequisite is available.

## Mandatory reuse assessment

| Capability | Existing component | Action | Plan and compatibility impact |
|---|---|---|---|
| Canonical citizen ownership | `User`, `UserRepository`, verified `Citizen` principal | REUSE | Keep `users.id` as owner; do not duplicate citizen data in warnings or audits. |
| Bearer authorization | `CitizenAuthenticationSecurity`, `CitizenAuthenticationFilter` | EXTEND | Keep citizen authorization before body parsing and apply the same protocol to every creation path. |
| Complaint module boundary | `ComplaintController`, `ComplaintService`, `ComplaintRepository`, DTOs | EXTEND | Keep duplicate policy in complaint service/repository boundaries, not identity or controllers. |
| Existing idempotency | `submission_key`, `ComplaintService.replay`, normalized payload and image digests | EXTEND | Replay exact receipts before duplicate evaluation and bind warning state to the same canonical identity. |
| Image processing/storage | `ComplaintImageProcessor`, `ComplaintImageStorage`, cleanup/reconciliation | REUSE | Validate/optimize before locking; atomically persist metadata/files and clean failed attempts safely. |
| Coordinate validation | `ComplaintInput.IssueCoordinates`, six-decimal fields | EXTEND | Validate complete pairs and apply exact Haversine distance to `SUBMITTED` rows. |
| Error contracts | `ComplaintFailure`, `ApiExceptionHandler` | EXTEND | Add only top-level `GEOGRAPHICAL_DUPLICATE`; preserve unrelated error contracts. |
| Database/migrations | Existing Flyway V1–V4 and PostgreSQL transactions | EXTEND | Add the next additive migration for warning/audit records and indexes; never modify applied migrations. |
| Frontend auth/API | `useCitizenAuth`, centralized `services/api.ts` | EXTEND | Route duplicate-code handling centrally and preserve auth-generation/stale-response behavior. |
| Complaint form | `ComplaintPage`, `EvidencePicker`, `IssueLocation`, shared styles | EXTEND | Preserve form/evidence/location state while showing an accessible duplicate acknowledgement dialog. |
| Navigation/reset | `App.tsx`, completed Report Another reset | REUSE/VERIFY | Keep fresh-form/fresh-key behavior and add regression coverage. |
| Test infrastructure | Maven Wrapper, Spring HTTP tests, Playwright, isolated PostgreSQL | REUSE/EXTEND | Add migration, service, concurrency, API and browser coverage; require the isolated DB prerequisite. |

## Technical approach

### Existing multiple-complaint bug fix

- Preserve the one-to-many `citizen_id` foreign key and `(citizen_id, submission_key)` uniqueness only.
- Keep a fresh UUID for each new logical form and the original UUID for retries.
- Retain the completed Report Another reset for fields, images, coordinates, lookup/error state, pending/uncertain state and receipt state.
- Add backend and browser regressions for two successful complaints by one citizen with different locations and keys, without logout/login.

### Submission and idempotency ordering

1. Authenticate and authorize before body processing.
2. Parse and validate the request, including override consistency.
3. Resolve an existing citizen/key replay first. Exact canonical matches return the stored 201 receipt; canonical changes return the existing idempotency 409.
4. Validate images and calculate ordered SHA-256 digests before taking the category lock. Do not perform external calls or expensive image processing while locked.
5. For a normal attempt, issue the duplicate check under the category advisory lock. If a match exists, persist a durable warning and return generic 409 without complaint/evidence rows or key consumption.
6. For an acknowledged retry, require a live warning matching citizen, key, original normalized payload, coordinates and ordered original-image digests.
7. Acquire the category advisory lock, execute a new Haversine query under PostgreSQL `READ COMMITTED`, and retry bounded transient failures.
8. In one transaction, insert complaint, optional override audit and warning consumption. Register rollback file cleanup; committed evidence is never removed by disconnect.
9. Return the committed receipt. Later exact retries replay it independently of warning expiry.

### Duplicate matching and locking

- Compare only complete-coordinate complaints with status `SUBMITTED`.
- Require exact stable category-code equality.
- Use a finite configurable radius `(0, 1000]`, default 25 metres, inclusive boundary.
- Calculate Haversine distance in metres; never use decimal equality alone.
- Use deterministic PostgreSQL transaction advisory locks per stable category code. Every complaint creation path follows the same protocol and holds the lock through transaction completion. Reduced same-category write concurrency is an accepted MVP limitation.
- Different categories proceed independently. Historical rows without coordinates are excluded and never altered.

### Durable warnings and audit

Add an additive Flyway migration for a durable warning record containing citizen ID, submission key, canonical original payload digest, ordered original image digests, creation/expiry timestamps and consumed state, plus `complaint_duplicate_overrides` containing a primary key, complaint foreign key, explicit acknowledgement, normalized 20–500 character reason and creation timestamp.

Enforce one override audit record per accepted complaint, warning citizen/key ownership, indexes for lookup and expiry cleanup, and atomic warning consumption with complaint/audit persistence. Warnings expire by configurable default 15-minute lifetime and cannot authorize after expiry. Ordinary complaints create no override audit record.

### API and frontend

Extend the multipart `complaint` JSON part with `duplicateOverrideAcknowledged` and nullable/absent `distinctIssueReason`. Normal submissions use false/no reason; acknowledged retries require true plus a trimmed 20–500 code-point reason and a matching warning. Inconsistent or unsolicited fields are validation failures.

Geographic duplicates return HTTP 409 with `{success:false,code:"GEOGRAPHICAL_DUPLICATE",message:"A similar issue has already been reported near this location."}` and no private data. Existing idempotency conflicts remain unchanged.

The frontend branches on the code, never the message. It preserves fields, images and location, shows the acknowledgement dialog only after the warning, validates the reason, supports Cancel, and reuses the original key without automatic retry.

## Security, privacy and evidence integrity

- Keep matching complaint/citizen identifiers, addresses, images and coordinates out of responses and logs.
- Store only digests and normalized reason; never raw image bytes, tokens or unnecessary personal data in warning records.
- Enforce principal ownership and warning citizen/key binding.
- Preserve 401/403 precedence, strict request validation, request limits and Bearer/CORS/CSRF contracts.
- Rejected duplicates create no complaint, image metadata, committed file or override audit record; rollback cleanup remains safe.

## Acceptance criteria traceability

| Criteria | Planned verification |
|---|---|
| AC-001–AC-003 | Playwright/API tests for protected navigation, fields, categories and independent validation. |
| AC-004–AC-006 | Isolated PostgreSQL migration/schema tests, ownership, timestamps, references, two complaints per citizen and concurrent inserts. |
| AC-007–AC-009 | Idempotency/replay, Report Another reset, stale auth/session, warning expiry and receipt replay tests. |
| AC-010–AC-011 | Responsive accessibility, standard errors, request limits, builds and regressions. |
| AC-DUP-001–AC-DUP-003 | Service/API tests for complete coordinates, exact category equality, `SUBMITTED` status and inclusive Haversine radius. |
| AC-DUP-004 | Browser/API acknowledgement dialog and backend reason validation without private disclosure. |
| AC-DUP-005 | PostgreSQL concurrency tests with category locks, post-lock query, boundary points and bounded retry. |
| AC-DUP-006 | Exact generic 409 body/code and no complaint/evidence/audit row on rejection. |
| AC-DUP-007 | Form preservation, same-key acknowledged retry, changed-payload conflict and exact receipt replay. |
| AC-DUP-008 | Coordinate-null history remains unchanged/excluded; outside-radius genuine reports succeed. |
| AC-DUP-009–AC-DUP-011 | Warning binding, digest mismatch rejection, durable expiry/consumption, atomic audit and transaction visibility tests. |

## Verification sequence and dependencies

1. Provision isolated PostgreSQL/private storage and verify a clean Flyway baseline.
2. Add migration/schema tests and warning/audit representations.
3. Add normalization, digest, warning lifecycle and duplicate service tests.
4. Add category-lock and concurrent PostgreSQL integration tests, including radius boundaries and category independence.
5. Add HTTP security/contract tests for discriminator, validation, idempotency and privacy.
6. Extend centralized frontend API/auth handling and duplicate dialog tests.
7. Run full backend verification, frontend lint/build, Playwright regressions and Vite-proxy API flows against isolated data.
8. Review migrations, cleanup, logs, acceptance traceability, task status and Git diff.

Frontend fixtures and backend unit tests may proceed in parallel after contract freeze; migration/repository/service/concurrency work remains ordered. No implementation starts until the amended Tasks stage is authorized.

## Accepted limitations

- Category-level locking reduces same-category write concurrency for the MVP.
- Acknowledgement is not proof that an issue is genuinely different; it is a citizen assertion retained for future review.
- Warning state is bounded by its configured lifetime; exact successful receipt replay remains available after warning expiry.
