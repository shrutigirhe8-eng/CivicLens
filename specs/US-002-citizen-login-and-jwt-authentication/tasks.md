# US-002 — Citizen Login and JWT Authentication tasks

**Stage** Implementation complete and verified.  
**Inputs** [Clarified specification](spec.md), [Plan and reuse assessment](plan.md), [resolved gap registry](gap-registry.md)

The story reuses the canonical users table. See the [Implement evidence](../../docs/codex-evidence/US-002/implement.md) for actual results.

## T-01 — Establish safe implementation and test prerequisites

- [x] **Verified**
- **Traceability** FR-020, AC-020, AC-022
- **Module** Build and verification
- **Expected touchpoints** Maven wrapper, POM, frontend manifest, isolated PostgreSQL and Playwright configuration
- **Dependencies** None
- **Action** Confirm dependency resolution and Java target, isolated PostgreSQL, browser/Vite readiness, and the existing login design baseline. Inspect US-001 schema and verification assets. Use test-only keys and an isolated datasource for any startup or migration checks.
- **Verification** Record actual versions and isolated test readiness. Confirm the existing users schema and no US-002 migration. Record and surface any blocking incompatibility before dependent work.

## T-02 — Implement login input and canonical credential verification

- [x] **Verified**
- **Traceability** FR-002–FR-006, FR-019–FR-020, AC-002–AC-005, AC-007
- **Module** Identity
- **Expected touchpoints** Registration input conventions, Login input DTO and parser, UserRepository, existing PasswordEncoder, credential service and tests
- **Dependencies** T-01
- **Action** Extend canonical email lookup. Reuse normalization and strict decoding where compatible with registration. Validate email and a nonempty password of at most 128 Unicode code points, verify it unchanged, and perform one equivalent Argon2id check for a valid admitted input using a synthetic hash where necessary. Issue no token from this credential step.
- **Verification** Verify canonical lookup, exact unmodified password handling, strict fields and JSON, and equal password verification work for wrong-password, missing-user and ineligible cases. Verify only a matching CITIZEN becomes eligible.

## T-03 — Configure and test HS256 JWT issuance and validation

- [x] **Verified**
- **Traceability** FR-007–FR-011, FR-019, AC-006–AC-008, AC-011–AC-012
- **Module** Identity and security
- **Expected touchpoints** POM if justified, environment-backed auth configuration, JWT issuer/decoder, clock and tests
- **Dependencies** T-01
- **Action** Use Spring Security-compatible managed JWT dependencies where needed. Validate required environment configuration at startup without printing it. Pin HS256, require at least 32 decoded cryptographically random bytes, configured issuer/audience, canonical positive decimal subject, known role and numeric iat/exp. Use the fixed 30-minute lifetime and approved time boundaries.
- **Verification** Exercise startup rejection, signature and algorithm checks, required claims and types, issuer and audience, malformed roles/subjects, exp after iat and within lifetime, exact expiry rejection and future issuance skew with test keys and a controlled clock.

## T-04 — Add independent login admission throttling

- [x] **Verified**
- **Traceability** FR-018, FR-020, AC-018, AC-020–AC-021
- **Module** Identity request boundary and security
- **Expected touchpoints** RegistrationLimiter mechanics, login limiter instance/filter, configuration, clock and concurrency tests
- **Dependencies** T-01
- **Action** Reuse atomic rolling-window mechanics with independent login state and configurable defaults of five direct-IP POST attempts per rolling 15 minutes. Count every attempt, including throttled requests, ignore forwarded headers, and calculate rounded-up Retry-After. Prepare early rejection before parsing, lookup or hashing.
- **Verification** Test controlled-clock recovery, independent addresses and registration/login budgets, ignored forwarding headers, configuration overrides and concurrent admission. Verify the exact 429 envelope and integer Retry-After in the request guard.

## T-05 — Expose the login API and protect current-authentication verification

- [x] **Verified**
- **Traceability** FR-004–FR-012, FR-018–FR-020, AC-001–AC-013, AC-018–AC-020
- **Module** Identity API, common errors and security
- **Expected touchpoints** Login and current-user controllers, DTOs and mappers, shared exception handling, scoped security chain and integration tests
- **Dependencies** T-02, T-03, T-04
- **Action** Expose public POST /api/v1/auth/login and protected GET /api/v1/auth/me. Use stateless Authorization Bearer extraction and canonical ID/current-role checks. Preserve registration matching and unrelated routes. Limit CSRF exemptions to the approved stateless API scope, close CORS to unapproved origins and accept legitimate callers without Origin. Attach no-store to all auth responses, including early errors.
- **Verification** Verify exact 200/400/401/403/415/429/500 envelopes where applicable, login token JSON only on 200, no auth cookies, current role changes and missing accounts, invalid token rejection, no-store, no sensitive logging and no credential work after 429. Check registration, including security behavior and its separate rate limit.

## T-06 — Extend the shared frontend API client for Bearer requests

- [x] **Verified**
- **Traceability** FR-009–FR-010, FR-013, FR-019–FR-020, AC-009, AC-016, AC-019–AC-020
- **Module** Frontend shared API and Identity
- **Expected touchpoints** src/services/api.ts, Identity login/current-user contract types and contract fixtures
- **Dependencies** Clarified specification. No backend implementation dependency.
- **Action** Add explicit protected same-origin Bearer attachment and GET support. Use the existing credential-omitting path for public requests. Keep JWTs out of URLs, error details, navigation state and logs.
- **Verification** Use fixtures to assert header attachment for /me, no token on public login/registration, unchanged registration payload behavior and correct parsing of success, validation, throttling and failure outcomes.

## T-07 — Build the login view and dashboard placeholder

- [x] **Verified**
- **Traceability** FR-001–FR-003, FR-014–FR-015, FR-017–FR-018, FR-020, AC-014–AC-015, AC-017–AC-020
- **Module** Frontend Identity and dashboard
- **Expected touchpoints** Login view, dashboard view, shared SiteHeader/AccountFrame/colors and interaction fixtures
- **Dependencies** Clarified presentation and route contracts. No backend implementation dependency.
- **Action** Reuse shared components and the established design. Build accessible login with password visibility and Home/Sign Up links, validation, loading and duplicate-submit guard, failures and Retry-After feedback. Build personalized dashboard navigation and labeled non-functional complaint reporting, tracking and profile placeholders.
- **Verification** Verify responsive and accessible layout, controls, validation, feedback and loading behavior against fixtures. Verify dashboard text and placeholders contain no fabricated records, and shared header and margins stay aligned.

## T-08 — Integrate centralized auth state and route protection

- [x] **Verified**
- **Traceability** FR-009, FR-013–FR-017, FR-019–FR-020, AC-014–AC-017, AC-019–AC-020
- **Module** Frontend Identity and app shell
- **Expected touchpoints** App.tsx, auth state owner and route protection, sessionStorage and timer/focus tests
- **Dependencies** T-06, T-07
- **Action** Store the token only in sessionStorage. Restore with /me before showing protected content, reverify on focus, and use exp solely for local scheduling. On expiry or definitive protected 401 clear token/state and replace navigation with login. On 403 retain token and clear citizen access. On network/5xx retain token, withhold content and offer retry. Redirect authenticated users away from login. Preserve registration confirmation and guard against stale responses or timers.
- **Verification** Verify redirects, reload, focus, expiry, status-specific transitions, no polling or additional expiry fields, and ability to retry without clearing a valid token on transient failure. Assert the dashboard is hidden while authorization remains unverified.

## T-09 — Verify live browser and API integration on isolated data

- [x] **Verified**
- **Traceability** FR-009–FR-020, AC-009–AC-022
- **Module** Browser/API integration
- **Expected touchpoints** Playwright browser/API suite, existing Vite HTTP proxy, disposable PostgreSQL and test fixtures
- **Dependencies** T-05, T-08
- **Action** Exercise real login, protected /me, and dashboard through the localhost HTTP Vite proxy. Seed citizen/non-citizen fixtures in isolated PostgreSQL. Re-run US-001 API and browser regressions.
- **Verification** Verify token JSON, Bearer headers, sessionStorage refresh restoration, status and role-change behavior, and real registration compatibility. Capture evidence for expiry, concurrency and redaction from the appropriate real HTTP or deterministic test suites.

## T-10 — Document configuration and security boundaries

- [x] **Verified**
- **Traceability** FR-009–FR-012, FR-018–FR-020, AC-018–AC-022
- **Module** Project and API documentation
- **Expected touchpoints** Story setup/operations and relevant Identity documentation
- **Dependencies** T-03, T-04, T-05, T-08
- **Action** Document real environment keys by name, token contracts, development HTTP/production HTTPS, testing, no-store, sessionStorage/XSS mitigations, and independent rate-limit defaults and single-instance/shared-IP/restart limits. Include the unchanged registration requirements where relevant.
- **Verification** Review guidance against actual config and behavior. Verify secret values and raw tokens are absent and no user-account schema or unrelated infrastructure changes are represented.

## T-11 — Run final checks and close acceptance evidence

- [x] **Verified**
- **Traceability** FR-019–FR-020, AC-001–AC-022
- **Module** Story verification
- **Expected touchpoints** Maven wrapper, automated suites, lint/build, working tree, tracker and Implement evidence
- **Dependencies** T-09, T-10
- **Action** Run applicable automated tests and backend/frontend builds, inspect all acceptance criteria and security/compatibility checks, and review the Git diff. Record actual results and update task/story status.
- **Verification** Every criterion has evidence before marking the story complete. Explicitly record blocked or omitted checks and keep affected tasks open. Confirm no unauthorized changes or changes to the existing migration.

## Safe parallel work

- Once T-01 completes, T-02, T-03 and T-04 can proceed in parallel with separate backend ownership. Coordinate shared configuration and dependency manifest edits. T-05 integrates the three.
- T-06 and T-07 can proceed in parallel with backend work against approved contract fixtures. T-08 integrates the frontend and T-09 then uses the real backend.
- T-09 and T-10 can proceed in parallel once their dependencies are satisfied. T-11 follows both.

Dependency resolution, the Java 17 build target, isolated PostgreSQL and live Playwright verification were confirmed during Implement. The Maven suite ran on JDK 21.
