# US-001 — Citizen Registration

| Attribute | Value |
| --- | --- |
| Module | Identity |
| Priority | P0 |
| Dependencies | None |
| Actor | Unregistered citizen |
| Scope | Backend, frontend, and database |
| Stage | Clarify complete. All 16 gaps resolved. |

As an unregistered citizen, I want to create an account on CivicLens using my personal details and credentials so that I can access civic services, report complaints and track their resolution.

## Scenarios

- An unauthenticated citizen opens the registration page, completes the form, and submits valid details. CivicLens creates a citizen account, displays success, and navigates to a login page or a non-functional login placeholder.
- Invalid form input, including a confirmation mismatch, prevents submission and shows field-level feedback. The API independently validates requests, including those sent outside the UI.
- An existing email or mobile number prevents registration. The UI shows the relevant error. Concurrent duplicate attempts cannot create duplicate accounts.
- A request that attempts to control role assignment cannot grant administrative privileges. Successful public registration assigns `CITIZEN`.
- An unexpected API failure returns the specified generic error and the UI displays appropriate error feedback.

## Functional requirements

| ID | Requirement |
| --- | --- |
| FR-001 | Citizens can access the registration page without authentication. |
| FR-002 | Citizens must provide their full name, email, mobile number, and password. |
| FR-003 | The frontend validates registration input. |
| FR-004 | The backend independently validates submitted data. |
| FR-005 | Prevent registration with an existing email address. |
| FR-006 | Prevent registration with an existing mobile number. |
| FR-007 | Securely hash passwords before storing them. |
| FR-008 | Automatically assign `CITIZEN` to newly registered citizens. |
| FR-009 | Prevent citizens from assigning themselves administrative privileges. |
| FR-010 | Persist valid citizen information in PostgreSQL. |
| FR-011 | Return the specified success response after registration. |
| FR-012 | Return the specified error responses for failed registration. |
| FR-013 | Display a success message and navigate to the login page or a non-functional login placeholder after successful registration. |
| FR-014 | Never expose passwords or password hashes in API responses. |
| FR-015 | Throttle public registration in the application under the approved policy below, before password hashing or database work. |

## API contract

`POST /api/v1/auth/register` accepts `application/json` and requires no authentication. `confirmPassword` is frontend-only. The backend controls the assigned role.

Accept only the four declared JSON fields. Reject extra fields, including `role` and `confirmPassword`, with HTTP 400 and a generic `errors.request` message. Do not echo raw keys or values. Reject type coercion. For malformed, empty, or non-object JSON and duplicate JSON keys, use the HTTP 400 validation envelope with `errors.request`. For field validation, return one stable error per invalid field, prioritizing required, then type, then format or length. Preserve the supplied email and minimum-password messages. Use a global exception handler for API exception mapping.

Return HTTP 415 for unsupported media types with `success: false` and a generic message. After successful validation, return the matching 409 for duplicate identifiers. If both conflicts are visible, prefer email even when they match different accounts. For a uniqueness race, apply the same rule to committed conflicts observable after rollback. A failed write must leave no partial account.

### Request

```json
{
  "fullName": "Aarav Sharma",
  "email": "aarav@example.com",
  "phoneNumber": "9876543210",
  "password": "Example@123"
}
```

### HTTP 201 — Success

```json
{
  "success": true,
  "message": "Citizen registered successfully",
  "data": {
    "id": 1,
    "fullName": "Aarav Sharma",
    "email": "aarav@example.com",
    "phoneNumber": "9876543210",
    "role": "CITIZEN"
  }
}
```

### HTTP 400 — Validation failure

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": {
    "email": "Invalid email address",
    "password": "Password must contain at least 8 characters"
  }
}
```

### HTTP 409 — Duplicate email

```json
{
  "success": false,
  "message": "An account with this email already exists"
}
```

### HTTP 409 — Duplicate mobile number

```json
{
  "success": false,
  "message": "An account with this mobile number already exists"
}
```

### HTTP 500 — Unexpected failure

```json
{
  "success": false,
  "message": "An unexpected error occurred"
}
```

### HTTP 429 — Too Many Requests

Include `Retry-After` in seconds. Return this JSON body:

```json
{
  "success": false,
  "message": "Too many registration attempts. Please try again later."
}
```

## Validation and security

| Field | Rule |
| --- | --- |
| `fullName` | Required and nonblank. Trim outer whitespace, preserve internal spacing and Unicode, reject control characters, and require 2–100 Unicode code points after trimming. |
| `email` | Required. Trim outer whitespace, validate ASCII email format with a 254-character maximum, and lowercase the entire value for comparison, storage, and response. Preserve dots and plus tags. Enforce uniqueness. |
| `phoneNumber` | Required. After outer trimming, require ten ASCII digits starting with 6–9. Reject country codes, internal separators, and other digits. Store and return the ten digits. Enforce uniqueness. |
| `password` | Required. Accept 8–128 Unicode code points and reject spaces. Preserve the exact accepted string with no trimming or additional composition rules. Hash the full input with Argon2id, per-password salts, and self-describing encoded hashes. |
| `confirmPassword` | Required on the frontend and must match the exact password string. Exclude from the API request. |
| `role` | Assigned by the backend as `CITIZEN`. Client input cannot control it. |

Apply the approved constitution's backend validation and sensitive-data safeguards. Keep plaintext passwords out of persistence and logs, and keep both passwords and hashes out of all API responses.

Use same-origin browser requests in production and a same-origin development proxy. Explicitly allow anonymous registration POSTs in Spring Security. Scope any CSRF exemption to the credentialless JSON registration endpoint. Preserve security behavior on unrelated routes. Further authentication is deferred to user story 2.

### Registration throttling

Allow at most five registration attempts per direct client IP in a rolling 15-minute window. Count successful and unsuccessful attempts. Apply the check before hashing or database operations. Externalize the limit and window through configuration. Use one backend instance with in-memory state and no trusted proxy. Ignore forwarded IP headers. Preserve both existing HTTP 409 contracts, with the residual account enumeration risk accepted for the initial MVP. Redis and additional infrastructure are outside scope.

Document that restarts clear the counters, multiple replicas would have independent counters, and users sharing a client IP also share the limit.

## Persistence

Use a canonical PostgreSQL `users` table managed through Flyway migrations. Citizen and administrator identity information belongs in the same canonical table. Proposed fields are `id`, `full_name`, `email`, `phone_number`, `password_hash`, `role`, `created_at`, and `updated_at`. The API proposes a numeric identifier. Preserve email and mobile uniqueness even during concurrent registration.

For a fresh schema, use the listed columns with a non-null database-generated `BIGINT` identity primary key and expose the ID as a JSON number. Verify and reuse a compatible canonical table if present. An incompatible existing table requires an explicit migration decision. Require the listed fields and independent database uniqueness constraints on the canonical email and phone number. Store a constrained role code and set it server-side to `CITIZEN`. Successful creation represents an active account with no separate status column. The database sets both timezone-aware timestamps to the same creation instant and maintains `updated_at` on later writes. Timestamps stay out of the registration response.

## Frontend

Provide a responsive, accessible public registration page with CivicLens branding, full name, email, mobile number, password, and confirm password inputs, password visibility controls, a **Create account** button, and login navigation. Show field-level validation, a loading state during submission, and success and error feedback. Prevent duplicate submissions while a request is in progress. After success, display confirmation and navigate to login or the non-functional login placeholder. Login functionality is outside scope.

Use a CivicLens text wordmark on `/register`. The login link and successful submission navigate to the non-functional `/login` placeholder. Clear passwords before navigation and display and announce success at the destination via transient navigation state. Map field validation and duplicate responses to their fields. Present request-level, unexpected, and network failures at form level. Verify keyboard use, programmatic labels, visible focus, associated errors, announced feedback, and narrow-screen reflow without horizontal scrolling. Remaining login work is deferred to user story 2.

## Architecture and repository findings

Follow the constitution's feature-oriented modular monolith. Registration belongs to Identity. Separate controller, DTO, entity, mapper, service, repository, exception, and enum responsibilities where applicable. Use centralized, reusable frontend API communication. Inspect and reuse compatible existing infrastructure and introduce only needed packages and components.

- The backend has a Spring Boot entry point under `com.example.backend` and a context smoke test. The POM declares Web MVC, Bean Validation, JPA, Flyway, and PostgreSQL support. Spring Security is absent from the POM. No registration API, identity module, or canonical user model was found in source.
- The local Flyway directory is empty and Hibernate is set to validate the schema. This was a static inspection. The live PostgreSQL schema and migration history remain unverified.
- The frontend has a React and TypeScript entry point, Vite scaffold, and build and lint scripts. No registration or login route, reusable form components, API client, or frontend test script was found. The entry point and toolchain are available to reuse.
- The story tracker was empty before Specify. No prior story prerequisite was identified.

## Acceptance criteria

| ID | Criterion |
| --- | --- |
| AC-001 | Valid registration returns HTTP 201. |
| AC-002 | Duplicate email registration returns HTTP 409. |
| AC-003 | Duplicate mobile number registration returns HTTP 409. |
| AC-004 | Invalid email returns HTTP 400. |
| AC-005 | Invalid mobile number returns HTTP 400. |
| AC-006 | Missing required fields return HTTP 400. |
| AC-007 | A password shorter than 8 characters returns HTTP 400. |
| AC-008 | Mismatched passwords prevent frontend submission. |
| AC-009 | Stored passwords are securely hashed. |
| AC-010 | Registered users receive the `CITIZEN` role. |
| AC-011 | Registration cannot grant administrative privileges. |
| AC-012 | API responses never expose passwords or password hashes. |
| AC-013 | Registration is accessible without authentication. |
| AC-014 | Successful frontend registration displays success and navigates to the login page or placeholder. |
| AC-015 | Failed frontend registration displays appropriate errors. |
| AC-016 | Concurrent duplicate registration cannot create duplicate accounts. |
| AC-017 | Required automated tests and applicable builds pass before the story is marked complete. |
| AC-018 | Successful and unsuccessful attempts both count toward the default five per direct IP in any rolling 15-minute window. An excess request returns the exact HTTP 429 body and `Retry-After` in seconds before hashing or database work. Capacity returns as attempts age out of the window. |
| AC-019 | Distinct direct IPs have independent budgets. Spoofed forwarded IP headers do not change the budget. Configuration overrides for limit and window take effect. Requests admitted by the limiter still return the existing 409 contracts when applicable. |
| AC-020 | The frontend displays the throttling message at form level. Documentation describes restart, replica, and shared-IP limitations. |

### Clarified verification

- For AC-001–AC-012 and AC-016, exercise the supplied API contracts and the clarified validation boundaries, extra-field rejection, malformed payloads, media types, hashing, role assignment, canonical persistence and timestamps, both duplicate checks, and duplicate races for each unique key. Use isolated disposable PostgreSQL managed by the test setup where a container runtime is available.
- For AC-013–AC-015, verify anonymous same-origin access, frontend interactions and accessibility, field and form feedback, and success navigation. Include an automated browser-to-API successful-registration smoke check. AC-017 continues to require applicable builds and automated verification.

## Out of scope

Citizen login, JWT issuance, refresh and logout, email or mobile OTP verification, password reset, administrator registration, profile management, complaint management, address and location management, and AI functionality.

## Clarification record

All 16 material gaps are resolved in the [gap registry](gap-registry.md). The HTTP 429 contract and FR-015 and AC-018–AC-020 capture the approved GAP-016 policy.
