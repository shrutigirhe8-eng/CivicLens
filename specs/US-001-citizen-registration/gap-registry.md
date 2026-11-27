# US-001 — Clarification gap registry

**Status** Clarify complete. All 16 gaps resolved.  
**Material gaps** 16  
**Source** [US-001 working specification](spec.md)

## Review summary

Reviewed all 14 functional requirements, 17 acceptance criteria, five response contracts, frontend behavior, schema proposal and exclusions. Anonymous registration, the four request fields, frontend-only confirmation, the supplied response examples, server-only CITIZEN assignment, one canonical identity table, and duplicate prevention remain fixed. Login, tokens, cookies or sessions for authentication, OTP, password reset, and complaint management remain outside this story. GAP-001 through GAP-012 retain the identifiers from Specify. GAP-013 through GAP-016 separate decisions on hashing, timestamps, accessibility, and abuse controls.

## Repository findings and reuse

- Reuse the Spring Boot entry point and Maven wrapper, along with the declared MVC, Bean Validation, JPA, PostgreSQL, Flyway, and Spring Boot testing infrastructure where compatible. The only backend test is a context smoke test. There is no registration endpoint, identity module, canonical user entity, handler, or declared Spring Security starter.
- The datasource uses environment-based configuration, Flyway support is declared, the migration directory is empty, and Hibernate is configured to validate. Target PostgreSQL schema, applied migration history, and build compatibility remain unverified. No connection to the target database was made.
- Reuse the React/TypeScript entry point and Vite build and ESLint configuration. The demo has no registration or login route, API client, development proxy, reusable registration components, or frontend test script. No existing story supplies a prerequisite.
- Later work depends on owner decisions plus confirming the target schema and an isolated verification environment. Dependency resolution, tool selection, and ordinary layer design belong in Plan. No application checks or requirement changes were made during this review.

The owner selected A for GAP-001 through GAP-015, with amendments recorded below, and confirmed B for GAP-016 with a complete rate-limit policy. All decisions are reflected in the specification.

## GAP-001 — Name normalization

**Related** FR-002–FR-004, AC-006  
**Decision required** What name representation is accepted? Length can differ before and after trimming, and restrictive character rules can exclude legitimate names.

- **A.** Trim outer whitespace, preserve internal spacing and Unicode, reject control characters, and count Unicode code points after trimming against 2–100.
- **B.** Reject surrounding whitespace and otherwise apply the same Unicode and length rules.

**Recommended** A. Accept common copy-and-paste input and multilingual names. A normalizes presentation and storage, while B preserves submitted spelling exactly for accepted input.  
**Dependencies** GAP-006 defines errors and GAP-008 must support the normalized length.  
**Owner selection** A.  
**Resolution status** Resolved

## GAP-002 — Email identity

**Related** FR-004–FR-005, FR-010–FR-011, AC-002, AC-004  
**Decision required** Define the accepted format, length, comparison key, and stored/returned value so duplicate detection agrees across UI, API, and database.

- **A.** Accept ordinary ASCII email addresses up to 254 characters after trimming, validate format, and lowercase the whole address for comparison, storage, and response. Keep dots and plus tags.
- **B.** Use the same ASCII format, limit, and trimming. Compare case-insensitively but preserve trimmed spelling for storage and response.

**Recommended** A. One visible canonical value simplifies consistent comparison. B preserves preferred display casing and needs a case-insensitive database constraint or equivalent key.  
**Dependencies** GAP-007 applies duplicate precedence to this key. GAP-008 must enforce uniqueness on the selected key.  
**Owner selection** A.  
**Resolution status** Resolved

## GAP-003 — Mobile identity

**Related** FR-004, FR-006, FR-010–FR-011, AC-003, AC-005  
**Decision required** Define a valid mobile string and the treatment of country codes, spacing, separators, and Unicode digits so aliases cannot bypass uniqueness.

- **A.** Require exactly ten ASCII digits starting with 6–9 after outer trimming. Reject country codes, internal separators, and other digits. Store and return the ten digits.
- **B.** Allow a leading +91 and common spaces or hyphens, then apply the same ten-digit check and store and return the same canonical digits.

**Recommended** A. It fits the stated ten-digit input and keeps validation predictable. B accepts more pasted formats and requires an explicit separator grammar and more boundary tests.  
**Dependencies** GAP-007 and GAP-008 use the same canonical digits. GAP-010 mirrors the input policy.  
**Owner selection** A.  
**Resolution status** Resolved

## GAP-004 — Password input policy

**Related** FR-003–FR-004, FR-007, AC-007–AC-009  
**Decision required** The minimum is fixed at eight, but maximum, length measurement, and transformation are unspecified. Silent transformation could change credentials.

- **A.** Accept 8–128 Unicode code points, including spaces and Unicode, with no composition rules. Preserve the exact string and compare confirmation exactly.
- **B.** Apply the same behavior with a 64-code-point maximum.

**Recommended** A. A allows longer passphrases. Either choice creates an explicit client/server bound and requires a hashing algorithm that supports the full accepted byte length.  
**Dependencies** GAP-013 must support the selected limit without truncation. GAP-006 defines error messages.  
**Owner selection** A with the owner amendment that passwords cannot contain spaces.  
**Resolution status** Resolved

## GAP-005 — Unexpected request fields

**Related** FR-004, FR-008–FR-009, FR-012, AC-011–AC-012  
**Decision required** The API forbids client role assignment but leaves open whether extra keys cause rejection. The choice affects direct clients and privilege tests.

- **A.** Reject any unexpected field, including role and confirmPassword, with the HTTP 400 validation envelope. Report a generic request error without echoing raw keys or values.
- **B.** Ignore unexpected fields and bind only the four allowed fields. A valid request still receives CITIZEN even when extra keys are present.

**Recommended** A. A catches client mistakes and makes attempted role changes observable as rejected requests. B is more tolerant of clients sending extra metadata. Both preserve server-only role assignment.  
**Dependencies** GAP-006 defines the request-level error key. GAP-012 must test the selected outcome.  
**Owner selection** A.  
**Resolution status** Resolved

## GAP-006 — Validation and transport errors

**Related** FR-004, FR-012, AC-004–AC-007, AC-015  
**Decision required** Examples specify only two field messages. Malformed bodies, type coercion, duplicate JSON keys, multiple errors, and unsupported media types need deterministic outcomes.

- **A.** Keep the exact sample messages. Use one stable message per invalid field, prioritizing required, then type, then format or length. Use the 400 validation envelope with errors.request for malformed, empty or non-object JSON and duplicate keys; reject type coercion. Return HTTP 415 for unsupported media types with success false and a generic message.
- **B.** Use the same semantics, but return the 400 validation envelope with errors.request for unsupported media types too.

**Recommended** A. A distinguishes transport failures from invalid JSON and adds one documented HTTP response. B keeps the existing status set and places both cases under validation. Other field messages should be recorded in the spec on resolution.  
**Dependencies** GAP-001–GAP-005 supply field policies. GAP-010 consumes these error shapes.  
**Owner selection** A with a global exception handler for API exception mapping.  
**Resolution status** Resolved

## GAP-007 — Duplicate response precedence

**Related** FR-005–FR-006, FR-010, FR-012, AC-002–AC-003, AC-016  
**Decision required** Two identifiers can conflict at once, including across different rows, and concurrent writes can fail before a precheck detects them.

- **A.** After successful validation, prefer email when both conflicts are visible, including across different rows; otherwise return the matching existing 409. Apply the same rule after a uniqueness race based on committed conflicts observable after rollback.
- **B.** After successful validation, prefer mobile when both conflicts are visible; otherwise follow the same committed-conflict and 409 behavior.

**Recommended** A. A gives the documented primary form identifier consistent precedence. Either choice requires database uniqueness and deterministic error handling after a failed write, without partial records.  
**Dependencies** GAP-002, GAP-003, and GAP-008 define the keys and constraints. GAP-016 governs public exposure controls.  
**Owner selection** A.  
**Resolution status** Resolved

## GAP-008 — Canonical table and numeric identifier

**Related** FR-008, FR-010–FR-011, AC-001, AC-010, AC-016  
**Decision required** The repository has no migration or canonical model, and the live schema is unverified. Confirm the target baseline and the numeric key contract before designing a migration.

- **A.** For a fresh schema, use the proposed canonical users table with a database-generated BIGINT identity. Reuse a compatible existing canonical table if verified. If incompatible, stop for an explicit migration decision.
- **B.** Follow the same reuse and stop rules but use a database-generated INTEGER identity for a fresh schema.

**Recommended** A. BIGINT offers more headroom at a modest storage cost. INTEGER offers a smaller key and stays within exact JavaScript number range. For BIGINT, confirm any requirement to guarantee exact client-side round-tripping beyond JavaScript's safe integer range before changing the supplied numeric contract. Both require a non-null primary key and required columns, bounds consistent with field policies, and independent database uniqueness for email and mobile.  
**Dependencies** GAP-002–GAP-004, GAP-009, GAP-013, and GAP-014 determine column constraints and values. GAP-012 verifies them.  
**Owner selection** A.  
**Resolution status** Resolved

## GAP-009 — Role and initial account state

**Related** FR-008–FR-010, AC-010–AC-011  
**Decision required** CITIZEN is fixed. The proposed fields omit a lifecycle state, leaving open whether creation alone represents an active account or an explicit initial state must be stored.

- **A.** Treat successful creation as active and use the proposed fields without a status column. Persist a required, constrained role code and always assign CITIZEN server-side.
- **B.** Store an explicit required ACTIVE status on creation alongside the same constrained role code. Keep status out of the existing API and implement no state transitions.

**Recommended** A. A avoids adding unused state. B makes initial status queryable but adds a schema field whose lifecycle behavior remains deferred. The exact SQL representation can be chosen in Plan within the agreed code constraints.  
**Dependencies** GAP-008 controls canonical schema and GAP-005 controls incoming role handling.  
**Owner selection** A.  
**Resolution status** Resolved

## GAP-010 — Routes and frontend outcomes

**Related** FR-001, FR-003, FR-013, AC-013–AC-015  
**Decision required** No routes exist. Define where login navigation lands and what users see on completion or failure.

- **A.** Use /register and /login. The login link and successful registration go to the non-functional /login placeholder. After success, show and announce confirmation there using transient navigation state. Map validation and duplicate errors to fields, surface request-level, unexpected and network errors at form level, and clear passwords before navigation.
- **B.** Use the same routes and failure behavior but show and announce confirmation on the registration page and navigate when the user chooses Continue to login.

**Recommended** A. A satisfies immediate navigation and keeps confirmation visible at the destination. B gives users control of timing but requires agreement that user-triggered navigation satisfies FR-013.  
**Dependencies** GAP-005–GAP-007 and GAP-016 determine errors to display. GAP-011 determines how calls reach the API.  
**Owner selection** A. Remaining login work is deferred to user story 2.  
**Resolution status** Resolved

## GAP-011 — Browser/API origins and public security

**Related** FR-001, FR-009, FR-012, AC-011, AC-013, AC-015  
**Decision required** No security starter or dev proxy is present. The deployment origin determines whether CORS and preflight behavior must be specified.

- **A.** Use same-origin browser requests in production and a same-origin development proxy. Explicitly permit anonymous POST registration in Spring Security and scope any CSRF exemption to this credentialless JSON endpoint.
- **B.** Support separate browser and API origins using an explicit environment-provided origin allowlist for registration and its preflight, with no credentialed requests. Apply the same narrow public and CSRF rules.

**Recommended** A. A avoids cross-origin configuration in the browser. B enables separate hosting and requires approved origin configuration and preflight verification. Both keep the registration request credentialless and preserve security on unrelated routes.  
**Dependencies** GAP-006 governs unsupported media types, GAP-012 covers security verification, and GAP-016 covers abuse controls.  
**Owner selection** A. Remaining authentication work is deferred to user story 2.  
**Resolution status** Resolved

## GAP-012 — Acceptance verification environment

**Related** AC-001–AC-017  
**Decision required** How will PostgreSQL integration and browser verification be reproduced? Current tooling has a smoke test and frontend lint/build scripts only.

- **A.** Verify against isolated disposable PostgreSQL managed by the test setup where a container runtime is available. Add automated frontend interaction coverage and an automated browser-to-API happy-path smoke check.
- **B.** Use a separately provisioned isolated PostgreSQL test database with explicit setup and cleanup. Require the same automated frontend and browser checks.

**Recommended** A. A makes schema and race checks repeatable without relying on a shared database. B accommodates environments without container tooling but needs provisioned isolation. Either choice requires API contract and negative tests, real PostgreSQL concurrency checks per unique key, frontend accessibility and behavior checks, and applicable builds. Runner selection belongs in Plan.  
**Dependencies** GAP-005–GAP-011 and GAP-013–GAP-016 define observable cases. Confirm available runtime or isolated database before Plan relies on it.  
**Owner selection** A.  
**Resolution status** Resolved

## GAP-013 — Password hashing compatibility

**Related** FR-007, FR-014, AC-009, AC-012  
**Decision required** The story requires secure hashing but does not specify the persisted hash family. That choice affects future compatibility and the full allowed password length.

- **A.** Use Argon2id with per-password salts and self-describing encoded hashes.
- **B.** Use PBKDF2-HMAC-SHA-256 with per-password salts and a stored algorithm/work-factor identifier or equivalent self-describing format.

**Recommended** A. A provides memory-hard hashing. B provides a CPU-based alternative where deployment constraints favor it. Both must hash the full accepted input. Calibrate parameters and confirm compatible libraries in Plan, keeping production settings out of individual requests.  
**Dependencies** GAP-004 defines accepted input. GAP-008 must accommodate encoded hashes. GAP-012 verifies real hashing and no response leakage.  
**Owner selection** A.  
**Resolution status** Resolved

## GAP-014 — Audit timestamps

**Related** FR-010, AC-001  
**Decision required** The proposed timestamps lack an authoritative clock, timezone, and initialization/update semantics.

- **A.** Use timezone-aware PostgreSQL timestamps. Let the database set both to the same creation instant and maintain updated_at on later writes; keep both out of the registration API.
- **B.** Use timezone-aware PostgreSQL timestamps populated by the application from one UTC instant at insert. Later approved writers update updated_at explicitly.

**Recommended** A. A gives all database writers one clock and consistent behavior, with a database rule to maintain. B simplifies injecting a test clock but requires every writer to honor the update rule.  
**Dependencies** GAP-008 governs canonical schema compatibility. GAP-012 verifies insert semantics.  
**Owner selection** A.  
**Resolution status** Resolved

## GAP-015 — Accessibility and branding acceptance

**Related** FR-001, FR-003, FR-013, AC-013–AC-015  
**Decision required** Responsive and accessible behavior is required, but no specific compliance target or approved brand assets were found. Define what will be evaluated.

- **A.** Use a CivicLens text wordmark and verify keyboard use, programmatic labels, focus visibility, associated errors, announced feedback, and reflow without horizontal scrolling on narrow screens.
- **B.** Use owner-supplied brand assets and require the same checks plus any owner-specified formal accessibility target or review evidence.

**Recommended** A. A gives an actionable acceptance baseline using available assets. B requires an asset handoff and may add verification criteria. Both preserve accessibility requirements.  
**Dependencies** GAP-010 determines navigation and feedback. GAP-012 records verification evidence.  
**Owner selection** A.  
**Resolution status** Resolved

## GAP-016 — Public registration abuse controls

**Related** FR-005–FR-006, FR-012, AC-002–AC-003, AC-013, AC-015  
**Decision required** The distinct 409 messages expose whether an identifier exists, and the spec sets no rate limit or deployment enforcement boundary.

- **A.** Preserve both 409 messages and apply registration throttling at a trusted deployment edge. Owner supplies threshold/window and confirms edge availability and the public 429 response before planning.
- **B.** Preserve both 409 messages and add application-level registration throttling. Owner supplies threshold/window, client identity policy, deployment topology and the public 429 response before planning.
- **C.** Keep the existing response contracts and defer throttling for US-001. Explicitly accept the residual enumeration and abuse risk for the intended deployment.

**Recommended** A if a suitable edge is confirmed. An existing edge can reject excess traffic before password hashing and avoid application rate-limiter state. B adds application state and requires a deployment-aware enforcement design. C avoids infrastructure and response changes while leaving the public endpoint exposed to repeated requests.  
**Dependencies** GAP-007 preserves duplicate priority and GAP-011 determines browser topology. GAP-010 and GAP-012 cover user feedback and verification if a 429 is added.  
**Owner selection** B. Allow at most five attempts per direct client IP in a rolling 15-minute window. Count successful and unsuccessful attempts. Use in-memory state on one backend instance. Ignore forwarded IP headers because there is no trusted proxy. Enforce before hashing and database work. Externalize the limit and window. Preserve both HTTP 409 responses and accept the MVP enumeration risk. Return HTTP 429 with the exact response documented in the specification and `Retry-After` in seconds. Document restart, replica, and shared-IP limitations. Redis and other new infrastructure are excluded.  
**Resolution status** Resolved
