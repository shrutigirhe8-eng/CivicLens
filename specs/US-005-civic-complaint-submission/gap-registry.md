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
