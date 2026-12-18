# US-005 — Amended Tasks: Multiple Complaints and Geographical Duplicate Detection

The amended Plan is complete and GAP-010–GAP-028 are resolved. These tasks preserve the completed multiple-complaint bug fix and define the pending duplicate-detection implementation. No task is authorized until the owner requests Implement.

## Status legend

- **Complete** — previously implemented and verified before this amendment.
- **Pending** — duplicate-detection amendment work; not implemented.

## Ordered implementation tasks

| ID / status | Traceability | Module/files | Depends on | Implementation action | Verification criteria |
|---|---|---|---|---|---|
| T005-B01 · Complete | FR-006, FR-009, AC-004, AC-007, AC-008 | `ComplaintPage.tsx`, complaint browser tests, complaint HTTP tests | Existing US-005 | Preserve one-to-many `citizen_id`; centralize Report Another reset; generate a fresh key for a new logical form and retain the retry key. | Two complaints by one citizen succeed without re-login; distinct keys/references; fields, images, coordinates, errors, timers, uncertain state and receipt reset. |
| T005-B02 · Complete | AC-004, AC-007 | Complaint repository/service and `ComplaintHttpTests` | T005-B01 | Preserve `(citizen_id, submission_key)` as the only citizen-scoped idempotency uniqueness and add multiple-key regression coverage. | Schema inspection shows no per-citizen unique constraint; two committed rows exist for one citizen with different keys. |
| T005-D01 · Pending | Plan prerequisite, AC-006, AC-DUP-005, AC-DUP-011 | Test environment, Maven Wrapper, PostgreSQL, private storage | None | Provision isolated PostgreSQL and private storage; set test-only DB, storage and radius properties; verify clean Flyway baseline and safe teardown. | Backend integration suite connects to isolated DB; no production DB or real credentials used; prerequisite recorded in evidence. |
| T005-D02 · Pending | AC-006, AC-DUP-009–011 | Flyway migration, complaint repositories/entities | T005-D01 | Add the next additive migration for durable duplicate warnings and `complaint_duplicate_overrides`; add FKs, one-override-per-complaint constraint, expiry/consumed indexes and timestamps. | Migration applies over V1–V4 without edits; rollback behavior is not destructive; constraints reject orphaned/duplicate audit rows. |
| T005-D03 · Pending | GAP-023, AC-DUP-001, AC-DUP-011 | Backend configuration/properties and startup validation | T005-D01 | Add externalized radius (default 25m, finite `(0,1000]`) and warning lifetime (default 15m); fail startup for invalid values. | Tests cover missing/default, zero, negative, NaN, infinity, nonnumeric and >1000 radius values plus invalid warning lifetime. |
| T005-D04 · Pending | AC-003, AC-DUP-001–003 | Complaint DTO normalization, digest utility, repository queries | T005-D02 | Canonicalize complaint fields, coordinates and ordered original-image SHA-256 digests; define query for `SUBMITTED` rows with complete coordinates and exact category. | Equivalent normalized payloads compare equal; image add/remove/replace/reorder changes identity; coordinate-null history is excluded. |
| T005-D05 · Pending | GAP-028, AC-DUP-005, AC-DUP-011 | Complaint locking utility/service | T005-D03 | Derive deterministic advisory lock keys from stable category codes. Acquire the category lock before duplicate query, hold through transaction completion, and never hold it during external calls/image processing. | Same-category concurrent requests serialize; different categories proceed independently; lock key is stable across instances and documented. |
| T005-D06 · Pending | GAP-011, GAP-012, GAP-013, AC-DUP-001–003 | Duplicate detection service/repository | T005-D04, T005-D05 | Calculate exact Haversine distance in metres; apply inclusive configured radius, exact category equality and current unresolved `SUBMITTED` policy. | Boundary `<= radius` matches; just-outside does not; different categories and resolved/future statuses do not match. |
| T005-D07 · Pending | GAP-024, GAP-025, AC-DUP-009, AC-DUP-011 | Warning repository/service and migration tables | T005-D02, T005-D04 | Persist warning citizen/key, canonical original payload digest, ordered image digests, creation/expiry and consumed state. Make expiry checks and one-success consumption atomic. | Warnings survive restart; expired warnings cannot authorize; failed/rolled-back submissions do not consume; successful use consumes once. |
| T005-D08 · Pending | GAP-018, GAP-020, GAP-026, AC-DUP-004, AC-DUP-007, AC-DUP-009 | Multipart DTO/parser, canonical payload mapper | T005-D04, T005-D07 | Validate `duplicateOverrideAcknowledged` and `distinctIssueReason`; reject inconsistent/unsolicited overrides; bind acknowledged retries to citizen, same key, original normalized payload, coordinates and ordered original-image digests. | Direct API bypass is rejected; changed content/coordinates/category/evidence invalidates warning; reason is trimmed and 20–500 code points. |
| T005-D09 · Pending | GAP-027, AC-DUP-005, AC-DUP-007, AC-DUP-011 | Transactional complaint service/repository | T005-D05–T005-D08 | Use `READ COMMITTED`; acquire lock, run a new post-lock duplicate query, bounded-retry retryable failures, and atomically persist complaint, optional audit and warning consumption. Check exact replay before duplicate logic. | Concurrent same-category requests cannot bypass detection; exact retries return original receipt; mismatches return idempotency 409; rollback leaves no rows/files/consumed warning. |
| T005-D10 · Pending | GAP-016, AC-DUP-006, AC-DUP-007 | `ApiExceptionHandler`, complaint controller/response DTOs | T005-D06–T005-D09 | Return generic HTTP 409 with `code: GEOGRAPHICAL_DUPLICATE`; preserve existing idempotency 409 and all unrelated contracts. Redact private details. | Exact response body/code verified; no matching complaint ID/reference/citizen/address/image/coordinate disclosure. |
| T005-D11 · Pending | AC-006, AC-DUP-006–011 | Complaint image storage/transaction cleanup | T005-D09 | Ensure duplicate rejection occurs before committed evidence; preserve existing optimized private storage, rollback cleanup and reconciliation behavior. | Rejected duplicates create no complaint/image/audit row and no orphaned file; uncertain outcomes remain reconciliation-safe. |
| T005-D12 · Pending | AC-DUP-006, AC-DUP-007 | `useCitizenAuth.ts`, `services/api.ts` | T005-D10 | Parse centralized error code and distinguish geographical duplicate from idempotency conflict without message matching. Preserve auth generation/stale response rules. | 409 code routes only duplicate flow; existing 409 remains unchanged; logout/navigation cannot apply stale results. |
| T005-D13 · Pending | GAP-010, GAP-014, AC-DUP-004, AC-DUP-007 | `ComplaintPage.tsx`, dialog/styles and existing form components | T005-D12 | Preserve form/images/location on duplicate warning; show accessible acknowledgement dialog only after code; validate reason, support Cancel and acknowledged retry with original key. | Keyboard/focus/reduced-motion checks; Cancel creates nothing; reason errors block submit; acknowledged retry preserves payload and evidence. |
| T005-D14 · Pending | FR-009–FR-011, AC-007–AC-010, AC-DUP-007 | Frontend reset/navigation and auth regression suite | T005-B01, T005-D13 | Recheck Report Another fresh form/key, pending/uncertain flows, logout/re-login, stale responses, direct deep links and ordinary complaint submission. | Existing multiple-complaint regression remains green; no logout required; no browser storage of warnings/reasons/keys. |
| T005-D15 · Pending | AC-001–AC-011, AC-DUP-001–AC-DUP-011 | Backend unit/API/PostgreSQL integration tests | T005-D01–T005-D11 | Add schema, validation, Haversine, warning lifecycle, digest, API contract, rollback, category concurrency and history tests. | Test all success/failure boundaries with actual isolated PostgreSQL, including concurrent requests and category independence. |
| T005-D16 · Pending | AC-001–AC-011, AC-DUP-001–AC-DUP-011 | Playwright, Vite proxy and regression suites | T005-D12–T005-D14 | Add browser tests for duplicate warning, acknowledgement, reason validation, state preservation, fresh Report Another and exact replay; run prior story regressions. | Desktop/mobile keyboard flows pass; frontend lint/build and Playwright checks pass against isolated backend. |
| T005-D17 · Pending | All criteria, constitution evidence | Story artifacts, tracker, evidence | T005-D15–T005-D16 | Review contracts, security/privacy, migration, cleanup, logs, task traceability and Git diff; update evidence and mark only verified tasks complete. | Every AC is evidenced; no unresolved blocker or unrun mandatory check remains before Implement completion. |

## Acceptance-criteria coverage index

## Implement-stage status (2026-12-15)

The amended implementation was executed through the available code and frontend verification. T005-B01 and T005-B02 remain complete. T005-D02 through T005-D14 are implemented in the working tree, with static review and frontend lint/build completed. T005-D01, T005-D15 and T005-D16 remain blocked because no isolated PostgreSQL service/Docker/psql is available and the Maven test compiler could not acquire its dependency archive lock. T005-D17 is recorded with these blockers in the implementation evidence; no database-dependent acceptance criterion is marked passed.

- **AC-001–AC-003:** T005-B01, T005-D04, T005-D13–D16.
- **AC-004–AC-006:** T005-B02, T005-D01–D03, T005-D09, T005-D15.
- **AC-007–AC-009:** T005-B01, T005-D07–D09, T005-D12–D16.
- **AC-010–AC-011:** T005-D10, T005-D13–D17.
- **AC-DUP-001–AC-DUP-003:** T005-D03–D06, T005-D15.
- **AC-DUP-004:** T005-D08, T005-D13, T005-D16.
- **AC-DUP-005:** T005-D05, T005-D06, T005-D09, T005-D15.
- **AC-DUP-006:** T005-D10, T005-D11, T005-D15–D16.
- **AC-DUP-007:** T005-D07–D09, T005-D12–D14, T005-D16.
- **AC-DUP-008:** T005-D04, T005-D06, T005-D15.
- **AC-DUP-009–AC-DUP-011:** T005-D07–D11, T005-D15–D17.

## Execution order and safe parallelism

T005-D01 is mandatory first. T005-D02–D04 establish schema/canonical identity. T005-D05–D11 are ordered backend correctness work. T005-D12–D14 follow the finalized API. T005-D15–D17 are final verification/documentation gates.

After T005-D04, frontend fixture work in T005-D12–D13 may proceed in parallel with backend service work, but integration and acceptance tasks must wait for T005-D09–D11. The category-level lock in GAP-028 supersedes the earlier spatial-cell design; no spatial-cell tasks may be introduced without a new clarification decision.
