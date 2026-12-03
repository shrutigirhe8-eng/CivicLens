# US-006 — Clarification decisions

The owner-approved dynamic address amendment supersedes the earlier GAP-009 and GAP-012 interaction details for GPS, map and address suggestions. Deliberate GPS selection, click and drag end confirm the selected point and trigger automatic lookup. Address fields refresh even after previous edits, with advance disclosure; no second overwrite confirmation is required after the deliberate location action. Known coordinates retain explicit confirmation. Provider, credential, privacy, rate and timeout decisions and historical replay still apply. Missing Geoapify configuration and provider failures are surfaced as safe lookup errors while manual entry remains available. No additional material requirement gap was identified.

All eleven decisions are resolved. The retained options show the decision history. Approved decisions govern where they differ from the original options.

## GAP-001 — Image limits

**Traceability** FR-002–003, AC-001–002.

- **A.** JPEG and PNG, up to 3 photos, 5 MiB each, 15 MiB combined, 24 megapixels per image.
- **B.** Also accept static WebP, up to 5 photos, 8 MiB each, 40 MiB combined, 32 megapixels per image.

**Recommendation and impact** A keeps browser and server resource demands lower. B accepts more originals but needs broader decoder coverage and more storage.

**Dependencies** GAP decisions 003, 005, 011.

**Owner selection** A. **Resolution status** Resolved.

**Owner decision** JPEG and PNG only, optional, up to 3 images, 5 MiB each, 15 MiB combined and 24 megapixels per decoded image.

## GAP-002 — Camera capture

**Traceability** FR-002–003, AC-001–002, AC-008.

- **A.** Separate camera and gallery controls. Use the native camera picker where supported and an explicitly started browser camera on supported desktops. Stop video tracks on close, capture, navigation or logout.
- **B.** Use the same explicitly started in-page camera on all supported devices, with gallery fallback.

**Recommendation and impact** A fits native mobile workflows with two paths to verify. B gives a consistent preview but requires camera permission and lifecycle handling on every platform.

**Dependencies** GAP decisions 001, 003, 011.

**Owner selection** A. **Resolution status** Resolved.

**Owner decision** Separate Take Photo and Upload Images controls. Native mobile capture where supported and opt-in desktop camera. Stop every track on capture, close, navigation or logout. Keep gallery fallback.

## GAP-003 — Image processing

**Traceability** FR-003, FR-008, AC-002, AC-005.

- **A.** Verify and decode on the server, apply orientation, resize to at most 2048 pixels on the longest edge without upscaling, and re-encode without metadata. Keep only the derivative.
- **B.** Apply orientation and strip metadata with server re-encoding at native dimensions. Keep only the derivative.

**Recommendation and impact** A reduces stored data and removes embedded location metadata. B preserves more fine detail with greater storage and processing cost. Both enforce decoded-image limits and reject unsupported or corrupt content.

**Dependencies** GAP decisions 001, 004, 007.

**Owner selection** A. **Resolution status** Resolved.

**Owner decision** Validate actual content, correct orientation, preserve aspect ratio and re-encode stripped of metadata at up to 2048 pixels on the longest side without upscaling. Store only the optimized derivative.

## GAP-004 — Storage, metadata and retrieval

**Traceability** FR-007–008, AC-005, AC-007.

- **A.** Use a private persistent filesystem volume for a single-instance deployment. Store nullable issue coordinates on the complaint and image rows with opaque storage key, media type, byte size, dimensions and order. Keep committed evidence with its complaint. Defer retrieval routes.
- **B.** Use private object storage with the same schema and retention. Add a citizen-owner-only read endpoint for this story with private caching and no raw storage URLs.

**Recommendation and impact** A avoids a storage vendor and read API. It requires persistent storage, backup and coordinated restore. B supports shared storage across instances but adds credentials, recurring costs and a new authorization surface. Neither option grants administrator access.

**Dependencies** GAP decisions 003, 005–007, 009, 011.

**Owner selection** A. **Resolution status** Resolved.

**Owner decision** Use an environment-configured private persistent filesystem and the proposed coordinate and metadata model. Use opaque server-generated keys and document volume, backup and restore requirements. Defer retrieval to US-008. Keep storage outside Git and static directories and expose no path or public URL.

## GAP-005 — Submission transport

**Traceability** FR-001, FR-007–009, AC-005–007.

- **A.** Add multipart to the existing POST. Use one bounded JSON part for complaint fields and optional issue coordinates, and repeated image parts. Preserve legacy JSON, its 32 KiB limit and the existing 201 receipt. Scope enriched size and validation errors to multipart.
- **B.** Stage authenticated uploads with owner-bound expiring opaque handles, then submit enriched JSON with coordinates and handles through a separate versioned contract, using the same complaint service and receipt shape.

**Recommendation and impact** A keeps one citizen submission operation and preserves legacy clients. B can retry files individually but adds upload state, endpoints and cleanup obligations. Both retain authorization before body handling and require an approved enriched error contract.

**Dependencies** GAP decisions 001, 004, 006–007, 011.

**Owner selection** A. **Resolution status** Resolved.

**Owner decision** Add multipart to the existing POST with a 32 KiB JSON complaint part and repeated images file parts. Use browser-generated boundaries. Preserve the existing JSON-only contract, Bearer authorization, idempotency and 201 receipt. See the enriched contract in spec.md.

## GAP-006 — Failure consistency

**Traceability** FR-009, AC-006.

- **A.** For either transport, require durable private files before the complaint transaction commits, delete files from failed attempts when safe, and reconcile abandoned files and handles after a 24-hour grace period. Exclude in-flight uploads and committed evidence from cleanup.
- **B.** Use a recoverable pending state and reconciliation worker to finalize staged files. Return 201 only when the complaint and evidence are durable and complete. Reconcile abandoned pending attempts within 24 hours.

**Recommendation and impact** A permits synchronous confirmation and bounds crash leftovers with reconciliation. B offers more explicit crash recovery state but adds lifecycle complexity and may delay confirmation.

**Dependencies** GAP decisions 004–005, 007.

**Owner selection** A. **Resolution status** Resolved.

**Owner decision** Make private files durable before commit. Clean failures when safe and reconcile abandoned files after 24 hours. Protect committed and in-flight evidence and defer deletion when the commit result is uncertain. Client disconnect is not a deletion criterion.

## GAP-007 — Idempotency

**Traceability** FR-009, AC-006–007.

- **A.** Compare normalized text, canonical issue coordinates and the ordered content digests of validated original uploads. For staged uploads compare digests, independent of handles. Preserve citizen-scoped UUID, 201 replay and changed-payload 409.
- **B.** Compare canonical coordinates and ordered digests of normalized derivatives, using a stable, versioned transformation policy.

**Recommendation and impact** A distinguishes exact original content and avoids encoder changes affecting replay. B can treat different originals as equivalent after processing but ties the contract to the transformation version. Both preserve atomic commit, image uniqueness on replay and legacy equivalence for absent enrichments.

**Dependencies** GAP decisions 003–006, 009.

**Owner selection** A. **Resolution status** Resolved.

**Owner decision** Compare normalized fields, canonical coordinates and ordered SHA-256 digests of validated originals. Preserve citizen-scoped UUIDs, 201 replay, 409 on change, atomic persistence, replay uniqueness and equivalence with legacy submissions when enrichment is absent.

## GAP-008 — Map provider and privacy

**Traceability** FR-005, FR-010, AC-003–004, AC-008.

- **A.** Use a configurable contracted tile provider with approved budget, coverage, attribution and privacy terms. Load it on explicit map interaction and send no complaint text, identity or exact coordinate fields to the provider. Approve the inference risk from requested tile areas.
- **B.** Use self-hosted licensed tiles for the approved region, with required attribution, hosting budget and coverage maintenance.

**Recommendation and impact** A reduces operating burden but requires provider selection and approval of fees and viewport privacy. B avoids third-party tile traffic but needs infrastructure and dataset upkeep. Both retain manual submission during outages. OSM Foundation public tiles are best-effort and policy-bound. [OSMF tile policy](https://operations.osmfoundation.org/policies/tiles/)

**Dependencies** GAP decisions 009–011.

**Owner selection** Modified A with A1, explicitly approved 2026-12-03. **Resolution status** Resolved.

**Exact provider proposal · A1** OpenStreetMap Foundation Standard raster tiles at `https://tile.openstreetmap.org/{z}/{x}/{y}.png`, for a low-volume pilot only. The global basemap includes India and Nagpur. Coverage detail depends on local contributions and completeness is unverified. No API key or paid subscription is required for policy-compliant use. Service is best-effort and access can be restricted. Make the URL configurable and disable the provider if usage exceeds policy or the privacy terms cannot be met.

Display linked © OpenStreetMap contributors attribution. Use ordinary on-demand tile requests, preserve the required browser referrer with origin-only cross-origin disclosure, respect cache headers and avoid tile prefetch or offline downloads. Tile requests reveal the viewed tile area and may disclose network metadata including IP address and referrer. Never send authorization, complaint text, identity or explicit coordinate fields. Enable only after approval and only for use consistent with the provider's restriction on submitting confidential or personal data. Preserve manual submission if the provider is disabled or unavailable. [Tile usage policy](https://operations.osmfoundation.org/policies/tiles/) · [Privacy policy](https://osmfoundation.org/wiki/Privacy_Policy#Personal_data_we_receive_automatically) · [Attribution](https://www.openstreetmap.org/copyright)

**Alternative · B1** Decline the external pilot and nominate a self-hosted India tile source. This avoids third-party tile requests and adds infrastructure and maintenance. The exact dataset, licensing, coverage and hosting approval would remain open.

**Owner decision** Prefer Leaflet and compatible React integration subject to reuse assessment. Use A1 for the low-volume pilot subject to OSMF policy, visible attribution, compliant identification and caching, and no bulk downloading, prefetching or offline tile storage. Keep the provider configurable. India is the initial region and Nagpur the initial center with no selected pin. Load only on explicit interaction. Send no complaint text, citizen identity or explicit issue coordinate fields. Document viewport privacy and the absence of a guaranteed SLA. Preserve manual submission during outages. No paid subscriptions, unapproved credentials or unapproved external services.

## GAP-009 — Location selection

**Traceability** FR-004–006, AC-003–005.

- **A.** Make coordinates optional throughout. Request a single fresh fix with a 10-second timeout, display its accuracy in meters and require deliberate use or adjustment of the issue pin. Store only the selected pair, rounded to six decimal places after range validation. Provide clear and keyboard-operable selection.
- **B.** Use the same optional flow with a 20-second high-accuracy request and five decimal places. Require citizen confirmation for any device fix, including low-accuracy results.

**Recommendation and impact** A balances responsiveness and pin detail. B requests a longer fix and stores less precision. Both reject partial pairs and preserve manual submission when device or map access fails. Define the initial map extent for the selected service region.

**Dependencies** GAP decisions 007–008, 010–011.

**Owner selection** A. **Resolution status** Resolved.

**Owner decision** Optional selected coordinate pair only. Use a fresh, one-shot device fix with a 10-second timeout and display accuracy. Require deliberate pin selection or confirmation, adjustment and clearing, with keyboard operation. Validate ranges before rounding to six decimal places and reject partial pairs. Never persist the device fix separately or track continuously.

## GAP-010 — Address precedence

**Traceability** FR-005, AC-003–004.

- **A.** Defer reverse geocoding. Keep address, city and PIN manual and authoritative.
- **B.** Offer an explicit address lookup for the selected pin. Show suggestions and apply only after citizen confirmation. Manual edits take precedence.

**Recommendation and impact** A preserves the existing validation and avoids address disclosure to a geocoding provider. B can reduce typing but needs provider approval, quota and handling for inaccurate or incomplete suggestions.

**Dependencies** GAP decisions 008–009, 011.

**Owner selection** A. **Resolution status** Resolved.

**Owner decision** Defer reverse geocoding. Keep manual address, city and PIN required and authoritative.

## GAP-011 — Security, quotas and environments

**Traceability** FR-003, FR-008–010, AC-002, AC-005–008.

- **A.** Enforce authorization before enriched body handling, streaming byte and decoded-image ceilings, private storage and sanitized errors. For multipart under GAP-001 A, cap the entire request at 16 MiB. Under staged transport scope equivalent byte limits per upload and aggregate session. Use HTTPS in production and for remote device testing, with loopback development and permission-denial tests. Start without a citizen quota for one-request multipart.
- **B.** Apply the same baseline, plus approved per-citizen request and storage quotas with a documented limit response and retry behavior.

**Recommendation and impact** A limits resource use without changing legacy behavior. Staging still needs an outstanding-handle ceiling and expiration. B helps manage abuse at the cost of operational limits and false positive risk. Secure context and permissions affect geolocation and browser camera. [MDN secure context features](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts/features_restricted_to_secure_contexts)

**Dependencies** GAP decisions 001–006, 008–009.

**Owner selection** A. **Resolution status** Resolved.

**Owner decision** Authorize before enriched body parsing. Enforce streaming 16 MiB total multipart cap regardless of declared length, the existing 32 KiB standalone JSON cap, decoded-image limits, private storage and sanitized errors. Require HTTPS in production and remote device testing. Support localhost development and verify denial fallback. No per-citizen upload quotas.

## Amendment clarification

Historical GAP-001 through GAP-011 record the original approvals. The amended specification takes precedence where the owner revised those requirements. All fourteen gaps are resolved.

### GAP-012 — Reverse-geocoding provider and data sharing

**Links** FR-011, AC-013. The tile approval covers tile delivery. A reverse lookup discloses the selected coordinate to a separate service and needs approval of provider, request boundary and privacy impact.

- **A — Geoapify Free through CivicLens backend (recommended).** Use its reverse API through an authenticated same-origin endpoint after explicit pin confirmation with advance disclosure and an option to enter the address manually. Send only the selected coordinate pair and configured service credential. Keep the key server-side, add bounded timeouts and quota enforcement, suppress coordinate/key logging and ignore stale responses. Populate only usable provider-returned components. Add Geoapify and required data-source attribution. The free tier currently offers 3,000 credits/day and up to five requests/second, with one credit per lookup and best-effort support. Its privacy policy describes retaining request data and IP metadata, usually at most 24 hours for successful requests. Coordinates may identify private locations. Confirm Indian locality and PIN quality using representative synthetic/public fixtures before release. [Reverse API](https://apidocs.geoapify.com/docs/geocoding/reverse-geocoding/) · [Pricing](https://www.geoapify.com/pricing/) · [Credit costs](https://www.geoapify.com/pricing-details/) · [Privacy policy](https://www.geoapify.com/privacy-policy/)
- **B — CivicLens-hosted Nominatim for India.** No external lookup-service disclosure and no vendor per-request quota. Requires separate infrastructure approval, India data import and refresh, hosting capacity, operational ownership and attribution. Returned address fields depend on source coverage. [Nominatim documentation](https://nominatim.org/release-docs/latest/api/Reverse/)

A offers a low-cost pilot with bounded usage and an outage fallback. Hosting under B provides more control and adds ongoing infrastructure and maintenance. Public OSMF Nominatim is unsuitable for sending potentially confidential coordinates under its privacy requirements. [Public Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/)

**Dependencies** GAP-014 determines how to confirm a location when tiles fail. **Owner selection** A, approved for the low-volume pilot. **Resolution status** Resolved.

Use backend environment configuration and a placeholder in `.env.example`. Keep credentials server-side and out of source control. Send only confirmed coordinates and the service credential. Automatically populate available address, city and PIN values, retain editability, require confirmation before replacing citizen edits, discard stale responses and avoid lookups during pin dragging. Configure timeouts and enforce provider limits. Missing credentials, quota exhaustion, outages and incomplete results leave manual entry available. Document attribution, privacy, configuration and usage limits. No paid subscription or expenditure is authorized.

### GAP-013 — Legacy JSON errors and historical replay

**Links** AC-007, AC-010–011. New JSON writes are disallowed. Choose the public error contract and decide whether historical clients can recover a previously committed receipt.

- **A — Reject JSON with HTTP 415 (recommended).** After authorization, return the existing unsupported-media envelope for JSON on the submission route. Remove JSON write and replay handling from the route. Existing rows remain readable through their applicable future interfaces. The simplified contract requires older clients to update and prevents recovery of an original unenriched submission through JSON replay.
- **B — Replay-only JSON compatibility.** Keep the original 32 KiB JSON parser for matching a previously committed unenriched receipt by citizen and key. Return the original 201 for an exact match and 409 for a changed payload under an existing key. An absent key record returns 400 with the standard validation envelope and the message that photos and coordinates are required. Perform lookup only and never create a row. Preserves historical retry recovery and retains a second media path to test and operate.

A gives new clients a single media contract. B preserves exact historical retry recovery. **Dependencies** Affects submission routing, idempotency regression fixtures and documentation. **Owner selection** B. **Resolution status** Resolved.

Keep strict JSON validation and the 32 KiB limit. An exact eligible historical match returns the original 201 receipt. Changed payload under an existing citizen-scoped key returns the existing 409. A valid JSON request with no eligible match and no payload conflict returns the 400 response defined in the amended specification. JSON replay is read-only. New complaints require multipart, 1–5 images and confirmed coordinates. Preserve existing records as stored.

### GAP-014 — Confirmation during tile outages

**Links** FR-005–006, AC-004, AC-012. A GPS or tile failure previously allowed submission without coordinates. Mandatory confirmation requires an explicit fallback when no basemap is visible.

- **A — Allow confirmation of real coordinates without tiles (recommended).** Retain a confirmed pin or allow confirmation of a visibly labeled valid GPS fix. When GPS and tiles both fail, offer accessible manual entry of a genuinely known issue coordinate pair and confirm it explicitly. If none is available, keep the draft and prompt to retry. This preserves the mandatory pair and part of the previous outage fallback.
- **B — Require working map selection or a previously confirmed pin.** Preserve the draft and offer retry if the tiles fail before confirmation. Simpler citizen workflow and stronger visual verification, with more cases where a complaint cannot be submitted during an outage.

**Dependencies** GAP-012 applies only after valid deliberate confirmation and must allow manual address entry during lookup failure. **Owner selection** A. **Resolution status** Resolved.

During a tile outage, allow explicit confirmation of a valid GPS fix or a manually entered known coordinate pair. Display available GPS accuracy. Validate ranges on both sides and never confirm defaults or fabricated coordinates. Preserve the draft if no valid pair can be obtained and block submission until confirmation.

