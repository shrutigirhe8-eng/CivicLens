# US-006 — Complaint Image Upload and Location tasks

## Dynamic address update

| Task | Depends on | Scope and acceptance verification |
| --- | --- | --- |
| T006-D01 · Implemented, physical-device verification open | Existing camera, map and lookup infrastructure | Extended IssueLocation and IssueMap for GPS auto-selection, map click, draggable pin at drag end, explicit manual coordinates and passive view changes. Automated checks cover AC-003, AC-004 and AC-012. |
| T006-D02 · Complete | D01 implementation | Extended ComplaintPage to debounce lookup, clear all old address fields, apply only the latest response, and block pending submission. Preserved auth and required evidence. Verified with AC-001, AC-009 and AC-013 regression tests and mocked provider responses. |
| T006-D03 · Automated checks complete, field verification open | D01–D02 implementation | Updated browser fixtures, verified builds and regression paths, and recorded missing device or provider checks in [implementation evidence](../../docs/codex-evidence/US-006/dynamic-address-implement.md). |

The [clarified specification](spec.md), [eleven approved decisions](gap-registry.md), and [plan and reuse assessment](plan.md) govern these tasks. Implementation actions are recorded below. Open tasks have outstanding verification. Backend Java paths refer to the existing `com.example.backend` package.

| ID and status | Traceability | Module and expected files or components | Depends on | Implementation action | Verification |
| --- | --- | --- | --- | --- | --- |
| T006-01 · Complete | FR-001, FR-007, FR-009, AC-007 | Repository baseline, complaint module, Flyway inventory, auth and test harnesses | None | Recheck the worktree, next migration version, US-005 API contract and reuse boundaries. Prepare isolated PostgreSQL, a temporary private volume and synthetic photo fixtures. | Record the actual baseline and test setup. Confirm prior migration history and existing JSON, owner and replay semantics. |
| T006-02 · Complete | FR-006–007, FR-009, AC-004–007, AC-011 | Next migration under `backend/src/main/resources/db/migration/`, complaint entity and repository | T006-01 | Add optional selected coordinates and ordered image metadata with complaint FK, opaque storage key, derivative metadata and original digests. Keep existing migration history, complaint ownership and unique keys. | Upgrade a V2 database with legacy records. Verify pairing, range, FK and order constraints and continued use of existing records without enrichment. |
| T006-03 · Complete | FR-001, FR-003, FR-006, FR-008, FR-010, AC-002, AC-004–005, AC-007, AC-010 | `ComplaintController`, `ComplaintInput`, `ComplaintFailure`, `ApiExceptionHandler`, citizen security configuration | T006-01 | Add scoped multipart decoding after verified citizen authorization. Enforce the 16 MiB body and 32 KiB complaint-part limits during reads, exact part names, strict JSON, image byte/count limits and canonical coordinate validation. Preserve legacy JSON and mapped errors. | Exercise exact and over-limit requests with and without declared length, unauthorized malformed/oversized requests, wrong parts and types, coordinate ties, partial pairs and out-of-range values. Verify exact error envelopes and legacy behavior. |
| T006-04 · Implemented · verification open | FR-002–003, FR-007–008, AC-002, AC-005, AC-009 | Complaint image processing and private filesystem components, environment configuration | T006-01 | Verify original JPEG/PNG content and SHA-256 digests and enforce the 24-megapixel limit. Correct orientation, preserve aspect ratio, resize to at most 2048 pixels without upscaling and re-encode without metadata. Confine derivatives to a configured persistent root using opaque keys. | Test spoofed and corrupt inputs, 3-photo, 5 MiB, 15 MiB and pixel boundaries, orientation, metadata stripping, preserved aspect ratio and absence of originals, traversal or exposed paths. |
| T006-05 · Complete | FR-007–009, AC-005–007, AC-011 | `ComplaintService`, `ComplaintRepository`, existing reference allocator, private storage boundary | T006-02, T006-03, T006-04 | Require durable derivatives before committing complaint and evidence rows together. Compare normalized fields, canonical coordinates and ordered original digests under the existing citizen-scoped UUID. Preserve reference allocation, replay receipt and conflict semantics. | Use real PostgreSQL to verify owner binding, concurrent identical retry with one complaint and file set, reordered or changed payload conflict, legacy equivalence, and rollback without partial committed data. |
| T006-06 · Implemented · verification open | FR-008–009, AC-005–006, AC-011 | Complaint storage reconciliation, transaction lifecycle and operations documentation | T006-05 | Clean known failed attempts safely. Reconcile abandoned files after 24 hours. Exclude committed, in-flight and uncertain attempts until their state is established. Document private volume and coordinated backup and restore. | Inject failed writes, rollback, disconnect, uncertain commit and reconciliation races. Verify only eligible abandoned evidence is removed after the grace period. |
| T006-07 · Implemented · verification open | FR-001–003, FR-010, AC-001–002, AC-008–009 | `ComplaintPage.tsx`, complaint styles and camera/preview components | T006-01 | Add native mobile capture, opt-in desktop camera, file selection and preview editing. Validate the approved local limits and release tracks and preview resources on capture, close, navigation and logout. Keep unsent files in form memory. | Verify permission-denial fallback, final selected image set, keyboard and touch controls, responsive states, resource cleanup and no draft evidence in browser storage. |
| T006-08 · Implemented · verification open | FR-004–006, FR-010, AC-003–004, AC-008, AC-012 | Complaint map and location controls, isolated provider configuration, frontend dependency manifest if needed | T006-01 | Verify map-library compatibility and add lazy explicit map activation. Use the approved configurable pilot provider and Nagpur default without selecting a pin. Add one-shot device location, accuracy and accessible pin selection/clearing while retaining manual fields. | With mocked tiles and permissions, verify no requests before activation, 10-second timeout, separate device and issue positions, visible attribution, compliant request identity and caching, no prefetch or offline storage, and manual submission during provider failure. Verify HTTPS and localhost behavior without automated production tile traffic. |
| T006-09 · Complete | FR-001–002, FR-009–010, AC-001, AC-006–008, AC-010–011 | `services/api.ts`, `useCitizenAuth.ts`, complaint form and submission state | T006-05, T006-07, T006-08 | Integrate centralized Fetch with browser-generated multipart boundaries. Keep plain JSON for unenriched requests. Preserve the original key and payload for manual retry and suppress duplicate or stale UI effects. Maintain the existing receipt and uncertain-outcome acknowledgement. | Verify final photos and coordinates reach the committed complaint, manual replay retains the original payload, modified retries require acknowledgement, and logout, expiry and navigation suppress stale effects without cancelling the existing backend guarantees. |
| T006-10 · Implemented · verification open | FR-001–010, AC-001–012 | Complaint HTTP and Playwright suites, existing regression suites, story documentation and tracker | T006-02 through T006-09 | Run backend build and tests with isolated PostgreSQL and storage, plus frontend lint, build and Playwright. Document limits, pilot tile policy, viewport privacy, absence of guaranteed SLA, fallback, storage recovery and actual results. | Verify every acceptance criterion and review Git diff for scope and preserved contracts. Record any skipped or blocked verification and leave affected tasks open. |

## Safe parallel work

After T006-01, migration, multipart validation, image processing and frontend capture or map work can proceed against agreed fixtures on separate files. Coordinate shared complaint form changes so the capture and map components can be built independently before their form integration. Add tests before or alongside each implementation. Merge the persistence boundaries before replay integration, and verify cleanup and the complete frontend flow before final acceptance.

## Acceptance coverage

The following tasks provide direct verification for each criterion. T006-10 consolidates the results.

| Criteria | Verification tasks |
| --- | --- |
| AC-001 | T006-07, T006-09 |
| AC-002 | T006-03, T006-04, T006-07 |
| AC-003 | T006-08 |
| AC-004 | T006-02, T006-03, T006-08 |
| AC-005 | T006-02 through T006-06 |
| AC-006 | T006-05, T006-06, T006-09 |
| AC-007 | T006-02, T006-03, T006-05, T006-09 |
| AC-008 | T006-07 through T006-09 |
| AC-009 | T006-04, T006-07 |
| AC-010 | T006-03, T006-09 |
| AC-011 | T006-02, T006-05, T006-06, T006-09 |
| AC-012 | T006-08 |

## Implementation verification

Backend and frontend build and regression results, acceptance evidence, and remaining checks are recorded in the
[implementation evidence](../../docs/codex-evidence/US-006/implement.md). T006-04 and T006-07 retain the
remaining boundary and camera checks. T006-06 retains end-to-end failure and disconnect checks. T006-08 retains
remote HTTPS device and browser cache checks. T006-10 remains open while those checks are outstanding.
## Amended implementation tasks

**Prerequisites verified** US-005 is complete, GAP-001 through GAP-014 are resolved and the [amended Plan](plan.md#amended-plan) is complete. The original T006-01 through T006-10 statuses above are historical. All amendment changes are implemented. The [amended implementation evidence](../../docs/codex-evidence/US-006/amended-implement.md) records verification that remains open.

| ID and status | Traceability | Module and expected components | Dependencies | Implementation action | Verification and completion evidence |
| --- | --- | --- | --- | --- | --- |
| T006-A01 · Complete | FR-001, FR-007–011, AC-005–008, AC-010–013 | Complaint backend and frontend, Flyway fixtures, isolated PostgreSQL, private test storage and Playwright harness | None | Reinspect current code, migration inventory, Git and reusable boundaries. Prepare V3 fixtures with unenriched and enriched receipts, mocked tile/geocoder responses, and contract tests before changing behavior. Establish the lookup and multipart boundaries from the plan. | Record baseline and preserved prior findings. Fixtures exercise the existing receipts, image order and security precedence. Amendment assertions expose the current optional-input and JSON-write behavior until implementation. |
| T006-A02 · Complete | FR-007, AC-005, AC-007, AC-011 | Database, next Flyway migration expected V4, ComplaintHttpTests | A01 | Transactionally replace the V3 image display-order check with a named 0–4 check. Preserve V1–V3, keys, coordinates, ownership, images and historical receipts. Keep nullable history and perform no backfill. | Test fresh migration and V3→V4 with legacy rows. Verify exact preserved metadata and order, accept positions 3 and 4, reject out-of-range and duplicate positions. |
| T006-A03 · Complete | FR-002–003, FR-006, FR-008–009, AC-002, AC-004–005, AC-009–010 | ComplaintController, ComplaintMultipart, ComplaintInput, ApiExceptionHandler, ComplaintHttpTests and location/processor tests | A01 | Preserve authorization before parsing. Require exactly one strict 32 KiB JSON complaint part, a valid complete numeric coordinate pair and 1–5 JPEG/PNG files. Enforce 26 MiB full streamed body, 25 MiB combined originals, 5 MiB per image, 24 MP decoded and existing 2048 px derivatives. Review server/proxy consistency. | Test missing/invalid pairs, ties and ranges, zero and six files, malformed/unknown parts, format spoofing, and exact/over-limit sizes with declared and absent Content-Length. Confirm expected 400/401/403/413/415 contracts and existing optimization. |
| T006-A04 · Complete | FR-007–009, GAP-013, AC-005–007, AC-010–011 | ComplaintController, ComplaintService, ComplaintRepository, ComplaintResponse, HTTP tests | A01 | Route strict six-field 32 KiB JSON to read-only owner/key lookup. Return original 201 for an exact unenriched match, existing 409 for a changed payload or enriched key, and exact specified 400 for a valid unmatched key. | Assert exact envelopes and auth/validation precedence. Verify cross-citizen isolation and no reference allocation, complaint inserts, image records or file writes on the JSON path. |
| T006-A05 · Implemented · verification open | FR-006–009, AC-005–007, AC-009, AC-011 | Multipart write service, repository, processor, storage, reconciliation, HTTP and commit tests | A02, A03, A04 | Keep the writer multipart-only and enforce the mandatory pair and evidence at its entry point. Reuse ordered original-byte digests, canonical coordinates, atomic writes, durable private derivatives and reconciliation locks. | Commit 1–5 images in order. Verify simultaneous matching retries produce one receipt and file set. Changed payload/order conflicts. Inject a failed write or rollback, simulate uncertain outcomes, and exercise disconnect and reconciliation with committed and in-flight evidence protected. |
| T006-A06 · Implemented · verification open | FR-011, GAP-012, AC-013 | Complaint lookup controller/DTO, Geoapify adapter, CitizenAuthenticationSecurity, backend configuration and .env.example, mocked API tests | A01 | Add bounded same-origin citizen-only lookup. Validate the pair, send only confirmed coordinates and service credential to fixed HTTPS Geoapify, enforce deployment quotas and configured timeouts, keep suggestions independent of persistence and submit. Add placeholder-only environment documentation. | Verify citizen authorization, outbound field and logging redaction, key isolation, quota bounds, timeout, partial response, missing key and unavailable service. Use mocks and safe fixture coordinates. |
| T006-A07 · Implemented · verification open | FR-001–003, FR-010, AC-001–002, AC-008–009 | ComplaintPage.tsx, EvidencePicker.tsx, complaint-page.css and Playwright | A01 | Move evidence and location into the single form in the specified order. Put actions at the end. Reuse styled camera, file and preview controls with count, remove, replace, responsive grid and asynchronous validation states. Keep unsent evidence in memory. | Verify desktop, tablet and mobile layout, keyboard/focus and labels, multiple selection and replacement, no submission after final removal, client limits and track/preview cleanup on close, capture, navigation and logout. |
| T006-A08 · Implemented · verification open | FR-004–006, FR-010, GAP-014, AC-003–004, AC-008, AC-012 | issue-location.tsx, IssueMap.tsx, ComplaintPage.tsx and Playwright | A07 | Reuse Leaflet and approved tiles. Distinguish candidate, device and confirmed positions. Allow GPS and known manual pairs during tile outages, and retain draft without confirmation. Keep manual address entry. | Verify explicit GPS, accuracy, timeout and denial, keyboard map selection, clearing/reconfirmation, both outage paths, range errors and no auto-confirmed default. Check secure-context/device behavior, attribution and tile cache/activation. |
| T006-A09 · Complete | FR-009–011, GAP-012, AC-001, AC-006, AC-008, AC-011, AC-013 | ComplaintPage.tsx, centralized Fetch, useCitizenAuth.ts, lookup UI and Playwright | A05, A06, A07, A08 | Integrate multipart only for new writes. Apply each deliberate pin/current-location lookup to all three controlled address fields, including prior edits, then keep post-response manual edits local. Preserve in-memory payload/key, uncertainty acknowledgement and stale-generation guards for both flows. | Test no lookup during drag, disclosure, stale lookup after pin change/logout, all-field refresh, partial/failing lookup with manual completion, actual 201 receipt, manual replay, duplicate-click blocking and recoverable drafts. |
| T006-A10 · Implemented · verification open | FR-001–011, AC-001–013 | Isolated Maven/PostgreSQL and frontend Playwright suites, operations guide, tracker and Codex evidence | A02–A09 | Run Maven verify, frontend lint and build, and Playwright against mocked providers and live localhost API. Review final changes and document rollout/rollback order, private storage backup, map/geocoder limits, privacy and attribution. Reconcile original open verification items. | Record commands and outcomes, all acceptance results and prior-story regressions for registration, login, profile, logout and complaint. Mark only verified tasks complete, with any blocked hardware or environment checks recorded explicitly. |

Dependencies use the suffix of the T006-A task IDs. After A01, A02, A03, A04, A06 and A07 can proceed independently where files are disjoint. Coordinate A03 and A04 edits in the shared controller and HTTP tests. A08 follows the unified form. Apply V4 before enabling the five-image writer. Replace old JSON-writing instances before the amended submission contract goes live, and retain the expanded check on rollback if order positions 3 or 4 exist.

### Amended acceptance coverage

| Criterion | Primary tasks |
| --- | --- |
| AC-001 | A05, A07, A09 |
| AC-002 | A03, A07 |
| AC-003 | A08 |
| AC-004 | A03, A08 |
| AC-005 | A02, A03, A05 |
| AC-006 | A04, A05, A09 |
| AC-007 | A02, A04, A05 |
| AC-008 | A07, A08, A09 |
| AC-009 | A03, A05, A07 |
| AC-010 | A03, A04 |
| AC-011 | A02, A04, A05, A09 |
| AC-012 | A08 |
| AC-013 | A06, A09 |

T006-A10 collects the final evidence for all thirteen criteria.

