# US-001 — Citizen Registration plan

**Stage** Plan complete  
**Inputs** [Approved working specification](spec.md), [16 resolved gaps](gap-registry.md), and [CivicLens governance](../../constitution.md)

## Scope and baseline

Deliver anonymous registration through `POST /api/v1/auth/register` and `/register`, with a non-functional `/login` destination. Identity owns registration and its canonical user data. Actual login, JWTs, sessions, verification, profile and complaint features, Redis, and new runtime infrastructure are outside this story. US-001 has no prior story dependency.

The checked-in code contains a Spring Boot entry point and context smoke test, and a React/Vite starter. The Maven POM declares Web MVC, Validation, JPA, Flyway, PostgreSQL, and test starters. The migration directory is empty. There is no identity module, Spring Security starter, frontend routing, shared API client, or frontend test harness. Java 21 and Node 24 were observed on PATH. Java 17 remains the configured target. Docker and `psql` were absent from PATH during inspection. Maven dependency resolution, Java 17 target compatibility, database connectivity, and the target schema remain unverified.

## Mandatory reuse assessment

| Capability | Existing component or file | Action | Justification and compatibility impact |
| --- | --- | --- | --- |
| Backend bootstrap and build | `BackendApplication.java`, `backend/pom.xml`, `backend/mvnw.cmd`, `backend/mvnw` | REUSE | Keep the existing package scanning and Maven entry points. Confirm the pinned wrapper and declared stack resolve against the configured Java target before relying on them. |
| MVC and Bean Validation | Declared Web MVC and Validation starters | REUSE | Use the existing HTTP and validation frameworks and preserve the story's response shapes at the registration boundary. |
| PostgreSQL and migration configuration | Declared PostgreSQL driver, JPA, Flyway, and `application.properties` | REUSE | Keep environment-based database settings and Hibernate validation. Verify schema compatibility before authoring a migration. |
| Canonical user schema | No repository migration or user entity. Target database unverified. | CREATE, or REUSE if a compatible canonical table is verified | A fresh database needs a Flyway migration. A compatible existing table remains canonical. Escalate an incompatible table for a migration decision before any schema change. |
| Registration business logic and data access | No matching endpoint, service, repository, or DTO | CREATE | Add Identity components with explicit ownership and preserve the supplied API field names and statuses. |
| Shared API exception mapping | No existing handler | CREATE | Map registration-related exceptions centrally. Preserve unrelated endpoint behavior and avoid leaking submitted values. |
| Public endpoint security and hashing | No Spring Security starter or password encoder in the POM | EXTEND | Add the narrowly justified Spring Security and Argon2id support to the existing build after compatibility checks. Explicitly permit the public POST and preserve unrelated endpoint behavior. |
| Attempt throttling | No limiter or registration policy configuration | CREATE | Add endpoint-scoped, single-instance state and externalized settings. The only new throttling response is the approved 429. |
| Frontend composition and toolchain | `frontend/src/main.tsx`, `App.tsx`, Vite, TypeScript and ESLint configuration | EXTEND | Keep the boot entry point and toolchain. Replace demo composition where registration navigation requires it and configure same-origin development requests. |
| Registration UI, placeholder, and API client | No matching routes, components, or shared client | CREATE | Introduce feature UI and one shared request boundary using the existing browser platform and React. The placeholder handles navigation and feedback only. |
| Backend and frontend verification | Spring context test, Maven test starters, frontend lint/build scripts | EXTEND | Preserve the smoke test, add focused tests, and introduce only the frontend and isolated PostgreSQL verification tools needed for the approved evidence. Existing build entry points remain usable. |

## Backend and database

- Under `backend/src/main/java/com/example/backend/modules/identity/`, place the registration controller, input/output DTOs, mapping, service, canonical entity, repository, role enum, and feature exceptions in their applicable layers. The controller handles HTTP, the service owns normalization and role assignment, and the repository handles queries and persistence. Plan the shared exception mapper under `common` and security configuration under `security`.
- Use the approved field limits and normalized email/phone values consistently across validation, persistence and the success payload. Reject unexpected fields, duplicate JSON keys, malformed payloads, and type coercion at the registration boundary. Preserve validation priority and the documented 400, 409, 415, 429, and 500 behavior. Keep request bodies, sensitive fields, and internal exception details out of response errors and logs.
- Verify the intended PostgreSQL schema and Flyway history using a suitable environment before choosing the initial migration under `backend/src/main/resources/db/migration/`. For a fresh schema, plan one canonical `users` table with a generated `BIGINT` identity, required columns, constrained role codes, independent uniqueness for canonical email and phone, and database-maintained timezone-aware timestamps. Return numeric IDs per the approved contract and avoid frontend calculations on them.
- Store only a salted, self-describing Argon2id hash of the full accepted password. Select compatible encoder support and calibrate the work parameters before implementation. Keep the hash and persistence timestamps out of response DTOs.
- Use one atomic write for account creation. Detect duplicate conflicts using the canonical keys and enforce both with database constraints. Handle a write-race conflict after rollback and recheck committed conflicts so email still takes precedence when both are visible. Map recognized uniqueness conflicts to the exact 409 responses and other unexpected failures to the generic 500.

## Public access and throttling

- Explicitly permit anonymous `POST /api/v1/auth/register` through Spring Security. Keep any CSRF exemption limited to this credentialless JSON endpoint. Verify unrelated security behavior before and after adding the security configuration. Serve browser API requests from the same origin, using a development proxy through `frontend/vite.config.ts` and same-origin production routing.
- Count attempts at the registration request boundary before hashing and database calls, including successful and unsuccessful requests. Use the direct connection address as the key and ignore forwarded IP headers. Make check and record atomic per IP. Use a clock-controlled rolling window with elapsed-entry cleanup. Externalize and validate the limit and window in backend configuration, with defaults of five attempts and 15 minutes.
- On rejection, return the exact 429 body and compute integer `Retry-After` seconds from the next available attempt, rounded up. Keep only the recent attempt timestamps needed to make the rolling-window decision and clean up idle client entries. Treat rejected attempts as unsuccessful attempts under the approved counting policy. Introduce no external state store.
- Document configuration defaults, restart resets, independent replica counters, shared IP limits, the direct-address assumption, and the accepted residual enumeration risk while the explicit 409 contracts remain.

## Frontend and integration

- Keep the existing frontend entry point. Add registration and the login placeholder under the Identity feature, with shared request handling under `frontend/src/services/` and route composition in the app shell. Submit only the four declared fields to the same-origin endpoint.
- Mirror approved validation for immediate feedback, keep confirmation local, prevent duplicate submissions while loading, and do not put passwords in navigation state. Map validation and duplicate responses to fields. Show request, network, unexpected, and 429 messages at form level. Clear passwords before navigating and announce success on the login placeholder using transient state.
- Verify the text wordmark, narrow-screen reflow, keyboard operation, visible focus, properly associated field messages, and announced feedback. The login destination provides no authentication functionality.

## Verification strategy

| Criteria | Planned verification |
| --- | --- |
| AC-001–AC-007, AC-009–AC-012 | API contract and service tests for 201, boundaries and required fields, malformed/extra JSON, 415, both 409s, backend role control, stored hash verification, timestamp initialization, and safe response/error payloads including 500. |
| AC-008, AC-013–AC-015 | Spring MVC/security and frontend interaction tests for public access, credentialless same-origin submission, confirmation mismatch, loading and duplicate-submit prevention, field and form errors, and the announced success state on navigation. Include an automated browser-to-API success smoke test and accessibility checks. |
| AC-016 | Run Flyway and Hibernate validation on isolated PostgreSQL. Exercise independent concurrent email and mobile conflicts and the both-conflicting case. Assert the losing write leaves no partial account and the expected 409 is returned. |
| AC-018–AC-020 | Use a controlled clock and concurrent tests for rolling-window expiry, atomic per-IP accounting, mixed outcomes, ignored forwarding headers, independent IP budgets, and config overrides. Check exact 429 body and header and prove rejected requests reach neither hashing nor persistence. Verify the UI message and operational documentation. |
| AC-017 | Run the Maven tests and build with the wrapper and the frontend automated checks, lint and build. Report actual commands and results during Implement. |

Use isolated disposable PostgreSQL backed by a container runtime when available. Confirm a suitable verification environment before relying on it. If unavailable locally, report the verification constraint and use a separately authorized suitable environment. No application test or build result was obtained during Plan.

## Ordering and readiness

1. Confirm wrapper and toolchain compatibility, isolated database verification availability, and the canonical schema baseline.
2. Establish the Flyway/schema contract and backend registration behavior, with contract and persistence tests alongside it.
3. Integrate public security and the registration limiter. Verify response precedence, throttling and unrelated-route compatibility.
4. Integrate the form and placeholder against the stable API contract. Frontend form and route work can proceed independently using contract fixtures once the API boundaries are fixed.
5. Run integrated verification and document configuration and deployment limits.

All approved requirements are traceable to the specification and verification table. An incompatible canonical table requires an owner migration decision. Missing toolchain or isolated database access would block the affected implementation verification. Tasks requires an explicit request.
