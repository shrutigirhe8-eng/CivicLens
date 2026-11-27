# US-002 — Clarification gap registry

**Status** Clarify complete. All 12 material gaps resolved.  
**Material gaps** 12

Reviewed the [working specification](spec.md), approved governance, and the US-001 dependency. The current repository provides the canonical users model and migration, Argon2id encoder, registration-only Spring Security chain and limiter, shared header and account frame, and Playwright scaffolding. The shared JSON POST client currently omits credentials, and Vite has an API proxy. No dependency blocker was found. The options preserve the supplied API contracts unless an explicitly identified contract extension is selected, and they keep refresh tokens, logout, revocation, and administrator login out of scope. GAP-012 separates verification from the error-contract discussion originally tracked under GAP-011.

Selections are recorded below. Original A/B proposals are retained for traceability. Where an option assumed cookies, periodic polling, or local HTTPS, the owner decision and updated dependencies supersede it. The [clarified specification](spec.md) is the operative contract.

## GAP-001 — Login payload and validation

**Related** FR-002–FR-006, AC-002–AC-005  
**Decision required** Decide which invalid passwords or payloads receive validation errors. Login must verify accepted passwords exactly as submitted.

- **A.** Require a nonempty password of at most 128 Unicode code points. Pass short or space-containing values within that limit unchanged to verification and use the generic 401 on mismatch.
- **B.** Apply the current registration password length and space rules at login too, with HTTP 400 for disallowed input. Verify the exact string when validation passes.

**Recommended** A preserves compatibility with existing hashes while bounding the verification input and keeping registration policy errors out of login.  
**Business and technical impact** A keeps more inputs on the credential-check path. B provides earlier feedback but couples login to the current enrollment rules.  
**Dependencies and shared behavior** Both options reuse US-001 email normalization, return 400 for missing/null/non-string fields, and reject malformed or non-object JSON, duplicate keys and unexpected fields with a generic errors.request entry. Use HTTP 415 with a generic JSON error for unsupported media types. Preserve the supplied validation messages and use a single stable error per invalid field. GAP-007 defines equalized verification and GAP-011 confirms error behavior outside these cases.  
**Owner selection** A. Require a nonempty password of at most 128 Unicode code points and verify it unchanged, even if short or containing spaces. Use the agreed strict JSON handling and validation envelopes.  
**Resolution status** Resolved

## GAP-002 — JWT signing, configuration and claims

**Related** FR-007–FR-010, FR-019, AC-006–AC-008  
**Decision required** Confirm algorithm, deployment key requirements and the exact claims that verification enforces.

- **A.** Use HS256 with at least 32 cryptographically random bytes decoded from environment-provided configuration. Pin the algorithm, require an environment-configured issuer and audience, a canonical positive decimal user ID string as sub, a known role code, and numeric iat and exp. Fail startup on missing or invalid key, issuer or audience configuration.
- **B.** Use RS256 with an environment-provided RSA private/public key pair of at least 2048 bits, pinned to RS256. Apply the same claims and startup validation.

**Recommended** A fits the current single-backend topology and the owner's proposal. Both pin the algorithm and explicitly bind the token to CivicLens.  
**Business and technical impact** A has one signing secret shared by any verifier. B separates signing from verification and adds key-pair provisioning.  
**Dependencies and shared behavior** GAP-003 sets time validation. GAP-006 defines role semantics. GAP-012 verifies required claims and rejection. Issuer and audience are required deployment settings under selected A. [RFC 8725](https://www.rfc-editor.org/rfc/rfc8725.html)  
**Owner selection** A. HS256 with a pinned algorithm and environment-provided secret of at least 32 decoded cryptographically random bytes. Require deployment-configured issuer and audience and validate sub, role, iat and exp. Fail startup on invalid required configuration.  
**Resolution status** Resolved

## GAP-003 — Access-token lifetime

**Related** FR-008–FR-011, FR-016–FR-017, AC-008, AC-011, AC-016–AC-017  
**Decision required** Confirm the lifetime and time boundaries. The owner proposed 30 minutes.

- **A.** Use a fixed 30-minute lifetime from iat. Reject at or after exp, reject iat more than 30 seconds in the future, and require exp after iat and within the configured lifetime. Use no expiration grace.
- **B.** Use the same checks with a 15-minute lifetime.

**Recommended** A follows the proposal and allows a longer uninterrupted session in a story without refresh.  
**Business and technical impact** B reduces the period in which a token can be used and asks users to reauthenticate sooner.  
**Dependencies and shared behavior** GAP-002 fixes the time claims. GAP-004 returns the approved expiresIn lifetime. GAP-009 uses exp for frontend scheduling only.  
**Owner selection** A. Fixed 30-minute lifetime, no expiration grace, and up to 30 seconds of future issuance skew. GAP-009 defines browser scheduling.  
**Resolution status** Resolved

## GAP-004 — Token transport, storage and invalid-cookie handling

**Related** FR-009–FR-011, FR-016, FR-019, AC-006–AC-007, AC-016  
**Decision required** Choose a secure transport that survives a refresh while preserving the supplied login JSON. Confirm cookie scope and removal semantics.

- **A.** Use only a Secure, HttpOnly, SameSite=Lax host-only cookie named civic_access with Path=/api and Max-Age equal to the JWT lifetime. Send it only through Set-Cookie on successful login. On definitive invalid-token 401 from /me, expire the cookie using the same scope.
- **B.** Use only a Secure, HttpOnly, SameSite=Strict, host-only __Host-civic-access cookie with Path=/ and the same lifetime and invalid-cookie handling.

**Recommended** A limits cookie delivery to API paths and follows the proposed contract. B uses browser-enforced host-prefix constraints and a stricter cross-site policy.  
**Business and technical impact** A has narrower path coverage. B sends the cookie to additional same-host paths and has different behavior on cross-site entry. Both keep the JWT out of the JSON body, browser storage and application logs.  
**Dependencies and shared behavior** GAP-005 defines stateless security and environment transport. GAP-003 sets expiresIn to 1800. GAP-009 defines restoration and clearing, and GAP-011 governs response headers and exposure.  
**Owner selection** Custom C. Authorization Bearer only. On successful login return accessToken, tokenType Bearer and expiresIn in seconds in JSON. Store only the access token in frontend sessionStorage, attach it through the shared API client, and restore through /me. Remove it on definitive authentication failure or expiry and retain it on network failure or 403. Authentication sends and accepts no cookies or Set-Cookie. Never log raw JWTs or persist them in the database. The owner accepts the residual XSS token-theft risk and requires mitigation.  
**Resolution status** Resolved

## GAP-005 — Origins, local HTTPS and CSRF

**Related** FR-009–FR-012, FR-020, AC-009–AC-013, AC-020  
**Decision required** Cookie authentication needs an explicit browser deployment and CSRF model. Vite currently offers a same-origin development proxy; the registration chain is separate.

- **A.** Use same-origin HTTPS in production and a local HTTPS frontend with the existing API proxy pattern. Keep API CORS closed to other origins. Require an exact configured Origin on login and any cookie-authenticated unsafe request, reject missing or untrusted Origin, and accept JSON for login. Keep GET /me read-only and preserve the registration exception.
- **B.** Use the same HTTPS topology and no cross-origin API. Protect login and cookie-authenticated unsafe requests using Spring Security's SPA CSRF-token pattern. Explicitly approve a same-origin CSRF bootstrap contract and token renewal rules after authentication.

**Recommended** A provides a narrow same-origin policy without adding a bootstrap endpoint for two current APIs. B offers a token-based CSRF contract reusable by later write APIs.  
**Business and technical impact** A requires same-origin browser callers and test clients to send the approved Origin for login. B adds a request and separate anti-CSRF state, plus contract and UI verification.  
**Dependencies and shared behavior** GAP-004 selects header-only transport. GAP-008 retains the direct-IP assumption. GAP-011 preserves generic errors without adding cookie or CSRF bootstrap contracts. GAP-012 verifies localhost HTTP and production HTTPS requirements.  
**Owner selection** Custom C. Stateless Spring Security and Authorization header extraction. Use localhost HTTP with the Vite proxy for development and same-origin HTTPS in production. Close CORS to unapproved browser origins. Restrict any CSRF exemption to stateless Bearer-only API endpoints with no automatically transmitted authentication credentials. No cookies, CSRF bootstrap or renewal. Do not require Origin on legitimate API client calls. Preserve registration's separate security chain and credential behavior, mitigate XSS, and redact raw JWTs.  
**Resolution status** Resolved

## GAP-006 — Eligibility and authorization source

**Related** FR-004, FR-006, FR-010–FR-012, AC-002–AC-003, AC-009–AC-013  
**Decision required** Confirm how citizen login and /me use the current account, and what produces 401 versus 403. V1 has role codes and no account-status column.

- **A.** Issue tokens only for CITIZEN accounts and use the generic login 401 for all ineligible credentials. Treat persisted citizens as active. For protected requests, verify subject existence and current role alongside token claims. Missing account returns 401. A valid recognized identity without citizen permissions, including role mismatch after a role change, returns 403 on /me.
- **B.** Apply the same citizen-only issuance and no schema change, but authorize protected routes from the signed role for the token lifetime. Look up current user data for /me, return 401 if the subject no longer exists and 403 if the signed role lacks permission. Role changes take effect when the token expires.

**Recommended** A honors account and role changes on the next protected call using the existing canonical model.  
**Business and technical impact** A incurs a current-user read for protected calls. B reduces authorization reads on other endpoints and permits a stale role until expiration.  
**Dependencies and shared behavior** Malformed or unrecognized role claims are invalid tokens under both options. GAP-002 pins valid claims, GAP-007 covers non-citizen login timing, GAP-009 defines frontend 403 handling, and GAP-012 needs test-only non-citizen fixtures without administrator login.  
**Owner selection** A. Issue tokens for CITIZEN only; ineligible accounts use the generic credential error. Check account existence and current role with protected requests. A missing account returns 401 and insufficient citizen permissions, including a role mismatch after change, returns 403 on /me. No status column.  
**Resolution status** Resolved

## GAP-007 — Credential error timing and enumeration

**Related** FR-005–FR-006, FR-018–FR-019, AC-002–AC-003, AC-019  
**Decision required** The generic message is fixed. Confirm the expectation for timing parity across wrong-password, nonexistent and non-citizen attempts.

- **A.** After validation and throttling, run one compatible Argon2id verification in each credential-attempt path, using a synthetic precomputed hash of equivalent cost for missing or ineligible accounts. Check equivalent verifier work and the same 401/body/no token.
- **B.** Use the same equalized-work design and add a controlled timing comparison in an agreed environment with a documented tolerance provided by the owner.

**Recommended** A directly verifies comparable expensive work without making acceptance depend on noisy wall-clock timing.  
**Business and technical impact** Both add deliberate work on rejected account paths, making pre-verification throttling important. B adds a timing environment and tolerance decision.  
**Dependencies and shared behavior** GAP-001 sets which requests reach verification, GAP-006 identifies ineligible accounts, and GAP-008 protects the verification path. [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)  
**Owner selection** A. Run comparable Argon2id verification work for each admitted valid credential attempt, using a synthetic precomputed, equivalent-cost hash for missing or ineligible accounts. Verify equal work, identical 401 and no token.  
**Resolution status** Resolved

## GAP-008 — Login rate-limit policy

**Related** FR-018, FR-020, AC-018, AC-020–AC-021  
**Decision required** Login requires its own approved abuse policy. Registration already has a race-safe per-IP rolling limiter for one backend instance.

- **A.** Reuse compatible limiter mechanics with a separate login budget of 5 attempts per direct IP per rolling 15 minutes, externalized settings and in-memory state on one instance. Count all login POST attempts, including accepted, failed and already throttled requests. Ignore forwarded headers. Enforce before payload validation and credential lookup/hash work, return the fixed 429 and round the wait up to whole seconds. Recover as entries age out and document restart/shared IP limits.
- **B.** Use the same attempt accounting and IP budget, plus a separately configurable normalized-email budget of 10 attempts per rolling 15 minutes across IPs. Charge the IP before parsing, apply the email budget after validation but before verification, and count valid normalized identifiers independently of account existence. Return the same 429 using the wait until both budgets permit access.

**Recommended** A matches the existing single-instance operating model, keeps registration budgets independent and avoids account-targeted lockout in the initial story.  
**Business and technical impact** A is simpler and has shared-IP effects. B better limits distributed attempts against a single identifier and adds state safeguards and account lockout trade-offs.  
**Dependencies and shared behavior** GAP-005 confirms deployment topology. GAP-007 relies on admission before verification. GAP-009/010 covers Retry-After UX, and GAP-012 covers concurrency.  
**Owner selection** A. Separate configurable in-memory login budget, five attempts per direct client IP per rolling 15 minutes, on one backend instance. Count all POST attempts including throttled requests. Ignore forwarded headers, check before validation or verification, send the fixed 429 with rounded-up Retry-After, and document restart and shared-IP limitations.  
**Resolution status** Resolved

## GAP-009 — Frontend auth restoration and expiry

**Related** FR-013–FR-017, AC-014–AC-017  
**Decision required** The token is assumed HttpOnly. Decide when the frontend verifies it, when redirects occur, and what transient failures mean.

- **A.** Confirm the four proposed paths. Verify with /me at startup for login and protected routes and before showing protected content, then on focus and every 30 seconds while on a visible protected screen. Also handle definitive 401 on protected calls. Clear state and replace navigation to /login on 401. For 403 show access denied and clear citizen state. During a transient failure show a retry state and withhold protected content. An already authenticated user at /login goes to /dashboard. Use no configurable return destination.
- **B.** Use the same routing, state and failure rules, and explicitly approve adding a nonsecret expiration timestamp to login and /me responses. Use it for an expiry timer and reverify on focus or protected calls. Do not expose JWT contents to the client.

**Recommended** A preserves the supplied response shapes and handles expiry on a visible screen within one polling interval, or sooner on a definitive 401.  
**Business and technical impact** A adds periodic /me traffic and a bounded visible delay. B adds response fields and timer behavior, with backend verification still authoritative.  
**Dependencies and shared behavior** GAP-003 sets token expiry. GAP-004 uses sessionStorage and header transport. GAP-006 and GAP-011 define definitive 401, 403 and transient failures. Cookie-based polling proposals above are superseded.  
**Owner selection** Modified B. Confirm routes /, /register, /login and /dashboard. Restore sessionStorage token using /me before revealing protected content. Use JWT exp solely for client scheduling, with no new expiration response field beyond expiresIn and no polling. Reverify on window focus and respond to protected 401s. Clear token and state and replace with /login on expiry or definitive 401 where applicable. A 403 shows access denied and clears citizen authorization state while retaining the token. Network/5xx failures retain the token, withhold unverified content and allow retry. Redirect authenticated citizens from /login to /dashboard. No configurable return destination.  
**Resolution status** Resolved

## GAP-010 — Login/dashboard presentation and feedback

**Related** FR-001, FR-003, FR-013–FR-017, AC-014–AC-017  
**Decision required** Confirm whether to use the existing visual system immediately or wait for new design assets and decide the scope of dashboard placeholders.

- **A.** Reuse the shared header, account frame/illustration, palette and page margins. Use the header brand for Home, a Sign Up link, and the requested login controls. Show the API failure message and a Retry-After indication for 429. Keep the dashboard to a personalized welcome and basic layout. Omit optional placeholder cards.
- **B.** Keep the same baseline and incorporate owner-supplied login and dashboard mockups if provided for this story. Include clearly labeled non-functional complaint and profile cards, with no sample data, and the same 429 feedback.

**Recommended** A uses existing assets and satisfies the stated minimum dashboard scope.  
**Business and technical impact** B requires timely design inputs and adds visual elements with no navigation or service behavior. The shared header position stays fixed under either option.  
**Dependencies and shared behavior** GAP-008 determines throttling feedback and GAP-009 determines route/loading states.  
**Owner selection** B with owner details. Reuse the established login design and shared branding, frame, green-and-white palette, illustrations, header and page margins. Provide accessible responsive login, validation, loading, errors and Retry-After feedback. The dashboard shows a personalized welcome, basic navigation and labeled non-functional complaint reporting, complaint tracking and profile placeholders, with no fabricated data.  
**Resolution status** Resolved

## GAP-011 — Security response and cache behavior

**Related** FR-010–FR-012, FR-019–FR-020, AC-009–AC-013, AC-018–AC-020  
**Decision required** The supplied examples cover key responses. Confirm security rejection, unexpected /me errors and response headers.

- **A.** Preserve all supplied statuses/messages. Use JSON 403 with Access denied for the selected CSRF defense, and the login generic 500 envelope for unexpected /me failures. Send Cache-Control: no-store for login and /me responses. Apply the generic JSON 415 behavior from GAP-001.
- **B.** Use the same statuses and no-store handling, but distinguish CSRF rejection with a dedicated generic 403 message. Record exact text and frontend treatment if selected.

**Recommended** A keeps the number of public error shapes small while allowing the frontend to distinguish authentication from authorization and transient failures by status/context.  
**Business and technical impact** B can improve troubleshooting and adds another public error contract and test case. Neither exposes validation internals, passwords, raw JWTs, or keys.  
**Dependencies and shared behavior** GAP-001 defines 400/415 and GAP-008 defines 429. GAP-004 defines the successful JSON token exception. GAP-005 scopes CSRF handling without a bootstrap or cookie contract. US-001 contracts are preserved.  
**Owner selection** Modified A. Preserve approved status codes, messages and JSON envelopes. Keep generic Access denied for 403, use the generic 500 envelope for unexpected /me failure and the approved generic 415 behavior, and send Cache-Control: no-store on every login and /me response. Supersede cookie and CSRF-specific response rules. The approved login HTTP 200 is the sole raw JWT response exception. Preserve US-001 registration.  
**Resolution status** Resolved

## GAP-012 — Acceptance verification environment

**Related** FR-010–FR-012, FR-016–FR-020, AC-001–AC-022  
**Decision required** The US-001 isolated PostgreSQL and Playwright checks can be reused. Confirm the isolated environment for real cookie, JWT, authorization and concurrency testing.

- **A.** Use disposable or otherwise isolated PostgreSQL, a real local HTTPS browser/API smoke run and test-only signing keys, controllable clocks and seeded citizen/non-citizen fixtures. Verify US-001 regressions in the same run or separate isolated suites.
- **B.** Use the same tests in an owner-provided isolated HTTPS verification environment if local TLS/browser setup is unavailable. Confirm access and data isolation before relying on it.

**Recommended** A reuses the proven local verification approach while exercising Secure cookies and refresh/expiry along the real browser path.  
**Business and technical impact** A requires local isolated PostgreSQL and HTTPS readiness. B depends on a provisioned environment and may need reproducible fixture setup.  
**Dependencies and shared behavior** GAP-002–GAP-011 determine Bearer and browser verification. Test with isolated PostgreSQL and localhost HTTP through Vite. The earlier local HTTPS and Secure-cookie verification proposals are superseded.  
**Owner selection** Modified A. Reuse isolated PostgreSQL, backend tests and Playwright. Use real localhost HTTP browser/API smoke verification via Vite. Production requires HTTPS. Use test-only keys, controllable clocks and citizen/non-citizen fixtures. Verify Bearer headers, sessionStorage, refresh, expiry, missing and tampered tokens, 401/403, role changes, concurrent throttling, sensitive-data redaction, US-001 regression and all applicable ACs. Secure-cookie and local HTTPS tests are superseded.  
**Resolution status** Resolved
