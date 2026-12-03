# US-003 — Citizen Profile Management

| Attribute | Value |
| --- | --- |
| Feature | Citizen profile |
| Scope | Backend, frontend, and authorization |
| Actor | Authenticated citizen managing their own profile |
| Dependencies | [US-001 registration](../US-001-citizen-registration/spec.md) and [US-002 login and authentication](../US-002-citizen-login-and-jwt-authentication/spec.md), both recorded complete |
| Priority | Unspecified |
| Stage | Clarify complete. All 7 material gaps resolved. |

## Story

As a registered citizen, I want to view and update my personal profile so that my account information remains accurate.

## Scenarios

- A signed-in citizen opens Profile from the dashboard, sees their profile summary and account details, edits their name or mobile number, and saves. The saved name is reflected in shared auth state, the header initials, and the dashboard welcome.
- A citizen receives field feedback for invalid values or a mobile number in use. Failed saves leave persisted data unchanged. A citizen can recover from a retryable error or cancel editing.
- A citizen whose token expires follows the existing US-002 authentication behavior. A verified identity without citizen permission receives access denied and has no profile access.
- Concurrent updates from different accounts trying to claim the same available mobile number cannot both succeed. Each authenticated request can access only the profile belonging to its verified identity.

## Functional requirements

| ID | Requirement |
| --- | --- |
| FR-001 | Provide a protected `/profile` page reachable from the existing citizen dashboard. |
| FR-002 | Display full name, registered email, mobile number, role and account creation date. Provide an initials-based profile summary avatar. |
| FR-003 | Allow changing full name and mobile number only. Email, role, account ID and account creation date are read-only. |
| FR-004 | Reuse applicable registration validation rules for full name and mobile number in the frontend and backend, while keeping server validation authoritative. |
| FR-005 | Enforce mobile number uniqueness, including concurrent updates, with the existing database constraint as the final authority. |
| FR-006 | Retrieve and update only the account belonging to the authenticated citizen. Reuse existing JWT Bearer authentication, current-account verification and citizen authorization. |
| FR-007 | Protect password hashes, signing keys and internal details from API responses, browser state and logs. |
| FR-008 | Reflect successful profile changes in shared frontend authentication state and the dashboard welcome. Keep existing registration, landing, login and dashboard flows working. |
| FR-009 | Provide loading, validation, success, error, retry, Save Changes and Cancel states. Handle expired authentication and authorization failures according to US-002. |
| FR-010 | Use the existing green-and-white theme, shared header, dashboard layout, form patterns, validation utilities and API client where compatible. Use accessible editable and read-only fields, desktop/tablet/mobile layouts, and subtle transitions consistent with the app. |
| FR-011 | On the right side of the header, show a green circular initials avatar displaying the first letter of the citizen's first name and the first letter of their last name. Use the same initials in the profile summary. |
| FR-012 | Reuse the canonical `users` table, entity, repository and Identity infrastructure. Preserve existing constraints and update `updated_at` when profile data changes. |

## Approved API contracts

Both endpoints require valid `Authorization: Bearer <token>` authentication with current citizen authorization. Determine the account from the verified identity. Neither request accepts an account selector. Every profile response uses `Cache-Control: no-store`.

| Method and path | Request | Success |
| --- | --- | --- |
| `GET /api/v1/citizens/me/profile` | No body or account selector. | HTTP 200 with message `Citizen profile retrieved successfully`. |
| `PATCH /api/v1/citizens/me/profile` | JSON object with at least one of `fullName` or `phoneNumber`. Preserve omitted values. | HTTP 200 with message `Citizen profile updated successfully`. |

Example PATCH request that changes only the name:

```json
{
  "fullName": "Aarav Kumar"
}
```

Example PATCH success. GET returns the same data shape using its own message.

```json
{
  "success": true,
  "message": "Citizen profile updated successfully",
  "data": {
    "id": 1,
    "fullName": "Aarav Kumar",
    "email": "aarav@example.com",
    "phoneNumber": "9876543210",
    "role": "CITIZEN",
    "createdAt": "2026-11-27T06:00:00Z"
  }
}
```

Both success responses use exactly the six data fields above. `createdAt` is an ISO 8601 UTC instant with `Z`. `phoneNumber` is the canonical ten ASCII digits. Authentication and shared current-user verification still use unchanged US-002 login and `GET /api/v1/auth/me` contracts.

| Status | Error envelope |
| --- | --- |
| 400 | `success: false`, `message: "Validation failed"`, and `errors` with the affected keys `fullName`, `phoneNumber` or `request`. Use exact US-001 field messages for the same editable-field errors, including wrong types. Use `errors.request: "Invalid profile update request"` for structural errors. |
| 401 | `success: false`, `message: "Authentication required"`. Applies to missing, invalid or expired authentication under US-002. |
| 403 | `success: false`, `message: "Access denied"`. Applies when the verified identity lacks citizen permission under US-002. |
| 409 | `success: false`, `message: "An account with this mobile number already exists"`. The frontend maps this conflict to the mobile field. |
| 415 | `success: false`, `message: "Unsupported media type"` for unsupported PATCH media types. |
| 500 | `success: false`, `message: "An unexpected error occurred"`. Do not include internal details. |

Reject an empty object, malformed or non-object JSON, duplicate keys, unknown or read-only fields, and null or wrong-type editable fields with HTTP 400. Invalid requests persist no changes.

## Validation, persistence and frontend

- Apply the approved US-001 rules to edited fields. Full name is nonblank after outer whitespace trimming, contains 2–100 Unicode code points with no control characters, and preserves internal spacing and Unicode. Mobile number is normalized by trimming outer whitespace and validating ten ASCII digits starting with 6–9. The current citizen keeping their own number is distinct from a conflict with another account.
- Reuse the existing PostgreSQL uniqueness constraint and timestamp trigger. Updates are atomic, including combined edits. A cross-account mobile uniqueness loss returns 409 and rolls back every requested change. On the same account the latest committed write wins per submitted field and preserves omitted fields. Compare normalized input with current persisted values. A valid no-op returns 200 with the current profile and performs no write or timestamp advance. An actual change advances `updated_at` without changing `created_at`. Reuse the canonical entity and table with no schema change.
- Gate `/profile` with the US-002 shared Bearer flow. On a successful same-account PATCH, update the profile and shared citizen name immediately from the server response. Prevent an older `/me` result from restoring the pre-save name. Discard profile results for superseded auth generations and preserve newer 401/403 decisions. On a definitive 401 or expiry, clear authentication and replace navigation with `/login`. On 403, retain the token, clear citizen access, show Access denied and hide profile content. On network or 5xx failures retain the token and expose the appropriate profile or verification retry state. A failed response cannot be shown as a successful save.
- Replace the dashboard Profile placeholder with a link. On the authenticated dashboard and profile routes, the green right-side header avatar is also an accessible Profile link. The summary and header use the first visible character of the first and last whitespace-separated name parts, uppercase where applicable, with one initial for a single-part name. Preserve the existing public headers.
- Keep the account ID internal to the API and application state. Display the membership month and year in the browser's local timezone. Present +91 as a visual prefix while keeping the editable mobile value and API value as ten digits. Use the owner-provided profile mockup for the single-column layout.
- Cancel restores the last fetched or saved form values, clears edit errors, and stays on `/profile` with no write. Disable duplicate saves and Cancel while a save is pending. Preserve the draft on validation, conflict, or transient failure and offer explicit retry for transient failure. Ordinary navigation away does not prompt. Associate field feedback, focus the first invalid field, and announce save success and errors. Keep the summary, editable fields, read-only details and actions usable by keyboard and assistive technology.

## Measurable acceptance criteria

| ID | Criterion |
| --- | --- |
| AC-001 | An authenticated citizen reaches `/profile` from the dashboard. Opening `/profile` without valid authentication follows US-002 and reveals no profile data. |
| AC-002 | GET returns 200, the approved message and exactly the six documented fields. The page shows read-only email, the citizen account label, local membership month and year, and +91 separately from the ten-digit mobile value. The account ID is absent from the UI. |
| AC-003 | On authenticated dashboard and profile routes, the right-side green avatar is an accessible Profile link. Header and summary show AS for Aarav Sharma and one initial for a single-part name. |
| AC-004 | Name-only, mobile-only, and combined valid PATCH requests return 200 with the approved message and persisted profile. Omitted values are preserved. A normalized no-op returns 200 without changing updated_at. |
| AC-005 | The UI offers editing only for name and mobile. The API atomically rejects attempted read-only, unknown, or duplicate fields with 400. |
| AC-006 | Invalid names and mobile numbers are handled by the UI and receive standardized 400 responses when submitted directly. Values at the approved registration length and format boundaries are tested. Invalid updates persist no changes. |
| AC-007 | Attempting to use another citizen's mobile number returns a standardized 409. Keeping the current citizen's own number does not produce a uniqueness conflict. |
| AC-008 | When two different citizens concurrently try to claim the same previously available number, at most one succeeds. The losing account keeps its existing data and the conflict follows the 409 convention. |
| AC-009 | Profile access cannot be redirected to another account. An actual change advances updated_at and preserves created_at. Concurrent same-account edits follow latest commit per submitted field while preserving omitted fields. |
| AC-010 | A successful PATCH immediately updates shared citizen state, header initials and the dashboard welcome for the same account. Older /me results cannot restore a pre-save name, and stale profile responses cannot override newer authorization. Login and /me contracts remain unchanged. |
| AC-011 | Loading, validation, save success, errors and retry are observable. Duplicate saves and Cancel are disabled while saving. Cancel restores saved values and stays on /profile without writing. Drafts survive eligible failures. Unexpected failures return the approved generic 500. |
| AC-012 | Missing, invalid or expired authentication returns 401 and insufficient permission returns 403. The browser clears auth and replaces navigation to /login on definitive 401 or expiry. On 403 it retains the token and hides citizen content. Network and 5xx failures retain the token and offer retry. Profile responses use no-store. |
| AC-013 | Representative desktop, tablet and mobile layouts remain usable without horizontal overflow. Keyboard interaction, labels, focus, feedback and read-only semantics are verified. |
| AC-014 | Isolated PostgreSQL and real Bearer HTTP integration tests verify GET/PATCH, authorization, redaction, timestamps and concurrent mobile uniqueness. Browser fixtures verify profile/auth states, header and welcome synchronization, responsive keyboard behavior, and existing route regressions. Applicable automated checks and builds pass. |

## Repository baseline and reuse

- US-001 and US-002 are recorded complete. The current canonical User entity includes mobile and timestamp fields, the repository supports identity lookup, and the V1 migration contains a unique phone constraint and update trigger.
- Current Bearer authorization is scoped to the existing auth endpoints. The current-user contract is intentionally smaller than the proposed profile response. The shared API client already attaches Bearer authentication for `/me`.
- The dashboard has a non-functional Profile placeholder, and the shared header has an action slot. The application already has form styles, registration validation conventions, shared auth state and Playwright coverage to build on. No dependency blocker was identified in the static review.

## Clarification record

All seven material gaps are resolved in the [gap registry](gap-registry.md). Verification uses synthetic accounts and isolated PostgreSQL for real Bearer HTTP integration, plus browser fixtures and applicable regression checks. A live browser-to-API round trip is optional.

## Out of scope

Password changes, password reset, email changes, OTP verification, profile photo uploads, account deletion, logout, complaint submission and administrator profile management.
