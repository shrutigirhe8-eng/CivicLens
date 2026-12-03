# US-006 — Complaint Image Upload and Location plan

The targeted dynamic address update extends ComplaintPage, IssueLocation and IssueMap. Reuse the existing Leaflet installation, authenticated Fetch path, Geoapify adapter and complaint validation. Keep the existing backend API, configuration and migrations. Integrate location selection before lookup lifecycle and browser regression checks. The [specification](spec.md) takes precedence over earlier confirmation and overwrite steps.

The original plan below is historical. The **Amended Plan** section governs the next delivery.

All eleven [owner decisions](gap-registry.md) are resolved, including A1 for the low-volume pilot. The [specification](spec.md) governs implementation. US-005 is complete. Preserve existing worktree changes, the complaint receipt, and the legacy standalone JSON contract. The current migration inventory ends at V2. Confirm the next version before implementation.

## Mandatory reuse assessment

| Capability | Existing component or file | Action | Justification and compatibility |
| --- | --- | --- | --- |
| Authorization | `CitizenAuthenticationSecurity` and existing verified citizen principal | REUSE | Apply the same sessionless Bearer and citizen-role checks to the existing POST before any enriched body parsing. Preserve 401/403 precedence. |
| Submission endpoint and errors | `ComplaintController`, `ComplaintInput`, `ComplaintFailure`, `ApiExceptionHandler`, `ComplaintResponse` | EXTEND | Reuse text normalization, validation and receipt. Add content-type-specific handling and scoped errors while preserving the JSON parser, ceiling and responses. |
| Reference allocation and replay | `ComplaintService`, `ComplaintReferences`, `ComplaintRepository` | EXTEND | Keep canonical owner and UUID uniqueness, transaction ownership and reference retry behavior. Add canonical coordinates and ordered digests to comparison while preserving legacy equivalence and receipt replay. |
| Persistence | `V2__create_complaints.sql`, canonical complaint, Flyway | EXTEND | Add optional selected coordinates and ordered image metadata in a new migration. Preserve existing rows and migrations. |
| Image validation and private storage | No complaint image processor or private artifact subsystem found in inspected sources | CREATE | Use existing runtime capabilities where they cover the approved JPEG/PNG decoding and transformation. Add complaint-owned processing, storage and reconciliation boundaries because files need durable lifecycle management outside the database. |
| Complaint form and styling | `ComplaintPage.tsx`, complaint styles, shared design system | EXTEND | Add optional controls inside the existing route and draft lifecycle. Preserve current fields, confirmation, failure recovery, focus and responsive behavior. |
| Authenticated transport | `services/api.ts`, `useCitizenAuth.ts` and existing session guards | EXTEND | Add native FormData support to centralized Fetch. Preserve existing auth response precedence, session generation checks and no automatic retries. |
| Capture and geolocation | No existing capture or geolocation feature found | CREATE | Use browser-native controls and one-shot Geolocation. Add narrowly scoped camera, preview and selection lifecycle handling inside the complaint feature. |
| Interactive map | No map library in inspected `frontend/package.json` or application source | CREATE | Prefer Leaflet in a small React lifecycle wrapper, using the existing React runtime. Verify React/TypeScript/Vite compatibility during implementation. Add a separate React binding only if needed and compatible. Lazy-load map code and isolate provider configuration. |
| Verification | `ComplaintHttpTests.java`, `complaint.spec.ts`, logout tests and existing build harness | EXTEND | Reuse isolated PostgreSQL, HTTP and Playwright patterns. Use isolated storage roots and locally mocked tiles and permissions for automated checks. |

## Backend and data sequence

1. Add the next Flyway migration, expected V3. Store an optional complete canonical coordinate pair on the complaint, with range and pairing constraints. Add complaint-owned image rows with FK, stable ordering, opaque private key, derivative metadata and ordered original SHA-256 digests for replay. Existing complaints remain valid with absent enrichment. Keep image retrieval out of this story.
2. Extend the existing POST by content type. Keep standalone JSON on its established path. Ensure multipart resolution is deferred until after authentication and authorization, including at the servlet or framework boundary. Enforce byte ceilings while streaming, including absent Content-Length, before unbounded buffering or decoding. Apply the 16 MiB full-body limit, 32 KiB JSON part limit, exact part names and approved per-file, aggregate, count and decoded-size limits. Preserve scoped 400/413/415 envelopes and sanitize diagnostics.
3. Verify candidate image bytes independently of supplied headers or names. Enforce decoded dimensions before expensive work. Hash validated original bytes in selection order, apply orientation and aspect ratio-preserving resize, strip metadata and save only the optimized derivative. Use server-generated opaque keys confined to an environment-configured persistent root, outside Git and public paths.
4. Compare normalized text, canonical coordinates and ordered digests using the existing service. Preserve the six-decimal rounding contract, original receipt, same-key conflict handling and legacy JSON equivalence. Persist complaint and image metadata atomically after the files are durable. Keep losing attempts isolated from the committed winner so concurrent retries cannot overwrite or delete committed files.
5. Coordinate cleanup with the transaction outcome and active attempts. Remove known failed artifacts when safe. Reconcile after the 24-hour grace period only after verifying that artifacts are unreferenced and no active or uncertain commit can claim them. Retain on ambiguity, including client disconnect. Document persistent volume, permissions, capacity, backup and coordinated restore. Preserve all existing storage and authorization boundaries.

## Frontend and map integration

1. Add separate Take Photo and Upload Images controls, multi-image preview, replacement and removal. Use native mobile capture where supported, explicit desktop browser capture and gallery fallback. Release camera tracks and preview resources on capture, close, navigation and logout. Keep unsent evidence and coordinates in the current form only.
2. Extend the form with explicit map activation and a separate one-shot device-location action. Start in Nagpur with no chosen point, show device accuracy, distinguish device and issue positions, and allow deliberate pin selection, adjustment and clearing by pointer or keyboard. Preserve the required manual address, city and PIN fields and manual submission when capture or maps fail.
3. Use only the approved configurable OSMF Standard raster service for the pilot. Request currently viewed tiles using normal browser caching and policy-compliant identification and referrer behavior, with visible linked attribution. Keep private payload fields, credentials and explicit coordinates out of outbound requests. Avoid bulk downloads, prefetch and offline tile storage. Document that tile URLs reveal the viewed area and that the service has no guaranteed SLA. Retain the manual flow when the provider is unavailable, disabled or incompatible with policy. [OSMF tile usage policy](https://operations.osmfoundation.org/policies/tiles/)
4. Use browser-generated multipart boundaries through centralized Fetch for enriched requests. Retain the original image bytes, selected canonical coordinates and UUID for manual retry in the active draft. Keep the US-005 uncertain-outcome acknowledgement for changed submissions and discard stale completion effects after navigation, expiry or logout. Preserve existing confirmation and plain JSON submission when enrichment is absent.

## Verification and ordering

Start with the migration and backend contract tests. Image processing, storage lifecycle and frontend capture/map controls can be developed against approved fixtures once their boundaries are established. Integrate only after owner and idempotency behaviors are verified.

| Criteria | Planned checks |
| --- | --- |
| AC-001–002, AC-008–009 | Browser and backend tests for optional and multiple photos, preview editing, capture and denial fallback, exact upload boundaries, decoder and transformation results, accessibility, responsive layout, camera cleanup and absence of browser draft storage. |
| AC-003–004, AC-012 | Mock device position and tile requests. Verify explicit activation, timeout and accuracy, keyboard pin controls, canonical coordinate boundaries, clear behavior, visible attribution, provider configuration, no prefetch or prohibited outbound data, and manual fallback. Verify localhost and HTTPS device behavior without automated traffic to production tiles. |
| AC-005, AC-010 | Verify owner association, 401/403 precedence before multipart parsing, strict parts and media handling, 32 KiB and 16 MiB boundaries including chunked requests, private paths, traversal protection and sanitized errors. |
| AC-006–007, AC-011 | Use isolated PostgreSQL and a temporary private volume. Verify upgrade over V2, unchanged JSON and receipt, replay and conflict across both transports, races, rollback, disconnect and uncertain outcomes, and that reconciliation preserves committed and in-flight files. |

Run backend build and tests, frontend lint/build and complaint, auth and logout Playwright regressions during Implement. No unresolved material decisions or prerequisite blockers were found at Plan. Tasks requires a separate request.

## Amended Plan

US-005 is complete and all fourteen clarification gaps are resolved. The [amended specification](spec.md) and [owner decisions](gap-registry.md) govern this plan. The worktree already contains the original delivery. Inspection confirmed the collapsible optional controls, standalone JSON writer, three-image streaming parser, and V3 image-order check of 0–2.

### Mandatory reuse assessment

| Capability | Existing files | Action and compatibility impact |
| --- | --- | --- |
| Integrated form and evidence | ComplaintPage.tsx, EvidencePicker.tsx, complaint-page.css and shared button styles | EXTEND for inline ordering, mandatory image state, 1–5 controls and accessible styled previews. Preserve current draft, retry and receipt logic. |
| Issue pin and device location | issue-location.tsx, IssueMap.tsx, Leaflet | EXTEND confirmed location and outage UI. REUSE approved tiles, accuracy and one-shot location controls. |
| Request and identity | ComplaintController, ComplaintMultipart, ComplaintInput, centralized Fetch, CitizenAuthenticationSecurity and ApiExceptionHandler | EXTEND scoped streaming, required inputs and lookup route authorization. REUSE Bearer handling, FormData and existing error envelopes. |
| Persistence and cleanup | ComplaintService, repository, processor, storage, reconciliation and V3 migration | REUSE existing transactions, digests and cleanup. CREATE an additive Flyway migration expanding display order from 0–2 to 0–4, preserving historical rows. |
| Reverse geocoding | No existing geocoder found. Existing auth, Fetch and complaint error infrastructure are reusable. | CREATE a complaint-owned Geoapify adapter and bounded lookup using Java HTTP facilities. EXTEND the existing form and auth generation guards. No map or provider SDK dependency needed. |
| Historical replay | ComplaintService, ComplaintRepository, ComplaintResponse and ComplaintReferences | EXTEND with a read-only path using the existing citizen/key query and normalized comparison. REUSE receipt mapping and keep new reference generation in the multipart write path. |
| Configuration and operations | backend/.env.example, application.properties and the complaint operations guide | EXTEND with placeholder-only setup, quota, timeout, attribution and privacy documentation. Keep credentials server-side. |
| Verification | ComplaintHttpTests, image/location/commit tests and Playwright | EXTEND with approved contract, integration and regression cases. Prior verification remains historical. |

### Migration and submission contract

Add V4 to replace the V3 image-order check with a named 0–4 check in one migration. Preserve keys, ownership, order and nullable historical coordinates. Leave applied migrations and historical data intact. Verify fresh migration and populated V3 upgrade. Deploy the widened constraint before the five-image writer and coordinate replacement of older JSON writers with the frontend rollout. Keep the expanded constraint during rollback if positions 3 or 4 have been stored.

Keep citizen authorization before parsing on POST /api/v1/complaints, the citizen-scoped UUID and existing 201 receipt. Require multipart for new complaints, one 32 KiB complaint JSON part, a complete validated coordinate pair canonicalized to six decimals, and 1–5 ordered JPEG/PNG images. Enforce 5 MiB per image, 25 MiB combined, 26 MiB for the actual full stream even without Content-Length, and 24 decoded megapixels. Check reverse proxy and server limits. Keep actual content validation, orientation, metadata stripping, 2048-pixel derivatives and scoped 400/413/415 behavior.

Keep strict six-field JSON parsing and its 32 KiB cap for receipt replay. A same-citizen key and exact normalized historical unenriched payload replay the original 201. A changed payload or enrichment under that key returns the existing 409. A valid unmatched JSON request returns the specified 400 envelope with errors.request set to “Photos and confirmed issue coordinates are required for new complaints”. JSON must not allocate references or write complaints or images.

Preserve transactional owner binding and multipart idempotency through canonical coordinate and ordered original digest comparison. Write private derivatives durably before commit. Retain rollback cleanup, reconciliation locks and the 24-hour grace period for abandoned files. Committed, active and uncertain files stay protected.

### Integrated form and Geoapify

Use one form ordered Title, Category, Description, Photographic evidence, Issue location and map, Address, City and PIN, then Cancel and Submit Complaint. Keep responsive controls, required labels, error/loading feedback, the live photo counter and individual remove and replace. Keep drafts, evidence and retry keys in memory. Reuse generated multipart boundaries, manual retries and auth generation guards.

Require deliberate confirmation of the issue pair. Show the fresh GPS fix and accuracy, allow map selection without GPS, and treat Nagpur as a viewport only. During tile outages allow explicit confirmation of a valid fix or of known manually entered coordinates. Preserve drafts and block submission without confirmation. Keep approved OSMF attribution and tile behavior.

Plan a separate same-origin citizen-only JSON lookup, proposed POST /api/v1/complaints/address-lookup, with coordinate validation and optional address, city and PIN suggestions in existing response conventions. Call Geoapify only after disclosure and confirmation. Send only the selected pair and service credential to a fixed approved HTTPS destination. Do not log sensitive coordinates, keys or upstream URLs containing them. Use backend environment configuration, bounded request timeouts and a deployment-wide free-tier quota budget. Plan a single quota owner for the pilot. No paid fallback. Keep lookup outside submission transactions. Add a placeholder to backend/.env.example during implementation and document attribution and privacy.

Skip lookup during dragging and ignore stale results on new selection, logout or navigation. A deliberate pin or fresh current-location selection clears and replaces all three address fields, including prior edits, with only usable returned values; manual edits after that response remain local and do not move the pin. Partial results, missing keys, quota exhaustion and outages leave manual address entry available.

### Regression strategy and sequencing

Begin with migration and HTTP fixtures, then the new write/replay boundary. Form work and mocked lookup can proceed once their data contracts are defined. Integrate before running full regression verification.

| Criteria | Planned checks |
| --- | --- |
| AC-001–002, AC-009 | One through five images, zero and six rejection, final removal, replacement/order, exact and over-limit bytes, pixel and media validation, derivative metadata and camera lifecycle. |
| AC-003–004, AC-008, AC-012 | Desktop/tablet/mobile form and keyboard behavior, GPS permission/timeout/accuracy, both outage paths, validity and explicit confirmation, draft retention, OSMF attribution and tile activation/cache. Include secure-context native device checks. |
| AC-005–007, AC-010–011 | Populated V3 upgrade, authorization precedence, exact historical replay and zero writes, cross-citizen isolation, chunked stream boundaries, concurrent multipart replay, changed-payload conflict, failed/disconnected writes and uncertain artifact retention. |
| AC-013 | Mock partial results, outages, timeout, missing key and quota failures. Verify no lookup during drag, stale response guards, credential and payload isolation, manual entry and overwrite consent. |
| Regression | Run Maven verify on isolated PostgreSQL with private temporary storage, frontend lint/build and Playwright including live localhost API, registration, login, profile, logout and complaints. Mock external providers. Carry forward original outstanding checks until verified. |

No clarification blockers remain. Await a separate Tasks request.

