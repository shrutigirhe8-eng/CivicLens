# US-002 — Citizen Login and JWT Authentication

| Attribute | Value |
| --- | --- |
| Module | Identity |
| Priority | P0 |
| Dependency | [US-001 — Citizen Registration](../US-001-citizen-registration/spec.md) |
| Actor | Registered citizen |
| Scope | Backend, frontend and security |
| Stage | Clarify complete. All 12 material gaps resolved. |

As a registered citizen, I want to securely log in to my CivicLens account using my credentials so that I can access my dashboard and authenticated civic services without repeatedly entering my credentials.

## Scenarios

- A registered citizen opens the public login page, submits valid credentials, and reaches the protected citizen dashboard with a personalized welcome.
- Invalid form input receives field feedback. Direct API calls are independently validated. A nonexistent account and an incorrect password produce the same generic 401 and issue no token. Requests exceeding the approved login attempt budget produce 429.
- A citizen with valid authentication reloads the dashboard. The frontend verifies authentication through the current-user endpoint and restores state. Missing or expired authentication leads to login, with stale frontend state cleared when authentication is invalid.
- Protected APIs reject missing, expired, invalid or tampered authentication. Valid authentication with insufficient permission receives 403.

## Functional requirements

| ID | Requirement |
| --- | --- |
| FR-001 | Allow unauthenticated citizens to access the login page. |
| FR-002 | Allow citizens to log in using email and password. |
| FR-003 | Validate login inputs on both frontend and backend. |
| FR-004 | Retrieve the existing citizen using the canonical identity model and users table from US-001. |
| FR-005 | Verify passwords using the existing password encoder. |
| FR-006 | Reject invalid credentials using a generic message that does not distinguish nonexistent accounts from incorrect passwords. |
| FR-007 | Generate a signed JWT after successful authentication. |
| FR-008 | Include user identity, role, issuance and expiration claims in the JWT. |
| FR-009 | Return the access token only in successful login JSON, store it in frontend `sessionStorage`, and transport it through the shared API client as `Authorization: Bearer <token>`. |
| FR-010 | Configure stateless Spring Security to authenticate protected API requests only from the Bearer authorization header and validate JWT signature, expiration and required claims. |
| FR-011 | Reject missing, invalid, expired or tampered tokens. |
| FR-012 | Enforce role-based authorization on the backend. |
| FR-013 | Maintain centralized frontend authentication state. |
| FR-014 | Redirect authenticated citizens to the citizen dashboard. |
| FR-015 | Prevent unauthenticated access to protected frontend routes. |
| FR-016 | Restore authentication state after browser refresh while authentication remains valid. |
| FR-017 | Clear stored token and frontend state on definitive authentication failure or expiration and redirect to login where applicable. Retain the token on HTTP 403 or transient network/server failure. |
| FR-018 | Protect the login endpoint against repeated authentication abuse. |
| FR-019 | Never expose passwords, password hashes, or signing secrets. The successful login response is the only permitted API response containing the raw JWT. Keep raw JWTs out of logs and the database. |
| FR-020 | Preserve existing registration functionality and API contracts. |

## API contracts

### API 1 — Citizen login

`POST /api/v1/auth/login` is public and accepts `application/json`. All responses include `Cache-Control: no-store`. The endpoint does not create a server session or send `Set-Cookie`.

#### Request

```json
{
  "email": "aarav@example.com",
  "password": "Example@123"
}
```

#### HTTP 200 — Success

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "accessToken": "<signed JWT>",
    "tokenType": "Bearer",
    "expiresIn": 1800,
    "id": 1,
    "fullName": "Aarav Sharma",
    "email": "aarav@example.com",
    "role": "CITIZEN"
  }
}
```

The success payload includes the Bearer access token and its lifetime in seconds. Failed requests issue no token.

#### HTTP 401 — Invalid credentials

```json
{
  "success": false,
  "message": "Invalid email or password"
}
```

Use the same response for a nonexistent email and an incorrect password.

#### HTTP 400 — Validation failure

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": {
    "email": "Invalid email address",
    "password": "Password is required"
  }
}
```

#### HTTP 415 — Unsupported media type

```json
{
  "success": false,
  "message": "Unsupported media type"
}
```

#### HTTP 429 — Too many attempts

Include `Retry-After` in seconds.

```json
{
  "success": false,
  "message": "Too many login attempts. Please try again later."
}
```

#### HTTP 500 — Unexpected failure

```json
{
  "success": false,
  "message": "An unexpected error occurred"
}
```

### API 2 — Current authentication verification

`GET /api/v1/auth/me` requires `Authorization: Bearer <accessToken>`. All responses include `Cache-Control: no-store`. It supports verification and frontend state restoration. The response contains user data only. Full profile management is outside scope.

#### HTTP 200 — Success

```json
{
  "success": true,
  "message": "Authenticated user retrieved successfully",
  "data": {
    "id": 1,
    "fullName": "Aarav Sharma",
    "email": "aarav@example.com",
    "role": "CITIZEN"
  }
}
```

#### HTTP 401 — Missing, expired or invalid authentication

```json
{
  "success": false,
  "message": "Authentication required"
}
```

#### HTTP 403 — Insufficient permissions

```json
{
  "success": false,
  "message": "Access denied"
}
```

#### HTTP 500 — Unexpected failure

```json
{
  "success": false,
  "message": "An unexpected error occurred"
}
```

## Validation and persistence

Require email and password on the frontend and backend. Validate email format and apply the US-001 convention of outer whitespace trimming, ASCII format validation up to 254 characters, and full-address lowercasing for lookup without removing dots or plus tags. Accept a nonempty password of at most 128 Unicode code points and verify it unchanged with the existing Argon2id encoder. Short or space-containing passwords within that bound reach credential verification and receive the generic 401 on mismatch. Reject missing, null or non-string fields with 400. Reject malformed or non-object JSON, duplicate keys, and unexpected fields with the 400 envelope and a generic `errors.request`. Preserve the supplied messages and return one stable message per invalid field. Unsupported login media types return the generic 415.

Reuse the canonical PostgreSQL `users` table, existing identity entity, repository, roles, and password hashes. No duplicate user or login table and no JWT or refresh-token storage tables. Treat persisted citizens as active and use the current role. No schema changes are approved.

## JWT and security

Use Spring Security in STATELESS mode. For protected APIs, authenticate only from the Authorization Bearer header. Do not use authentication cookies, send Set-Cookie, or introduce CSRF bootstrap or renewal. Limit any CSRF exemption to strictly stateless Bearer-only API endpoints that accept no automatically transmitted authentication credentials. Preserve the registration security chain and its credential behavior. Keep API CORS closed to unapproved browser origins. Legitimate Bearer clients need no browser Origin header. Local development uses HTTP on localhost via the existing Vite same-origin API proxy. Production requires same-origin HTTPS.

Use an access token only. Pin HS256 and require a secret with at least 32 cryptographically random bytes after decoding from environment-provided configuration. Require the deployment-configured issuer and audience, a canonical positive decimal user ID string as subject, a known role code, and numeric issuance and expiration claims. Validate the signature and required claims. Fail startup on missing or invalid required signing or issuer/audience configuration. Issue tokens for 30 minutes. Reject at or after expiration, reject issuance more than 30 seconds in the future, and require expiration after issuance and within the configured lifetime.

Issue tokens only to CITIZEN accounts. Missing, ineligible or wrong-password accounts use the same generic login 401. For each well-formed, admitted credential attempt, perform one equivalent Argon2id verification, using a precomputed synthetic hash of equivalent cost for missing or ineligible accounts. For protected requests, verify the subject exists and check the current role against the token and route permission. Return 401 for a missing account or invalid token, including malformed or unknown role claims. Return 403 with the generic Access denied envelope for a valid recognized identity without citizen permission, including a role mismatch after a change.

Apply a separate, configurable, in-memory login budget of five login POST attempts per direct client IP in a rolling 15-minute window on a single backend instance. Count every attempt, including already throttled requests. Ignore forwarded IP headers and check the budget before parsing or credential lookup and hashing. Return the approved 429 with Retry-After rounded up to seconds. Capacity recovers as entries age out. Document shared IP limits and that restarts reset state. Concurrent requests must not bypass admission. Registration has an independent budget.

Never store or log plaintext passwords or signing secrets. Protect logs and error details from raw JWTs, including Authorization headers, and keep raw JWTs out of the database. The owner accepts the residual XSS token-theft risk of sessionStorage. Apply XSS mitigation, including rendering untrusted text as text and avoiding unsafe HTML injection. Keep refresh tokens, explicit logout, and server-side revocation out of scope.

## Frontend

Preserve the existing landing and registration pages, green-and-white theme, illustrations, typography, shared header and page margins. Reuse existing UI components, API communication and Identity services where appropriate. Provide a responsive, accessible login page with CivicLens branding, a Welcome back heading, email address and password inputs, password visibility, a Login button, Sign Up and Home navigation, field validation, loading, and error feedback. Prevent duplicate submissions during login.

| Route | Access and purpose |
| --- | --- |
| `/` | Public landing page. |
| `/register` | Existing public registration page. |
| `/login` | Public login page. |
| `/dashboard` | Protected citizen dashboard placeholder. |

Reuse the established login design, shared branding, header, account frame, civic illustrations and page margins. Provide validation, loading, API error and Retry-After feedback. The dashboard includes a personalized welcome, basic navigation, and clearly labeled non-functional placeholders for complaint reporting, complaint tracking and profile. Use no fabricated data and implement no future story functionality.

Centralize frontend authentication state and attach the stored JWT through the existing API client. Restore authentication through /api/v1/auth/me with the sessionStorage token before displaying protected content. Use the JWT exp claim for frontend expiry scheduling only. Backend verification remains authoritative. Reverify on window focus and handle definitive protected API 401 responses. On definitive 401 or expiry, clear the token and authentication state and replace navigation to /login where applicable. On 403, show Access denied and clear citizen authorization state while retaining the token. On network or 5xx failure, retain the token, withhold unverified protected content and offer retry. Redirect authenticated citizens from /login to /dashboard. Use no periodic polling, extra expiry fields or configurable return destination.

## Acceptance criteria

| ID | Criterion |
| --- | --- |
| AC-001 | Valid credentials return HTTP 200 with citizen data, accessToken, tokenType of Bearer and expiresIn of 1800. No authentication cookie or Set-Cookie is issued. |
| AC-002 | Incorrect password returns HTTP 401. |
| AC-003 | Nonexistent email returns the same generic HTTP 401 response. |
| AC-004 | Invalid email format returns HTTP 400. |
| AC-005 | Missing credentials return HTTP 400. |
| AC-006 | Successful authentication produces a signed HS256 JWT delivered only in the approved login JSON payload. |
| AC-007 | Failed authentication issues no JWT. |
| AC-008 | The JWT carries the approved subject, role, issuer, audience, iat and exp claims. Invalid or missing required claims are rejected. |
| AC-009 | A valid Authorization Bearer token grants access to authorized protected APIs after current account and role checks. The token can be sent by legitimate clients without an Origin header. |
| AC-010 | Missing authentication returns HTTP 401. |
| AC-011 | Expired JWT returns HTTP 401. |
| AC-012 | Tampered JWT returns HTTP 401. |
| AC-013 | Insufficient role permissions, including a role change that removes the required authorization, return HTTP 403 and the generic Access denied envelope. |
| AC-014 | Successful frontend login redirects to the dashboard. |
| AC-015 | Unauthenticated dashboard access redirects to login. |
| AC-016 | Refresh restores valid authentication from sessionStorage through the Bearer-authenticated /me endpoint before protected content appears. |
| AC-017 | Expiry or a definitive protected 401 removes the token, clears auth state and redirects to login as applicable. HTTP 403 clears citizen access while preserving the token. Network and 5xx failures preserve the token and offer retry without revealing unverified protected content. |
| AC-018 | Exceeding the approved per-IP login budget returns the exact HTTP 429 body and Retry-After before credential verification. |
| AC-019 | Responses and logs do not expose passwords, hashes, signing secrets or validation internals. Raw JWTs appear in API responses only on successful login, never in logs or database persistence. All login and /me responses use Cache-Control: no-store. |
| AC-020 | Existing citizen registration continues to work with its original security behavior, independent rate limit and API contracts. |
| AC-021 | Concurrent login attempts cannot bypass the separate approved direct-IP rate limit. |
| AC-022 | Required automated tests, applicable builds, and localhost HTTP browser/API checks pass. Production requires HTTPS. |

## Out of scope

Refresh tokens, explicit logout and token revocation, password reset, OTP and multi-factor authentication, social login, administrator login, full citizen profile management, complaint submission and tracking, and AI functionality.

## US-001 dependency and reuse findings

- The [tracker](../story-index.md) records US-001 Implement complete and all 20 criteria verified. The [implementation evidence](../../docs/codex-evidence/US-001/implement.md) records all 11 tasks and successful isolated PostgreSQL, backend, and browser verification. US-001 source, its V1 migration, and the registration tests are present. No outstanding story dependency blocker was found. Live accounts, schema, and build status were not reverified during Specify.
- The Identity module already has the canonical User entity, UserRepository, Role values, and Argon2id encoder. The repository currently has existence checks and no email lookup returning a user. V1 stores a constrained role and no account status column. Registration treats creation as active.
- The existing Spring Security chain is matched to the registration POST. Its in-memory direct-IP limiter and configuration cover registration only. Shared exception handling includes registration-specific cases. Login and current-user security, response handling and throttling must preserve existing behavior.
- The frontend has a shared SiteHeader, AccountFrame, color tokens, landing and registration pages, and a login placeholder. The shared POST client explicitly omits credentials. No dashboard or centralized auth state is present. Extend it for the approved Bearer header while preserving existing registration behavior.

## Verification scope

Reuse isolated PostgreSQL, backend tests and Playwright. Run a real browser/API smoke test through the localhost HTTP Vite proxy. Use test-only signing keys, controllable clocks and seeded citizen and non-citizen fixtures. Verify Bearer authentication, sessionStorage, refresh and expiry, missing and tampered tokens, invalid claims, 401/403 separation, role changes, concurrency, redaction, and US-001 regressions. Cover all applicable acceptance criteria.

## Clarification record

All 12 material gaps are resolved in the [gap registry](gap-registry.md). The specification incorporates the approved Bearer-only, stateless authentication decisions.
