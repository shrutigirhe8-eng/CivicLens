# US-005 — Civic Complaint Submission

| Attribute | Value |
| --- | --- |
| Stage | Clarify complete. Original nine decisions and GAP-010–GAP-028 are resolved. |
| Module | Complaints |
| Actor | Authenticated citizen |
| Scope | Protected frontend form, submission API and PostgreSQL persistence |
| Dependencies | [US-001 canonical identity](../US-001-citizen-registration/spec.md), [US-002 Bearer authentication](../US-002-citizen-login-and-jwt-authentication/spec.md) and [US-004 logout and stale-session behavior](../US-004-citizen-logout/spec.md), all recorded complete |

## User story and scenarios

As an authenticated citizen, I want to submit a complaint about a civic issue in my locality so that it can be recorded and subsequently addressed by the responsible authorities.

- A citizen opens Report Issue, selects a category, enters the location manually and submits the form. The confirmation shows the actual persisted reference and `SUBMITTED` status.
- Invalid input is explained at the relevant fields. A recoverable submission error preserves the citizen's entries.
- Repeated clicks while a request is pending do not start concurrent submissions. A reply from an earlier session cannot affect the current session after expiry, logout or re-login.
- An unauthenticated or unauthorized caller cannot create a complaint.

## Functional requirements

| ID | Requirement |
| --- | --- |
| FR-001 | Provide a protected Report Issue page at `/complaints/new`. Activate dashboard reporting and the verified citizen's hero and closing-banner landing CTAs. |
| FR-002 | Collect title, description, category, address, city and PIN code. Category selection and location entry are manual. |
| FR-003 | Support exactly the eight categories below. Maintain an authoritative backend definition and one shared frontend catalog for the landing page and complaint form. |
| FR-004 | Require and validate all six fields on the frontend and independently on the backend using the rules below. |
| FR-005 | Generate a unique human-readable complaint reference. Protect uniqueness under concurrent creation with a database-level constraint and concurrency-safe generation. |
| FR-006 | Associate the complaint to the canonical user identified by the authenticated backend principal. The server controls ownership, reference, status and timestamps. Initial status is `SUBMITTED`. |
| FR-007 | Persist valid complaints in a canonical PostgreSQL complaints table. Record timezone-aware creation and modification timestamps and use existing UTC serialization conventions. |
| FR-008 | Provide the clarified submission API, including replay and size limits. Confirm success using the committed complaint's actual reference and status. |
| FR-009 | Prevent concurrent submission from repeated activation, preserve recoverable entries and allow only manual retries under the approved replay contract. |
| FR-010 | Preserve approved authentication, authorization and logout handling. Ignore stale successes, failures and UI side effects from an invalidated authentication session. |
| FR-011 | Provide accessible category selection, character counts, field validation messages, loading and submission feedback, Submit Complaint and Cancel. Confirmation provides Back to Dashboard and Report Another Issue. Support desktop, tablet and mobile, using the existing green-and-white system. |
| FR-012 | Reuse dashboard layout, navigation and form components where applicable. Show only working submission actions and omit fabricated complaint statistics and non-functional tracking links. |
| FR-013 | Keep complaint responsibilities in the feature-based modular monolith. Reuse security, validation conventions, envelopes and exception handling, plus the route-shell-owned auth hook and centralized Fetch client with auth-generation protections. Use the existing identity model and avoid Axios, duplicate auth state and unnecessary dependencies. |

## Validation and category catalog

All six JSON values must be strings. For free-text fields, normalize CRLF to LF, trim leading and trailing Unicode White_Space, preserve internal whitespace and count Unicode code points on the normalized value. Allow LF only in description and address and reject other control characters. The normalized required fields must be nonblank. Category codes must match exactly, including case and spacing. Apply the same description limits to every category.

| JSON field | Required rule |
| --- | --- |
| `title` | Text, 5–150 characters |
| `description` | Text, 20–2,000 characters |
| `category` | Supported enum value |
| `address` | Text, 5–300 characters |
| `city` | Text, 2–100 characters |
| `pinCode` | Trim surrounding Unicode White_Space and require ASCII `[1-9][0-9]{5}`. Validate format only. |

| Category label | Transport and storage code |
| --- | --- |
| Street Lights | `STREET_LIGHTS` |
| Roads & Potholes | `ROADS_AND_POTHOLES` |
| Garbage & Cleanliness | `GARBAGE_AND_CLEANLINESS` |
| Water Supply | `WATER_SUPPLY` |
| Drainage | `DRAINAGE` |
| Parks & Green Spaces | `PARKS_AND_GREEN_SPACES` |
| Encroachment | `ENCROACHMENT` |
| Other Issues | `OTHER_ISSUES` |

## API contract

`POST /api/v1/complaints` requires existing stateless JWT Bearer authentication, the verified current `CITIZEN` role, `Content-Type: application/json` and an `Idempotency-Key` UUID. Authorization precedes media type, size and other body validation. Preserve existing CORS and CSRF behavior. The JSON object accepts only `title`, `description`, `category`, `address`, `city` and `pinCode`. Reject malformed JSON, duplicate keys, unknown fields, server-owned fields and mismatched types. Ownership comes from the security principal. Reference, initial status and timestamps are server-controlled.

Limit this endpoint's request body to 32 KiB (32,768 bytes), including bodies without a declared Content-Length. Leave existing endpoints' contracts and limits intact. Use no complaint-specific rate limit.

HTTP **201** uses the existing success envelope with `success: true`, message `Complaint submitted successfully` and `data` containing `id` as a safe JSON integer, `referenceNumber`, `title`, `description`, `category`, `address`, `city`, `pinCode` and `status` as strings, and `createdAt` as a UTC timestamp string using the existing convention. The response uses the committed result and exposes no owner ID or sensitive authentication details.

| Status | Existing convention to preserve |
| --- | --- |
| 400 | Invalid request or field validation, including a missing or invalid idempotency key, using existing validation envelope conventions |
| 401 | Authentication required |
| 403 | Access denied |
| 409 | Standard error envelope for reuse of a citizen-scoped key with a different normalized payload |
| 413 | Standard error envelope with `success: false` and message `Request body too large` |
| 415 | Existing unsupported media-type convention |
| 500 | Existing generic unexpected error envelope |

Generate one UUID per logical submission. Atomically persist the complaint and replay metadata, binding the key to the citizen, normalized payload and committed response for the complaint's lifetime. Concurrent matching requests return the original 201 data after commit and create one row. Different normalized data with the same citizen and key returns 409. Failed validation and rolled-back attempts do not consume a key. Keys belonging to different citizens are independent.

## Duplicate-detection amendment (owner decisions recorded)

For a new multipart submission, the backend must preserve exact idempotent replay before duplicate evaluation. It then evaluates only current `SUBMITTED` complaints with complete coordinates, exact matching category codes and Haversine distance within a configurable inclusive radius (default 25 metres). A potential duplicate returns HTTP 409 with the generic message `A similar issue has already been reported near this location.` and a machine-readable discriminator. No complaint, image metadata or committed file is created, and the idempotency key is not consumed by the rejection.

The citizen may continue only after an accessible acknowledgement and a trimmed distinct-issue reason of 20–500 characters. The acknowledgement and reason are validated server-side, bound to the relevant submission attempt, persisted for later administrator review and never expose the matching complaint or reporting citizen.

The multipart `complaint` JSON part accepts `duplicateOverrideAcknowledged` and `distinctIssueReason`. Normal submissions use `false` and an absent or null reason. An acknowledged retry must use `true` and a trimmed 20–500 code-point reason, and must match a previously issued warning for the same citizen, idempotency key, normalized complaint payload, coordinates and ordered image digests. Inconsistent combinations and an unsolicited initial override are rejected. The warning does not consume the key; an acknowledged retry may reuse it, and the final canonical payload includes the normalized acknowledgement and reason. Exact successful retries replay the original receipt; later canonical changes return the existing idempotency conflict.

Geographical duplicate responses are HTTP 409 with:

```json
{
  "success": false,
  "code": "GEOGRAPHICAL_DUPLICATE",
  "message": "A similar issue has already been reported near this location."
}
```

The response exposes no matching complaint, citizen, address, image or coordinate details. Warnings persist durably for a configurable default 15-minute lifetime and authorize at most one successful acknowledged submission. Failed or rolled-back submissions do not consume them; exact successful receipt replay remains independent of warning expiry. Warning identity uses ordered SHA-256 digests of validated original image bytes. Duplicate evaluation uses PostgreSQL `READ COMMITTED`, deterministic category-level advisory locking and a new post-lock Haversine statement with bounded retry. The category lock is held through transaction completion, while external calls and expensive image processing occur before lock acquisition. Reduced same-category write concurrency is an accepted MVP limitation. GAP-022's spatial-cell strategy is superseded by this category-level strategy.

## Persistence and repository baseline

- Use a canonical complaint entity and PostgreSQL table linked to `users` by foreign key. Persist the submission fields, server-assigned reference and status, and timezone-aware creation and modification timestamps. Enforce reference uniqueness in the database. Store stable enum values. Use the next available Flyway migration and preserve applied migrations.
- Generate the public reference cryptographically as `CL-` plus 12 uppercase unambiguous random characters, with no date or reset. Attempt up to three additional allocations on database uniqueness collisions. Exhaustion returns the generic 500 with no new complaint or replay metadata.
- Use PostgreSQL bigint identity constrained to JavaScript's safe integer range, restrict deletion of referenced users and leave the canonical user schema intact. Use equal database-generated initial timestamps and existing UTC serialization. Require all submission and server-assigned fields and enforce supported category, initial supported status and PIN format in the database.
- The inspected migration inventory contains `V1__create_users.sql`, with a canonical numeric user identity and timezone-aware timestamps. No complaint table, module, endpoint or submission test was found. Recheck the next migration version before implementation.
- `CitizenAuthenticationSecurity` matches existing login, current-user and profile paths. Complaint submission needs explicit citizen-only coverage using the existing principal and error conventions. The dashboard reporting action is a placeholder. Landing CTAs currently point to login or registration and the landing page has no canonical eight-category selector. The supplied labels define the story's required category set.
- The route shell, `useCitizenAuth`, centralized Fetch client, profile forms and existing Playwright and HTTP integration suites provide reuse points. Check compatibility with existing public routes, protected pages and logout.

## Navigation, draft and recovery

- Activate dashboard reporting and replace the primary hero and closing-banner CTAs with Report Issue after verified citizen auth. Reuse the existing auth owner and verification endpoint. Keep the current public CTAs for signed-out visitors, during verification and on recoverable verification failure. For signed-out complaint deep links, use the existing login guard with a fixed internal return to `/complaints/new`. Ordinary login retains the dashboard destination. Reject arbitrary return URLs.
- Keep drafts and replay keys in memory within the active form session. Dirty Cancel asks for discard confirmation before returning to the dashboard. Disable Cancel during submission while allowing browser navigation and logout. On success show confirmation in place without a new history entry, focus its heading and announce the actual reference and `SUBMITTED` status. Report Another Issue opens a blank form. Reload or re-entry starts fresh.
- Map HTTP 400 field errors to controls and focus the first invalid field when applicable. Show other recoverable failures in an accessible form summary and preserve the entries. Use existing definitive 401 and 403 transitions and local logout behavior. A transport failure alone preserves authentication.
- For an uncertain outcome, retain the original key and normalized payload for a manual retry. Starting a modified logical submission requires explicit acknowledgement that the original complaint may already exist. Use a new key for that modified submission. Never automatically retry.
- Let dispatched writes settle. Ignore late successes, failures and side effects from departed forms or invalidated authentication generations.

## Accepted limitations

- Losing the original in-memory key, including through reload or leaving the form, removes the user's ability to replay that logical submission through the form. A later submission with a new key can create another complaint even if the earlier one committed.
- An already dispatched submission may be committed after navigation or logout. The old result cannot alter the current form, navigation or auth state.

## Acceptance criteria

| ID | Observable outcome |
| --- | --- |
| AC-001 | Verify dashboard, hero and closing-banner links for a verified citizen, public CTA fallback while unverified and protected deep-link login returning only to `/complaints/new`. Ordinary login goes to the dashboard. |
| AC-002 | Verify all six fields, keyboard and touch selection and manual location entry. Compare the backend codes with the shared frontend catalog used on landing and in the form, including all eight label mappings. |
| AC-003 | For each bounded text field, tests cover the minimum, maximum and one character outside each boundary using the clarified counting rules. Missing fields, unsupported categories and invalid PINs are rejected independently by frontend and API. Invalid frontend input sends no submission request. |
| AC-004 | Valid citizen submission returns 201 with the specified message and data fields. The committed row uses the authenticated user ID, contains `SUBMITTED` and has creation and modification timestamps. Returned `createdAt` follows existing UTC conventions. |
| AC-005 | Missing or invalid authentication returns 401 and insufficient role returns 403 before malformed, oversized or unsupported bodies are validated. Reject duplicate keys, unknown fields, server-owned fields and mismatched types. Rejected submissions persist no row. |
| AC-006 | Distinct concurrent logical requests generate distinct references. Verify the format, bounded collision recovery and exhaustion without partial persistence, safe numeric ID, equal initial timestamps, database uniqueness, foreign-key restrictions and migration compatibility. |
| AC-007 | While pending, repeated clicks or keyboard activation send one request. Matching retries, including concurrent requests, return the same 201 data and one row. Test citizen isolation, mismatched payload 409, and reuse after invalid or rolled-back attempts. Recoverable errors retain entries. After an uncertain result, retry preserves the key and normalized payload, while modified submission requires acknowledgement and a new key. Verify no automatic retry. |
| AC-008 | Verify dirty Cancel confirmation, pending Cancel behavior, inline success with actual reference and status, heading focus and announcement, Back to Dashboard, and a blank form after Report Another Issue, reload or re-entry. Verify no draft or key is written to browser storage. |
| AC-009 | Expiry, 401, 403 and logout preserve existing behavior. Verify that a delayed success or failure cannot affect a departed form or a later auth generation, even if the dispatched write committed. A network failure alone keeps auth. |
| AC-010 | At representative desktop, tablet and mobile sizes, controls, counts, loading state and feedback remain usable and accessible. Tests verify visible focus, associated errors and keyboard navigation. No fabricated statistics or non-functional tracking links appear. |
| AC-011 | Verify standard 400, 401, 403, 409, 413, 415 and 500 envelopes. At the 32,768-byte boundary a valid authorized body is accepted, while larger bodies return the exact 413 message with and without declared length. Verify no complaint-specific quota and preserve existing endpoint behavior. Required builds, tests and regressions pass before completion. |

## Clarification record

All nine decisions are resolved in the [gap registry](gap-registry.md).

## Out of scope

Image and video uploads, GPS coordinates, maps, geocoding, AI classification, priority prediction, complaint history, tracking, editing, deletion, department assignment, admin functionality, notifications and duplicate complaint detection.
# Incremental amendment — multiple complaints and geographical duplicate detection

The existing submission behavior must continue to allow one citizen to create any number of complaints. The current canonical schema uses a foreign key plus `(citizen_id, submission_key)` idempotency uniqueness; it does not impose one complaint per citizen. Report Another Issue must clear all form, evidence, location, error, pending and uncertain-outcome state and begin a fresh logical submission. Exact retries retain their original key; a new complaint receives a new key.

The approved duplicate-detection behavior compares unresolved complaints across citizens by category and selected coordinates using Haversine distance. It remains separate from idempotency, preserves privacy, avoids orphaned evidence and handles concurrent submissions. A potential duplicate returns a generic 409 warning; a citizen may proceed only through the approved acknowledgement and distinct-issue reason flow. No duplicate-detection implementation is authorized until the amended Plan, Tasks and Implement stages are explicitly requested.

### Approved duplicate-detection acceptance criteria

- **AC-DUP-001:** Compare only complaints with complete selected coordinates, matching category semantics and the approved radius.
- **AC-DUP-002:** Use Haversine distance and do not match different categories unless explicitly approved.
- **AC-DUP-003:** Exclude resolved/closed complaints according to the approved status rule.
- **AC-DUP-004:** Apply the approved false-positive/“genuinely different issue” handling without exposing another citizen’s data.
- **AC-DUP-005:** Prevent concurrent duplicate bypasses using the approved transaction/database strategy.
- **AC-DUP-006:** Return the approved generic HTTP 409 envelope without creating a complaint or evidence.
- **AC-DUP-007:** Preserve the form and evidence on duplicate response and keep exact idempotent retries replayable.
- **AC-DUP-008:** Preserve historical complaints with missing coordinates and allow ordinary multi-complaint submissions outside the approved duplicate rule.
- **AC-DUP-009:** Reject unsolicited or inconsistent override fields and accept an override only when it matches the bound warning, citizen, key, normalized payload, coordinates and ordered image digests.
- **AC-DUP-010:** Persist one override audit record atomically with the accepted complaint and never create one for an ordinary complaint or rejected duplicate.
- **AC-DUP-011:** Ensure warning state and advisory locks remain safe across concurrent PostgreSQL transactions and the approved warning lifetime.
