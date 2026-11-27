# US-002 — Citizen Login and JWT Authentication plan

**Stage** Plan complete  
**Inputs** [Clarified specification](spec.md), [12 resolved gaps](gap-registry.md), [CivicLens governance](../../constitution.md)

## Scope and prerequisites

Implement public citizen login, current-authentication verification, and the protected citizen dashboard placeholder using the canonical identity from US-001. US-001 is recorded complete and its migration, code, and tests are present. Preserve its registration API, security chain, client credential behavior, and independent registration budget. US-002 requires no database migration. Refresh, logout, revocation, administrator login, and functional complaint or profile features remain outside scope.

The repository contains a registration-only Spring Security chain, Argon2id encoder, direct-IP limiter, shared JSON client with `credentials: 'omit'`, Vite proxy, and shared UI. It has no JWT implementation, protected dashboard, or centralized frontend auth state. Confirm wrapper and declared Java target compatibility, resolution of JWT support through the existing dependency management, and availability of isolated PostgreSQL and a browser during Implement. No runtime blocker to planning was identified.

## Mandatory reuse assessment

| Capability | Existing component or file | Action | Justification and compatibility impact |
| --- | --- | --- | --- |
| Canonical identity | `User.java`, `Role.java`, and `V1__create_users.sql` | REUSE | Use the existing ID, role, and hash. Expose no additional entity fields through either API. Preserve the applied migration. |
| Credential lookup | `UserRepository.java` and its ID lookup/existence methods | EXTEND | Add normalized-email lookup and use the existing ID lookup for protected requests. Preserve registration existence checks. |
| Normalization and validation | `RegistrationInput.java` and frontend registration validation | EXTEND | Reuse compatible strict JSON and email normalization rules. Keep login password acceptance separate and preserve registration validation and messages. |
| Password verification | PasswordEncoder bean in `RegistrationSecurity.java` | REUSE | Verify existing Argon2id hashes and use an equivalent-cost synthetic hash for missing/ineligible accounts. Preserve enrollment hashing parameters. |
| Security integration | Spring Security config/web declarations in `backend/pom.xml` and `RegistrationSecurity.java` | EXTEND | Use the existing framework. Add compatible managed Bearer/JWT support only as needed. Keep the registration matcher, filters, and behavior intact. |
| JWT signing and claims | No existing JWT issuer, decoder, or configuration | CREATE | Add Identity-owned token issuance and validation with environment-provided signing configuration and explicit claims. |
| HTTP errors and cache headers | `common/ApiExceptionHandler.java` and registration mappings | EXTEND | Reuse the existing JSON error conventions. Scope new MVC and security/filter response mappings to US-002. |
| Login abuse protection | `RegistrationLimiter.java` and registration guard patterns | EXTEND | Reuse atomic rolling-window mechanics with a separately configured instance and a login-specific response. Preserve the registration instance, defaults, counter behavior, and 429. |
| API client and development origin | `frontend/src/services/api.ts`, `frontend/vite.config.ts` | EXTEND client, REUSE proxy | Add explicit protected-request Bearer attachment and GET support via the shared client. Keep registration credential-omitting and never attach a token to unapproved paths or origins. |
| Common page layout | `SiteHeader`, `AccountFrame`, shared colors, page margins and illustrations | REUSE | Use optional header slots and existing layout primitives. Preserve landing and registration UI, links and header positions. |
| Login route and dashboard | `App.tsx` route composition and login placeholder | EXTEND shell, CREATE feature views | Replace only the login placeholder, add a protected dashboard, and preserve the registration confirmation when it hands off to login. |
| Frontend auth state | No auth state or protected-route handling | CREATE | A single state owner handles token storage, current user, expiry, route gating and failure transitions. |
| Verification | Maven/JUnit, isolated PostgreSQL pattern, Playwright config and US-001 regression suites | EXTEND | Add JWT, authentication, limiter and browser integration coverage using existing tools and retain registration checks. |

## Backend and database

- Place login and current-user endpoints in Identity under `backend/src/main/java/com/example/backend/modules/identity/`. Use request/response DTOs and mapping so login returns only the documented token and citizen data fields and `/me` returns only citizen data. Reuse the canonical table without a migration or token persistence. Treat persisted citizens as active.
- Implement the login admission order as direct-IP limiter, strict JSON and input validation, normalized-email lookup, and one password verification attempt. Reject malformed/non-object JSON, duplicate keys, unknown fields, missing or wrong types, invalid email and password beyond 128 Unicode code points under the specified envelopes. Verify nonempty passwords exactly as submitted even if short or containing spaces. Use a precomputed synthetic equivalent-cost Argon2id hash for missing or ineligible users, one comparable verification per admitted well-formed attempt, and the same credential 401 for nonexistent, ineligible or wrong-password accounts. Issue a JWT only for a successfully verified CITIZEN.
- Extend or extract the existing rolling limiter mechanics only as needed for a separate configurable login budget. Default to five attempts per direct IP over a rolling 15 minutes on one backend instance. Count all login POST attempts, including over-limit attempts. Ignore forwarded headers, enforce admission before parsing/lookup/hashing, and round up `Retry-After` seconds. Preserve separate registration state and scope route matching consistently with MVC.
- Add auth configuration under the existing security/configuration ownership. Fail startup when the required environment secret, issuer or audience is missing or invalid. Pin HS256. Require at least 32 decoded cryptographically random secret bytes, and validate issuer, audience, positive canonical decimal string subject, recognized role code, numeric `iat` and `exp`, and token signature. Use a fixed 30-minute lifetime. Reject at or after expiration, allow at most 30 seconds of future issuance skew, and require expiration after issuance within the configured lifetime. Use an injectable clock in verification. Do not log configuration values.
- Match US-002 API paths explicitly in Spring Security. Use stateless session management and extract credentials only from `Authorization: Bearer <token>`. Keep login public and require authentication for `GET /api/v1/auth/me`. Scope any CSRF exemption to stateless Bearer-only endpoints without automatic authentication credentials. Keep CORS closed to unapproved browser origins and accept legitimate clients without Origin. Use localhost HTTP through Vite in development and same-origin HTTPS in production. Preserve registration matching and unrelated routes. Introduce no authentication cookies, Set-Cookie, CSRF bootstrap or renewal.
- After cryptographic verification, resolve the subject through the canonical repository and enforce current role, claim consistency, and route permission. Unknown/malformed claims, invalid tokens and missing accounts return the approved 401. A valid recognized identity without citizen access, including a role mismatch after change, receives the approved 403. Enforce the authorization server-side even if the frontend guard is bypassed.
- Ensure `Cache-Control: no-store` on every login and `/me` response, including errors generated before a controller. Preserve all supplied 200/400/401/403/415/429/500 envelopes where applicable. Only login HTTP 200 contains `accessToken`, `tokenType: "Bearer"`, and `expiresIn: 1800`. Suppress credentials, raw JWTs, signing secrets, Authorization values and validation internals in errors and application/request logs. Keep auth DTOs and security errors out of verbose value logging.

## Frontend and API integration

- In the Identity frontend feature, add the accessible login page using the established design, shared account frame, branding, illustrations and header. Include the approved fields, password visibility, Home and Sign Up, loading/submission guard, validation, API errors and Retry-After feedback. Preserve the registration-to-login handoff and keep its success feedback visible at login.
- Extend `frontend/src/services/api.ts` with opt-in Bearer attachment for protected same-origin API calls. Keep public requests credential-omitting and issue no token attachment to login or registration. On successful login store the access token in `sessionStorage` only, hold citizen state centrally, and navigate to `/dashboard`. Keep the token out of URLs, navigation state, localStorage and logs. Render untrusted user data as text and avoid raw HTML insertion.
- Keep `/`, `/register`, and `/login` public and gate `/dashboard`. On startup with a stored token, call `/me` before exposing protected content. Reverify on window focus. Decode `exp` only to schedule local expiry, with no extra response fields or interval polling. Redirect an authenticated citizen from login to dashboard. Use no configurable return destination.
- On local expiry or a definitive protected 401, remove the token, clear auth state and replace navigation with `/login` where applicable. On 403, show Access denied and clear citizen authorization while retaining the token. On network/5xx failure retain the token, withhold unverified content and offer retry. Tie asynchronous checks to the token or request generation so stale responses or timers cannot overwrite a newer login.
- Put the personalized welcome and basic navigation in the protected dashboard. Clearly label complaint reporting, complaint tracking, and profile placeholders as non-functional. Keep the shared header position and page margins stable across routes.

## Verification strategy

| Criteria | Planned verification |
| --- | --- |
| AC-001–AC-007 | Test canonical lookup, strict payload handling, long/unchanged password behavior, existing hashes, exact responses and token issuance only on valid citizen login. Verify generic mismatch/nonexistent/ineligible 401 parity and equivalent encoder work. Include the 415 and login 500 cases. |
| AC-008–AC-013 | Use test-only keys, controlled clocks and citizen/non-citizen fixtures. Check algorithm pinning, required claim values and types, configured issuer/audience, time boundaries, missing/malformed/tampered/expired credentials, role change and missing subject. Verify 401/403 distinction, generic /me 500, protected success and legitimate requests without Origin. |
| AC-014–AC-017 | Run browser tests for login and dashboard redirects, restoration through /me before content renders, Bearer headers, sessionStorage, focus revalidation, timer expiry, definitive 401, 403 and retry behavior. Check accessibility, loading, duplicate-submit prevention and 429 feedback. |
| AC-018, AC-021 | Test rolling windows, ignored forwarded headers, independent IP/login/registration budgets, rounded Retry-After and concurrent admission. Verify over-limit requests skip parser, lookup and hashing. |
| AC-019–AC-020 | Verify no-store on success and error paths, no Set-Cookie, no credential disclosure in responses or logs beyond approved login JSON, and no raw JWT in persistence. Re-run US-001 backend, landing and registration browser regressions. |
| AC-022 | Run automated tests and applicable builds and lint. Run a live browser/API smoke check via the localhost HTTP Vite proxy with isolated PostgreSQL. Record actual outcomes and any unverified criteria during Implement. |

## Sequencing and documentation

1. Confirm toolchain, isolated PostgreSQL, access to the existing login design, and dependency compatibility. Establish fixtures and deterministic clocks without using production data or secrets.
2. Extend canonical lookup and inputs, then implement login and issuance with focused tests. Integrate the separate limiter and validate failure-before-work and concurrency behavior.
3. Wire stateless Bearer verification and current-role authorization. Verify exact error envelopes, no-store, and registration compatibility.
4. Develop the login and dashboard UI and auth-state transitions against approved contract fixtures in parallel where safe. Integrate against the real API once backend behavior is ready.
5. Run backend, browser and regression checks. Document configuration inputs by name, localhost/production transport, token handling, limiter defaults and single-instance/restart/shared-IP limits. Record test evidence, acceptance coverage and diff scope.

No application build or runtime test was executed in Plan. Tasks requires an explicit request.
