# US-003 — Citizen Profile Management clarification gap registry

**Status** Clarify complete. All 7 material gaps resolved.  
**Material gaps** 7

Reviewed the [working specification](spec.md), the completed US-001 and US-002 artifacts, and relevant repository code. The canonical users entity and V1 phone uniqueness constraint and timestamp trigger are reusable. Bearer authorization, centralized citizen state, existing form patterns, the shared header and verification infrastructure are also available. The profile-specific route, security matching and state update behavior remain unimplemented. No prior-story blocker was found.

GAP-001 through GAP-006 retain their Specify identifiers. GAP-007 separates verification coverage. All options retain the canonical identity model, prohibit client-selected account access, keep email, ID, role and creation date immutable, and preserve US-001 and US-002 contracts. No profile schema change is proposed.

The owner selected option A for all seven gaps. The [clarified specification](spec.md) reflects the approved outcomes.

## GAP-001 — PATCH field presence and invalid input

**Related** FR-003–FR-004, AC-004–AC-007  
**Decision required** The proposed request lists two editable fields. Decide whether clients may send only the changed field and how structural errors are handled.

- **A.** Accept a JSON object containing at least one of fullName or phoneNumber. Preserve omitted values and apply US-001 normalization and validation to submitted fields. Return 400 for an empty object, null or wrong-type field, malformed/non-object JSON, duplicate keys, unknown fields, or read-only fields. Reject the entire invalid request.
- **B.** Require both fullName and phoneNumber in each PATCH. Apply the same validation and strict rejection rules, with missing fields treated as field validation failures.

**Recommended** A supports targeted updates and avoids sending unrelated values. Both enforce the same edit boundary.  
**Business and technical impact** A requires preserving omitted fields during concurrent edits. B simplifies the form payload and may overwrite a value edited by another browser unless stale writes are guarded.  
**Dependencies** GAP-002 defines exact errors. GAP-003 defines same-account concurrency and normalized no-ops.  
**Owner selection** A. Accept one or both editable fields. Preserve omitted values and atomically reject invalid fields and structural payloads.  
**Resolution status** Resolved

## GAP-002 — API envelopes and exact messages

**Related** FR-004–FR-007, FR-009, AC-002, AC-006–AC-008, AC-011–AC-012  
**Decision required** Choose stable success and conflict messages and the handling for structural input or media-type errors, while preserving the existing auth and registration contracts.

- **A.** GET 200 uses Citizen profile retrieved successfully; PATCH 200 uses Citizen profile updated successfully. Validation uses Validation failed and an errors object with fullName, phoneNumber or request as applicable. For submitted editable fields, reuse exact US-001 field messages for the same validation failures, including wrong type. Use Invalid profile update request for structural errors. Duplicate mobile uses HTTP 409 with the existing exact body message An account with this mobile number already exists. Unsupported media type uses the existing generic 415 message Unsupported media type. Preserve exact US-002 Authentication required, Access denied and An unexpected error occurred messages. Use Cache-Control: no-store on profile responses.
- **B.** Use the same success, validation, 401/403/415/500 and cache behavior. Extend only the new profile 409 response to include errors.phoneNumber with the same message as the top-level message so clients can map it directly to the input.

**Recommended** A reuses existing envelope conventions and lets the profile client map a single, unambiguous 409 to mobile.  
**Business and technical impact** B adds a field map to the new endpoint's contract. Both preserve current /me, login and registration responses and expose only the proposed six profile data fields.  
**Dependencies** GAP-001 supplies validation behavior. If GAP-003 B is selected, its precondition statuses and messages are additional profile-only responses.  
**Owner selection** A. Use the documented profile success messages and reuse existing validation, authentication, 409 duplicate mobile, 415 and generic 500 envelopes. Apply no-store to profile responses.  
**Resolution status** Resolved

## GAP-003 — Atomic writes, no-ops and same-account concurrency

**Related** FR-005, FR-012, AC-004, AC-007–AC-009  
**Decision required** Cross-account mobile uniqueness is required. Decide which concurrent edits to one account win and when the existing timestamp trigger should fire.

- **A.** Make each change atomic, enforce the existing phone constraint under concurrency, and map the losing cross-account write to 409 with full rollback. Compare against current persisted values after normalization. A valid no-op returns 200 with the current profile and performs no write. Concurrent valid edits to one account use the latest committed write for each submitted field; omitted fields are preserved.
- **B.** Use the same uniqueness, rollback and no-op rules, and add an opaque profile ETag and a required If-Match header to prevent stale same-account writes. Return 428 with a generic Profile update precondition required message when it is missing and 412 with Profile has changed. Reload and try again. when it is stale.

**Recommended** A handles the required cross-account race with the existing schema and API shape. B protects users editing the same account in multiple tabs and adds a client/server precondition contract.  
**Business and technical impact** A can replace a recent value when both requests submit the same field. B requires a stable concurrency validator and a stale-edit recovery interaction. Both reuse the trigger on an actual change and preserve created_at.  
**Dependencies** GAP-001 affects which fields can be overwritten. GAP-002 and GAP-005 must account for 412/428 and refresh recovery if B is selected.  
**Owner selection** A. Preserve atomic writes, the existing unique phone constraint and timestamp trigger, and no-write success for normalized no-ops. For one account, the latest committed write wins per submitted field.  
**Resolution status** Resolved

## GAP-004 — Profile field presentation and account creation date

**Related** FR-002–FR-003, FR-010, AC-002, AC-005, AC-013  
**Decision required** Confirm timestamp serialization, display timezone, account ID visibility and mobile presentation. V1 already stores created_at as a timezone-aware timestamp.

- **A.** Return createdAt as an ISO 8601 UTC instant with Z. Display the creation date in the browser's local timezone with the month written out. Show the account ID as read-only account information. Use +91 as a visual prefix and keep the editable input and API value as ten digits.
- **B.** Use the same UTC wire format and mobile presentation. Display the date in UTC with a visible UTC label and keep the ID in the API without showing it in the UI.

**Recommended** A presents the date in the user's local context and makes all read-only account values inspectable. B makes the displayed date consistent across environments and reduces UI detail.  
**Business and technical impact** Neither changes existing time storage. A can display a different calendar day across timezones for the same instant. B requires UTC labeling and keeps ID as a contract field.  
**Dependencies** GAP-002 defines profile response fields. GAP-007 should verify the chosen date format and viewport layout.  
**Owner selection** A. Serialize createdAt as a UTC ISO 8601 instant. Render a local date with the month written out, show the read-only ID, and present +91 visually while using ten digits in the form and API.  
**Resolution status** Resolved

## GAP-005 — Profile entry points, initials and form behavior

**Related** FR-001, FR-008–FR-011, AC-003, AC-010–AC-013  
**Decision required** Confirm where the avatar appears, whether it links to Profile, how names are shortened, and how the form handles cancel, errors and pending writes.

- **A.** Replace the dashboard Profile placeholder with a real link. Show the green right-side avatar on authenticated dashboard and profile routes; make it an accessible Profile link. Use the first visible character of the first and last whitespace-separated name parts, uppercase where applicable, and one initial for single-part names. Cancel restores last fetched or saved form values, clears edit errors and stays on /profile without writing. Disable duplicate saves and Cancel while saving. Preserve draft on validation/conflict or transient failure and offer explicit retry for transient failures. Do not prompt on ordinary navigation away. Associate field feedback, focus the first invalid field, and announce success and save errors.
- **B.** Use the same entry points, initials, pending/error feedback and Cancel behavior. Show the avatar as an informational marker on protected pages. Use only the dashboard link for navigation to /profile and confirm in-app navigation away from a dirty form.

**Recommended** A adds a useful profile shortcut without changing public routes and gives Cancel a predictable local meaning.  
**Business and technical impact** B makes the header purely informational and introduces dirty-state navigation handling. Both preserve the existing layout, dashboard welcome and accessible read-only fields.  
**Dependencies** GAP-003 B would additionally require a stale-save reload flow. GAP-006 defines state reconciliation and auth failure handling.  
**Owner selection** A. The dashboard Profile control and right-side avatar link to /profile. Use first/last name initials, one for a single-part name. Cancel restores the last authoritative form values in place. Preserve drafts on failure; provide explicit retry and accessible feedback.  
**Resolution status** Resolved

## GAP-006 — Shared auth state, protected routing and races

**Related** FR-006, FR-008–FR-009, AC-001, AC-009–AC-012  
**Decision required** The current auth hook owns /me verification and handles stale auth requests. Confirm how a profile response updates UI and when an overlapping auth response takes precedence.

- **A.** Gate /profile with the existing US-002 flow. On a successful PATCH use the server-returned same-account values to update profile and the shared citizen name immediately. Prevent an older same-account /me result from restoring the pre-save name; discard profile results when their auth generation is no longer current. Do not dismiss newer 401/403 decisions. On 401/expiry clear auth and replace navigation to /login; on 403 retain token, clear citizen access, show Access denied and hide profile content. Network/5xx retain token and use the appropriate profile or verification retry state.
- **B.** Use the same gating, generation checks and failure behavior, but reverify /me after successful PATCH before updating the shared name. Update the profile from the successful response while the verification is pending only when the current auth state still permits profile access.

**Recommended** A reflects the approved save immediately and avoids an extra verification call. Existing revalidation remains authoritative for authorization changes.  
**Business and technical impact** A requires careful ordering so stale responses cannot reintroduce citizen data. B adds network latency and a post-save revalidation failure state. Neither changes /me, cookies or token policy.  
**Dependencies** GAP-005 governs form feedback. GAP-007 covers late save and revalidation races and direct navigation to /profile.  
**Owner selection** A. Apply a successful same-account profile response to shared state immediately, guard stale responses, and preserve newer authorization decisions and US-002 transitions.  
**Resolution status** Resolved

## GAP-007 — Required verification coverage

**Related** FR-004–FR-009, FR-012, AC-001–AC-014  
**Decision required** Confirm the test environment and browser coverage needed beyond the specified acceptance criteria. The repository already has isolated PostgreSQL and Playwright patterns.

- **A.** Exercise GET, PATCH, auth, timestamps and real concurrent mobile uniqueness against isolated PostgreSQL and Bearer HTTP integration tests with synthetic accounts. Use browser fixtures for profile/auth states, header and welcome synchronization, responsive and keyboard behavior, and US-001/US-002 regressions. Run applicable builds and checks.
- **B.** Require A plus a live browser round trip through the localhost Vite proxy against the isolated backend and database, including login, dashboard-to-profile, save, and verification of the persisted result and updated dashboard welcome.

**Recommended** B verifies the new profile authentication and state flow through the actual browser/API boundary in addition to deterministic fixture cases.  
**Business and technical impact** A covers the database and browser in separate suites. B requires local isolated PostgreSQL, a packaged backend and test signing configuration. Neither requires configured or production data.  
**Dependencies** All approved gaps supply concrete test expectations, especially GAP-003 and GAP-006.  
**Owner selection** A. Require isolated PostgreSQL and real Bearer HTTP integration tests, browser fixtures and frontend regression checks. A live end-to-end browser/API round trip is optional under this selection.  
**Resolution status** Resolved
