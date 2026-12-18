# US-005 — Clarification decisions

The owner resolved all nine decisions on 2026-11-27. See the [clarified specification](spec.md) for the consolidated contract and accepted limitations.

## GAP-001 — Reference format

**Traceability** FR-005, AC-006.

**Decision needed** The public reference has no format or allocation policy.

- **A.** Use `CL-` plus 12 uppercase unambiguous random characters, with no date or reset. Enforce uniqueness and retry collisions up to three additional attempts. Return the generic 500 and persist nothing if exhausted.
- **B.** Use `CL-` plus a globally increasing PostgreSQL sequence, padded to at least eight digits. Allow gaps, no resets and no cycling. Exhaustion returns the generic 500 without creating a complaint.

**Recommendation and impact** A avoids exposing complaint volumes and gives citizens a readable reference. B simplifies allocation but reveals ordering.

**Dependencies** GAP-005 determines the separate internal ID.

**Owner selection** A. **Resolution status** Resolved.

**Approved decision** Use a cryptographically secure generator for the approved `CL-` format. Enforce database uniqueness and allow three additional attempts on collisions.

## GAP-002 — Retry after uncertain outcome

**Traceability** FR-008, FR-009, AC-007.

**Decision needed** A timeout can occur after the complaint commits. Frontend click suppression cannot resolve that outcome.

- **A.** Require an `Idempotency-Key` UUID per logical submission. Scope it to the citizen, retain it for the lifetime of the complaint, and atomically bind it to the normalized payload and committed result. Concurrent matching requests return the same 201 data after the first commit. Reuse with different data returns generic 409. Validation and rolled-back attempts do not consume the key. Missing or invalid key returns standard 400.
- **B.** Keep the proposed JSON-only contract without a replay guarantee. After an uncertain result, warn that submitting again can create another complaint and require an explicit retry action. Never auto-retry.

**Recommendation and impact** A prevents duplicate rows for a repeated logical request, at the cost of a header, retained metadata and a 409 case. B is simpler but leaves uncertain retries at risk of duplication.

**Dependencies** GAP-004 defines normalized equality. GAP-005 covers persistence. GAP-008 and GAP-009 govern draft lifetime and recovery. A protects only retries retaining the original key.

**Owner selection** A. **Resolution status** Resolved.

**Approved decision** Require a citizen-scoped UUID `Idempotency-Key`. Persist complaint and replay metadata atomically. After an uncertain result, keep the original key and normalized payload for manual retries. Require explicit acknowledgement that the original may already exist before starting a modified logical submission.

## GAP-003 — Category codes

**Traceability** FR-003, FR-004, AC-002, AC-003.

**Decision needed** The labels are fixed, but the API and database codes and handling for Other Issues are undefined.

- **A.** Map labels in their listed order to `STREET_LIGHTS`, `ROADS_AND_POTHOLES`, `GARBAGE_AND_CLEANLINESS`, `WATER_SUPPLY`, `DRAINAGE`, `PARKS_AND_GREEN_SPACES`, `ENCROACHMENT` and `OTHER_ISSUES`. Accept exact codes only and apply the same description rule to every category.
- **B.** Use the same exact codes but require at least 40 characters in the existing description field for Other Issues.

**Recommendation and impact** A keeps validation uniform and avoids asking citizens for a longer description solely because they chose Other Issues. B may yield more context but creates a category-specific barrier.

**Dependencies** GAP-004 defines how description length is measured.

**Owner selection** A. **Resolution status** Resolved.

**Approved decision** Use the eight exact codes and uniform description rules. Keep one authoritative backend category definition and one shared frontend catalog for landing and the complaint form. Test consistency.

## GAP-004 — Input normalization and PIN

**Traceability** FR-002 through FR-004, AC-003.

**Decision needed** Whitespace and Unicode can produce different lengths in the browser and backend, and the PIN wire type is open.

- **A.** Require JSON strings. Normalize CRLF to LF, trim leading and trailing Unicode White_Space, count Unicode code points and preserve internal whitespace. Allow LF in description and address only. Reject other control characters. Apply the proposed limits after normalization and validate trimmed PIN with ASCII `[1-9][0-9]{5}`. Validate format only, without a lookup.
- **B.** Use the same fields, line handling and format-only PIN check, but reject surrounding whitespace instead of trimming it and count UTF-16 code units in both clients.

**Recommendation and impact** A handles ordinary pasted or multilingual input consistently and avoids counting an emoji as two units. B makes the wire input more literal but creates more correctable errors.

**Dependencies** GAP-002 uses these normalized values for replay comparison. GAP-006 covers invalid types and payload limits.

**Owner selection** A. **Resolution status** Resolved.

**Approved decision** Use Option A Unicode-aware normalization, Unicode code-point lengths, line rules and format-only ASCII PIN validation.

## GAP-005 — Database ID and lifecycle

**Traceability** FR-006 through FR-008, AC-004 through AC-006.

**Decision needed** The identifier type, timestamp source and deletion behavior affect schema and response compatibility.

- **A.** Use PostgreSQL bigint identity with a numeric JSON ID within JavaScript's safe integer range. Use database time for both initial timezone-aware timestamps, initially equal, and UTC response serialization. Restrict deletion of referenced users. Require all submission fields and server fields and constrain category, initial supported status and PIN format in the database.
- **B.** Use a server-generated UUID serialized as a string and set both initial timestamps from the same application UTC clock reading. Keep the same foreign-key restriction and field constraints.

**Recommendation and impact** A aligns with canonical identity conventions and uses one database time source. B avoids large numeric wire issues without a safe-integer cap but changes the ID type and relies on application clocks.

**Dependencies** GAP-001 reference stays separate. GAP-002 A adds scoped replay metadata. Future complaint updates and user deletion policy remain outside this story.

**Owner selection** A. **Resolution status** Resolved.

**Approved decision** Use PostgreSQL bigint identity with the JavaScript safe-integer constraint, database-generated timestamps, restricted user deletion and the Option A database constraints.

## GAP-006 — Request security and abuse limits

**Traceability** FR-006, FR-008, FR-010, FR-013, AC-005, AC-009, AC-011.

**Decision needed** The existing Bearer chain does not match the proposed route, and strict request handling and limits need a contract.

- **A.** Require the verified current CITIZEN role for POST before parsing. Preserve Bearer-only stateless security and existing CORS/CSRF behavior. Return 401/403 before body errors, 415 for unsupported media type and 400 for malformed JSON, duplicate keys, unsupported fields, server-owned fields or mismatched types. Use existing request-size controls and no complaint-specific quota.
- **B.** Use the same strict authorization and JSON handling, plus 10 attempts per verified citizen in a 15-minute rolling window in one backend instance, counting every authorized POST including replays. Return 429 with `Retry-After` seconds and generic feedback.

**Recommendation and impact** A minimizes new contract surface and keeps field limits and ownership checks in effect. B adds early abuse control but limits legitimate bursts and is instance-local.

**Dependencies** GAP-002 A allows the approved replay header. GAP-009 handles any added 429. Explicit byte ceilings or different limits can be supplied as a custom choice.

**Owner selection** Modified A. **Resolution status** Resolved.

**Approved decision** Apply Option A strict authorization and JSON rules. Limit the complaint submission body to 32 KiB even without Content-Length. Return HTTP 413 with the standard error envelope and message `Request body too large`. Authorization precedes body validation. Preserve existing endpoints and add no complaint-specific rate limit.

## GAP-007 — Entry points and post-login route

**Traceability** FR-001, FR-010, FR-012, AC-001, AC-009.

**Decision needed** The dashboard has a placeholder, the public landing has generic account CTAs and existing login goes to the dashboard.

- **A.** Activate the dashboard reporting entry and change the primary hero and closing-banner CTA to Report Issue only after verified citizen auth. Reuse the existing auth hook and verification endpoint for landing restoration. Show current public CTAs during checking or recoverable failure and for signed-out visitors. Send guarded deep links to login with a fixed internal return to `/complaints/new` after successful sign-in.
- **B.** Use the same dashboard and verification rules, activate only the hero CTA, and preserve the dashboard redirect after every login.

**Recommendation and impact** A gets a citizen back to the intended form and provides both landing entry points. B changes fewer surfaces but adds an extra dashboard step.

**Dependencies** GAP-008 defines form navigation once reached. Neither option accepts arbitrary return URLs.

**Owner selection** A. **Resolution status** Resolved.

**Approved decision** Activate dashboard reporting and both authenticated landing CTAs. Support only the fixed internal post-login return to `/complaints/new` for the complaint deep link.

## GAP-008 — Draft and confirmation behavior

**Traceability** FR-009 through FR-012, AC-007 through AC-010.

**Decision needed** Cancel, refresh and Back need defined behavior for unsaved fields and the success reference.

- **A.** Keep an in-memory draft tied to the current form session. Confirm discard on Cancel when dirty and return to dashboard. Disable Cancel while pending but allow browser navigation and logout. Show confirmation in place without a new history entry, focus its heading and announce the reference. Report Another resets to a blank form. Reload or re-entry starts fresh without old draft or confirmation.
- **B.** Use the same pending and confirmation behavior, but Cancel immediately discards the draft and returns to the dashboard.

**Recommendation and impact** A helps avoid accidental loss of typed information. B removes a click but makes cancellation irreversible. Neither stores complaint text in browser storage.

**Dependencies** GAP-002 A preserves its key with the pending in-memory draft only. GAP-009 defines effects of leaving with an already dispatched request.

**Owner selection** A. **Resolution status** Resolved.

**Approved decision** Use the in-memory draft, dirty-cancel confirmation, pending-state rules and in-place success. Keep drafts and idempotency keys out of browser storage.

## GAP-009 — Failure feedback and stale requests

**Traceability** FR-008 through FR-010, AC-007, AC-009, AC-011.

**Decision needed** Field errors, definite failures, unknown outcomes and session loss need distinct recovery behavior.

- **A.** Show mapped field errors and focus the first invalid field for 400. Display other recoverable errors in an accessible form summary and preserve inputs in the current session. Never auto-retry. Label uncertain outcomes and offer the action selected in GAP-002. Follow existing 401/403 and logout transitions, make a departed form inert, and let dispatched writes settle while ignoring late results.
- **B.** Use the same error, draft and session behavior but also abort the frontend request when leaving the form or losing auth. The server may still commit any request it received.

**Recommendation and impact** A avoids implying that leaving cancels a server write. B saves client resources but still requires identical uncertain-outcome handling.

**Dependencies** GAP-002 defines retry and conflict behavior, GAP-006 defines errors and any 429, and GAP-008 defines draft lifetime.

**Owner selection** A. **Resolution status** Resolved.

**Approved decision** Use the approved error handling and manual retries only. Dispatched writes may finish after navigation or logout. Ignore results from departed forms or invalidated auth generations.

## Incremental amendment — geographical duplicate complaint detection

The existing one-citizen/multiple-complaint behavior is a bug-fix investigation, not a new approval gate. Repository and migration inspection found no per-citizen uniqueness constraint. The amendment below is new behavior and remains unresolved pending owner decisions.

### GAP-010 — Duplicate action and false-positive handling

**Traceability** New duplicate-detection requirement, AC-DUP-001 through AC-DUP-004.

**Decision needed** The proposed rules identify a potential duplicate but do not define whether to reject automatically or let a citizen explain a distinct issue.

- **A. Automatic rejection.** Return HTTP 409 for every same-category unresolved complaint inside the radius. Simple and race-resistant, but may reject legitimate separate issues.
- **B. Potential-duplicate confirmation.** Return a non-creating 409 with a generic message and require an explicit “report a separate issue” acknowledgement before a new idempotency-key submission. Preserves legitimate reporting but requires a second request contract and still needs a concurrency rule.
- **C. Warning only.** Accept the complaint and expose a generic warning. Preserves reporting but does not meet the proposed prevention objective.

**Recommendation** B, because it distinguishes likely duplicates from confirmed duplicates without exposing another citizen’s details.

**Impact** A is simplest but highest false-positive risk; B adds UI and API state; C weakens duplicate prevention.

**Owner selection** B. **Resolution status** Resolved. See the recorded owner decision below.

## Recorded owner decisions for GAP-010–GAP-017

- **GAP-010:** B — Return a generic 409 duplicate warning and require explicit acknowledgement plus a meaningful distinct-issue reason for a genuine separate issue.
- **GAP-011:** C — Use a configurable inclusive Haversine radius with a default of 25 metres.
- **GAP-012:** A — Compare stable category codes by exact equality; different categories do not match.
- **GAP-013:** A — Treat current `SUBMITTED` complaints as unresolved and centralize the policy for future lifecycle extensions.
- **GAP-014:** A — Require accessible explicit acknowledgement and a trimmed 20–500 character distinct-issue reason, validated and persisted for review.
- **GAP-015:** A — Use transaction-level PostgreSQL advisory locking and recheck Haversine matches inside the protected transaction, including boundary cases.
- **GAP-016:** A — Use the generic 409 message and add a machine-readable duplicate discriminator without private complaint details.
- **GAP-017:** A — Exclude historical complaints without complete coordinates and preserve them unchanged.

The owner decisions resolve the original eight amendment gaps. The following contract and persistence details are newly material and remain unresolved.

### GAP-018 — Acknowledgement fields and multipart transport

**Traceability** GAP-014, AC-DUP-004, AC-DUP-007.

**Decision needed** Define the exact request field names and where the acknowledgement and reason travel in the existing multipart contract.

- **A.** Add `duplicateOverrideAcknowledged` (boolean) and `distinctIssueReason` (string) to the `complaint` JSON part. Omit both for an ordinary attempt; reject a reason without acknowledgement and acknowledgement without a valid reason.
- **B.** Add an `override` JSON part separate from `complaint`.
- **C.** Use `X-Duplicate-Override` and a separate reason header.

**Recommendation** A, because it keeps all logical complaint fields and override intent in the already idempotent JSON payload and avoids header/proxy normalization problems.

**Impact** A changes the multipart JSON schema additively; B adds multipart parsing complexity; C risks header loss and makes canonical payload comparison less clear.

**Owner selection** Pending. **Resolution status** Unresolved.

### GAP-019 — Machine-readable duplicate discriminator

**Traceability** GAP-016, AC-DUP-006 and frontend error routing.

**Decision needed** Define the exact discriminator field and value while preserving existing envelopes.

- **A.** Add top-level `code: "GEOGRAPHICAL_DUPLICATE"` alongside `success` and `message`.
- **B.** Add `errors: { code: "GEOGRAPHICAL_DUPLICATE" }`.
- **C.** Use a new nested `data` object containing the code.

**Recommendation** A, because it is easy for the centralized client to route, contains no private data and preserves the generic message envelope.

**Impact** A is an additive response field; B overloads validation errors; C risks clients treating conflict metadata as complaint data.

**Owner selection** Pending. **Resolution status** Unresolved.

### GAP-020 — Idempotency key after duplicate rejection

**Traceability** GAP-014, GAP-015, AC-DUP-007 and existing replay rules.

**Decision needed** Define how the citizen’s acknowledgement relates to the key that received the non-creating duplicate 409.

- **A.** Reuse the same key for the acknowledged retry. The canonical payload includes the acknowledgement and reason; the initial duplicate rejection consumes no key or row, and exact acknowledged retries replay normally.
- **B.** Require a new key after the warning and bind it to a server-issued short-lived challenge.
- **C.** Permit either key, with the server deduplicating by a separate warning token.

**Recommendation** A, because it preserves the existing logical-submission retry model and avoids a new challenge store.

**Impact** A requires canonical payload comparison to distinguish an ordinary attempt from its acknowledged retry; B/C add state and expiry semantics.

**Dependencies** GAP-018 defines the canonical fields; GAP-019 defines client handling.

**Owner selection** Pending. **Resolution status** Unresolved.

### GAP-021 — Persistence model for acknowledgement reason

**Traceability** GAP-014, AC-DUP-004 and administrator-review retention.

**Decision needed** Choose where the acknowledgement and reason are durably stored without exposing them in the public receipt.

- **A.** Add nullable `duplicate_override_acknowledged` and `distinct_issue_reason` columns to `complaints` through an additive Flyway migration.
- **B.** Add a complaint-owned `complaint_duplicate_overrides` audit table with complaint ID, citizen ID, reason, timestamps and the submission key.
- **C.** Store the fields in an opaque JSON column on `complaints`.

**Recommendation** B, because it preserves an explicit review/audit boundary and supports future multiple review events without changing the complaint receipt model.

**Impact** B adds a table and retention/index decisions; A is simpler but loses event history; C weakens schema validation and queryability.

**Owner selection** Pending. **Resolution status** Unresolved.

### GAP-022 — Advisory-lock key strategy at spatial boundaries

**Traceability** GAP-015, AC-DUP-005 and concurrent submissions near partition edges.

**Decision needed** Define how locks cover neighboring spatial partitions so concurrent points near a boundary cannot bypass the Haversine recheck.

- **A.** Take one global transaction advisory lock per category for every duplicate check. Correct but serializes all same-category submissions.
- **B.** Lock only the selected point’s deterministic grid cell. Scales better but can miss a concurrent complaint in an adjacent cell.
- **C.** Lock the category plus the selected cell and all neighboring cells in deterministic sorted order, then recheck the full Haversine query.

**Recommendation** C, because it preserves correctness at boundaries while limiting contention to nearby category cells.

**Impact** C requires a documented grid size, lock-key derivation and bounded retry/timeout behavior.

**Owner selection** Pending. **Resolution status** Unresolved.

### GAP-023 — Configurable radius validation and deployment behavior

**Traceability** GAP-011 and configuration safety.

**Decision needed** Define accepted configuration values and behavior for missing or invalid deployment settings.

- **A.** Require a positive finite radius no greater than 1,000 metres; fail startup if invalid or missing, with 25 metres as the default property value.
- **B.** Clamp invalid values into a safe range and continue startup.
- **C.** Ignore invalid configuration and always use 25 metres.

**Recommendation** A, because silent clamping or ignoring can create unexpected duplicate decisions.

**Impact** A makes deployment configuration explicit and testable; B/C can conceal operational mistakes.

**Owner selection** Pending. **Resolution status** Unresolved.

### GAP-011 — Duplicate radius and coordinate comparison

**Traceability** Proposed radius rule, AC-DUP-001 and AC-DUP-005.

**Decision needed** Confirm the radius, coordinate precision and boundary semantics.

- **A.** 25 metres, Haversine distance on stored six-decimal coordinates, duplicate when distance `<= 25`.
- **B.** 50 metres, same calculation and inclusive boundary.
- **C.** Configurable radius with a required deployment value and inclusive boundary; default 25 metres.

**Recommendation** C, defaulting to 25 metres, so deployments can tune locality density without changing code.

**Impact** Larger values reduce repeated reports but increase false positives; configuration requires operational documentation and tests.

**Owner selection** C. **Resolution status** Resolved. See the recorded owner decision below.

### GAP-012 — Category matching semantics

**Traceability** Proposed same-category rule, AC-DUP-001 and AC-DUP-002.

**Decision needed** Define category equality and whether `OTHER_ISSUES` can match another category.

- **A.** Exact stable category-code equality only; different categories never match.
- **B.** Exact equality plus `OTHER_ISSUES` matches any category.
- **C.** A configurable category-equivalence matrix.

**Recommendation** A, preserving the explicit requirement that different categories are not automatic duplicates.

**Impact** A is deterministic and privacy-safe; B/C increase matches and governance complexity.

**Owner selection** A. **Resolution status** Resolved. See the recorded owner decision below.

### GAP-013 — Which statuses are unresolved

**Traceability** Proposed unresolved-only rule, AC-DUP-003.

**Decision needed** Identify statuses included in duplicate searches, given the current complaint lifecycle only persists `SUBMITTED`.

- **A.** Treat only `SUBMITTED` as unresolved for this story; future statuses are added by their owning story.
- **B.** Treat every status except `RESOLVED` and `CLOSED` as unresolved.
- **C.** Add a configurable unresolved-status set.

**Recommendation** A, because it matches the current approved status model and avoids inventing future lifecycle behavior.

**Impact** A limits detection until status-management stories exist; B/C require future status contracts or configuration.

**Owner selection** A. **Resolution status** Resolved. See the recorded owner decision below.

### GAP-014 — Genuine separate issue within the radius

**Traceability** Requirement to distinguish separate genuine issues, AC-DUP-004.

**Decision needed** Define the owner-approved signal that permits a same-category nearby complaint.

- **A.** Citizen acknowledgement with a required distinct-issue reason; accept under a new idempotency key.
- **B.** Require materially different normalized title/description; define similarity threshold and language behavior.
- **C.** No override in this story; reject or hold all matches and defer exceptions to a future story.

**Recommendation** A, because it is explicit, auditable and does not require an unapproved text-similarity system.

**Impact** A adds UI and audit fields or request metadata; B introduces NLP-like policy and false positives; C blocks legitimate reports.

**Owner selection** A. **Resolution status** Resolved. See the recorded owner decision below.

### GAP-015 — Concurrent submissions and atomicity

**Traceability** Concurrent duplicate requirement, AC-DUP-005 and AC-DUP-006.

**Decision needed** Choose the database strategy that prevents two simultaneous matching complaints from both being accepted.

- **A.** Transaction-level advisory lock keyed by category and spatial bucket, then recheck Haversine matches before insert.
- **B.** PostgreSQL serializable transaction with retry on serialization failure.
- **C.** Database-backed duplicate fingerprint/constraint using a deterministic spatial bucket; reject conflicting inserts.

**Recommendation** A, because it preserves exact Haversine semantics without adding a lossy uniqueness fingerprint.

**Impact** A requires lock-key design and bounded retries; B may reduce throughput; C can create boundary false positives.

**Dependencies** GAP-011 and GAP-012 define the lock/search inputs; GAP-010 defines whether an override bypasses the check.

**Owner selection** A. **Resolution status** Resolved. See the recorded owner decision below.

### GAP-016 — Duplicate HTTP 409 contract and privacy-safe response

**Traceability** Duplicate response requirements, AC-DUP-006 and AC-DUP-007.

**Decision needed** Define the response envelope and whether any non-sensitive metadata is returned.

- **A.** HTTP 409 with `{success:false,message:"A similar issue has already been reported near this location."}` and no data.
- **B.** Same generic message plus a boolean `canReportSeparateIssue`.
- **C.** Return a generic message plus distance/category metadata, without identity.

**Recommendation** A, minimizing enumeration and preserving the existing standardized error shape.

**Impact** A requires the frontend to use only the message; B adds flow state; C increases information disclosure.

**Dependencies** GAP-010 determines whether an acknowledgement flow is needed.

**Owner selection** A. **Resolution status** Resolved. See the recorded owner decision below.

### GAP-017 — Historical records and missing coordinates

**Traceability** Historical compatibility, AC-DUP-008.

**Decision needed** Confirm treatment of existing complaints with null coordinates.

- **A.** Exclude records without a complete coordinate pair from geographical duplicate searches; never modify them.
- **B.** Treat missing coordinates as duplicates by category only.

**Recommendation** A, because the proposed rule is geographical and backfilling coordinates would fabricate data.

**Impact** Some historical duplicates will not be detected; all historical records remain intact.

**Owner selection** A. **Resolution status** Resolved. See the recorded owner decision below.
## Recorded owner decisions for GAP-018–GAP-023

- **GAP-018:** A — Put `duplicateOverrideAcknowledged` and `distinctIssueReason` in the existing multipart `complaint` JSON part; reject inconsistent combinations and unsolicited initial overrides.
- **GAP-019:** A — Return top-level `code: "GEOGRAPHICAL_DUPLICATE"` with the approved generic 409 message; the frontend must branch on the code.
- **GAP-020:** A — Reuse the original key for the acknowledged retry; bind warnings to citizen, key, original normalized payload, coordinates and ordered evidence identity; include normalized override fields in the final canonical payload.
- **GAP-021:** A — Use a dedicated additive `complaint_duplicate_overrides` audit table with one record per accepted complaint and atomic persistence.
- **GAP-022:** A — Use deterministic category/cell/neighbour advisory locks, verify that the partition covers the radius and latitude effects, acquire locks in order, then perform the authoritative Haversine recheck until transaction completion.
- **GAP-023:** A — Externalize a finite inclusive radius with default 25 metres and strict `(0, 1000]` validation; fail startup for invalid values.

These decisions resolve GAP-018–GAP-023. The following warning-lifecycle and correctness details were subsequently resolved by the owner.

The earlier GAP-018–GAP-023 option blocks below are retained as decision history; the recorded owner decisions above are authoritative and their statuses are resolved.

### GAP-024 — Duplicate-warning persistence and expiry

**Traceability** GAP-020, AC-DUP-009 and AC-DUP-011.

**Decision needed** Define how a non-creating warning survives retries, process restarts and abandoned attempts.

- **A.** Persist a complaint-owned warning record containing citizen ID, submission key, canonical original payload digest, ordered image digests, warning timestamp and expiry; use a configurable 15-minute expiry and delete/mark consumed atomically on success.
- **B.** Keep warning state in memory for one backend instance with a 15-minute expiry.
- **C.** Encode the warning in a signed short-lived server token returned to the client.

**Recommendation** A, because approved key reuse and concurrency guarantees require durable state across requests and restarts without trusting client-supplied proof.

**Impact** A adds a migration, cleanup and retention behavior; B loses the warning after restart; C adds token lifecycle and disclosure surface.

**Owner selection** Pending. **Resolution status** Unresolved.

## Final owner decisions for GAP-024–GAP-028

- **GAP-024:** A — Persist durable warning records with citizen, submission key, canonical original payload digest, ordered image digests, creation timestamp and configurable expiry (default 15 minutes). Warnings contain no raw bytes, tokens or unnecessary personal data and expired warnings cannot authorize overrides.
- **GAP-025:** A — Permit at most one successful acknowledged submission per warning, consume it atomically with the complaint and audit record, preserve it on failure/rollback, and continue exact receipt replay independently of warning expiry.
- **GAP-026:** A — Bind warnings to ordered SHA-256 digests of validated original image bytes; any image change or reorder invalidates the authorization.
- **GAP-027:** A — Use `READ COMMITTED`, acquire advisory locks before the duplicate query, execute a new post-lock Haversine statement, use bounded retry, and atomically persist complaint, audit record and warning consumption. Exact replay precedes duplicate evaluation.
- **GAP-028:** Modified A — Supersede spatial-cell locking with deterministic PostgreSQL transaction-level advisory locks per stable category code. All duplicate-detection creation paths use the same protocol, hold the lock through transaction completion, avoid external calls and expensive image processing while locked, and document reduced same-category write concurrency as an accepted MVP limitation.

GAP-022's spatial-cell strategy is explicitly superseded by the final GAP-028 category-level strategy. GAP-024 through GAP-028 are resolved; no material clarification gaps remain for the amendment.

**Status reconciliation:** The `Pending`/`Unresolved` labels retained in the historical option blocks for GAP-024–GAP-028 are superseded by the final owner decisions above. Their authoritative status is **Resolved**.

### GAP-025 — Warning lifetime and replay consumption

**Traceability** GAP-020, GAP-024, AC-DUP-009 and AC-DUP-011.

**Decision needed** Confirm expiry duration, whether warnings are single-use and what happens after expiry.

- **A.** 15-minute configurable lifetime; acknowledged success marks the warning consumed; expired warnings return the generic duplicate 409 and require a new ordinary attempt.
- **B.** 30-minute lifetime; allow repeated acknowledged attempts until one succeeds.
- **C.** No expiry; retain warnings for the complaint/key lifetime.

**Recommendation** A, limiting stale override authority and replay abuse.

**Impact** A requires clock-controlled tests and cleanup; B/C increase stale authorization risk.

**Owner selection** Pending. **Resolution status** Unresolved.

### GAP-026 — Canonical evidence identity for warning binding

**Traceability** GAP-018, GAP-020, AC-DUP-009.

**Decision needed** Define which image bytes are bound to a warning when the server optimizes uploads.

- **A.** Bind the ordered SHA-256 digests of validated original image bytes, matching existing idempotency digest behavior; reject reordered, replaced or missing images.
- **B.** Bind optimized derivative digests.
- **C.** Bind only image count and media types.

**Recommendation** A, because it identifies submitted evidence before optimization and already exists in the complaint idempotency model.

**Impact** A prevents evidence substitution but requires the warning record to retain ordered digests; B can vary with processing changes; C is bypassable.

**Owner selection** Pending. **Resolution status** Unresolved.

### GAP-027 — Transaction isolation and lock/recheck visibility

**Traceability** GAP-015, GAP-022, AC-DUP-005 and AC-DUP-011.

**Decision needed** Define transaction isolation and retry behavior so the post-lock Haversine recheck observes preceding commits.

- **A.** Use PostgreSQL `READ COMMITTED`; acquire all deterministic advisory locks before the duplicate query, run the query as a new statement after locking, and retry bounded lock/serialization failures.
- **B.** Use `SERIALIZABLE` transactions with bounded serialization retries.
- **C.** Use `REPEATABLE READ` with explicit snapshot refresh or transaction restart.

**Recommendation** A, because each statement obtains a current committed snapshot after locks while avoiding unnecessary serialization failures.

**Impact** A requires a bounded retry policy and integration tests; B increases aborts; C cannot refresh a snapshot safely inside one transaction.

**Dependencies** GAP-022 requires a verified spatial partition and lock acquisition order.

**Owner selection** Pending. **Resolution status** Unresolved.

### GAP-028 — Spatial partition correctness proof

**Traceability** GAP-022, AC-DUP-005 and the explicit boundary-safety requirement.

**Decision needed** Select a spatial partitioning method whose lock coverage can be proven for every configured radius and latitude, including longitude convergence.

- **A.** Use an adaptive latitude-aware geodesic grid. Choose cell dimensions no larger than the configured radius divided by the required coverage factor, enumerate every cell intersecting the radius circle, acquire all category/cell locks in sorted order, then run the exact Haversine query.
- **B.** Use a fixed-degree equirectangular grid and calculate a latitude-dependent neighbour count from the configured radius.
- **C.** Use one global category lock, avoiding partition proof at the cost of same-category serialization.

**Recommendation** A, because lock coverage is derived from the configured radius rather than assumed from a fixed neighbour count.

**Impact** A requires a deterministic cell algorithm and property-based boundary tests; B is simpler but requires careful polar/longitude handling; C is correct but may limit throughput.

**Dependencies** GAP-023 supplies the validated radius; GAP-027 supplies transaction visibility and retry behavior.

**Owner selection** Pending. **Resolution status** Unresolved.
