# US-006 — Complaint Image Upload and Location

## Targeted dynamic address amendment

For FR-004–006 and FR-011, this owner-approved behavior supersedes the prior extra confirmation and field overwrite confirmation steps. **Use Current Location** performs one fresh geolocation request, selects that fix, centers the map and immediately requests address suggestions. Selecting a point with a map click, draggable marker release or keyboard map-center action is deliberate confirmation. The citizen can review or change the selected coordinates before submitting. Known coordinates remain a confirmed manual fallback during map outages. The default viewport and passive map zoom or pan never select a location.

Disclose that a deliberate location change sends the selected pair to Geoapify and refreshes Address, City and PIN Code, including citizen edits. Debounce map changes and look up only after a drag ends. Clear all three address fields on selection, populate only returned values, and ignore outdated results. Manual text edits never move the pin or trigger a lookup. Keep missing fields editable when the current lookup finishes. Show GPS and lookup progress, populated and fallback messages. Block submission during the latest lookup and without confirmed coordinates. Keep the backend lookup and complaint contracts, auth, key boundaries, provider limits and photo requirements.

**Revised AC-003, AC-004, AC-012 and AC-013** verify GPS auto-selection and refresh, drag/click and repeated GPS lookup, debounce and passive-map behavior, final submitted coordinates, stale-response isolation, partial results without stale fields, manual details, location denial/timeout, provider failure and pending submission protection. AC-001 and AC-009 continue to cover 1–5 photo validation.

**Clarification status** All eleven decisions are resolved in the [gap registry](gap-registry.md).

**Actor and dependency** Authenticated citizen using the [US-005 complaint submission flow](../US-005-civic-complaint-submission/spec.md), with the existing citizen authentication and logout behavior.

## User story

As an authenticated citizen, I want to capture or upload photographic evidence and provide the geographical location of a civic issue so that the concerned authorities can understand and locate the reported problem accurately.

## Scenarios

- A citizen selects or captures several photos, reviews previews and removes or replaces an image before submitting.
- A citizen explicitly requests their current location and then selects or adjusts the issue location on the map. The form distinguishes the two locations and preserves the manual address fields.
- Camera or location access is denied, unsupported or unavailable. The citizen can select existing photos or continue without images and submit using the manual address fields without coordinates.
- A recoverable failure leaves the active draft available for correction or retry. Logout or navigation discards unsent client state, and stale responses cannot affect a departed form or a subsequent session.

## Functional requirements

| ID | Requirement |
| --- | --- |
| FR-001 | Extend the existing protected `/complaints/new` form and retain the complaint reference and confirmation experience. Reuse the complaint module, citizen auth and authorization, validation and error conventions, auth hook, central Fetch client and green-and-white design system. |
| FR-002 | Allow supported camera capture and gallery or filesystem selection. Support multiple optional photographs, previews before submission and removal or replacement. Keep unsent images out of browser storage. |
| FR-003 | Validate supported image formats, sizes and counts on both sides. Verify actual image content on the backend independently of filenames and declared media types. Handle unsupported devices, permission denial and invalid files with accessible feedback and fallback controls. |
| FR-004 | Use browser Geolocation to capture latitude and longitude only after an explicit citizen action. Do not continuously track location. Distinguish a device-provided current location from the selected issue location. |
| FR-005 | Display the selected issue location on an interactive map. Allow manual pin selection or adjustment, including independently of device location. Retain address, city and PIN code and allow manual complaint submission without coordinates when device location is denied or unavailable. |
| FR-006 | Accept an optional complete issue coordinate pair. Validate latitude within −90 to 90 and longitude within −180 to 180, inclusive. Reject partial pairs and non-finite values, and round after validation to six decimal places. |
| FR-007 | Introduce complaint image metadata and issue coordinates in the canonical complaint data model using the next available Flyway migration. Associate evidence with the correct complaint and authenticated owner. Existing complaints without images or coordinates remain compatible. |
| FR-008 | Prevent unauthorized image access, path traversal and unsafe uploads. Keep internal filesystem paths and storage credentials out of responses and client-visible errors. |
| FR-009 | Prevent orphaned image records and files when submissions fail. Preserve unique complaint references, owner binding and existing submission guarantees, including retry and concurrency semantics. Reconcile idempotency with images and coordinates. |
| FR-010 | Provide responsive, accessible capture, upload, preview and location controls on desktop, tablet and mobile. Show loading, validation, permission and failure states. Preserve recoverable complaint inputs, prevent duplicate dispatch and retain logout and stale-request protections. |

## API and persistence boundaries

The current [US-005 contract](../US-005-civic-complaint-submission/spec.md#api-contract) is authenticated citizen `POST /api/v1/complaints` with JSON, six approved fields, a 32 KiB body limit and citizen-scoped UUID `Idempotency-Key`. It returns the committed reference in the existing 201 envelope. Matching normalized retries replay the committed result. A different payload with the same key returns 409.

Preserve the legacy JSON flow and existing records without evidence or coordinates. The backend determines ownership from the citizen principal. See the enriched multipart contract below.

## Repository baseline

US-005 is recorded complete. The complaint controller currently validates a bounded JSON body, the complaint service compares normalized input for replay, and `V2__create_complaints.sql` holds the complaint and citizen-scoped key. No complaint image or geolocation integration was found in the inspected application source. V1 and V2 are the migrations currently present. Recheck the next version at implementation. The existing complaint form, Fetch client, auth generation guards, and complaint browser and HTTP test harnesses are reuse points. Preserve existing working-tree changes.

## Acceptance criteria

| ID | Observable outcome |
| --- | --- |
| AC-001 | A verified citizen can submit without photos, or capture/select multiple approved images, preview them and remove or replace them. The committed evidence corresponds to the final selection. |
| AC-002 | Verify frontend and backend format, count and size boundaries, including one over each approved limit. A file with valid-looking metadata and invalid content is rejected by the backend. Unavailable cameras or denied access show a usable fallback. |
| AC-003 | No geolocation request occurs before a citizen activates the control. A successful request captures coordinates once. The map allows independent pin changes, distinguishes current and issue locations, and leaves manually entered address fields intact under the approved precedence rules. |
| AC-004 | Denied or unavailable device location leaves manual submission usable without coordinates. Test valid coordinate boundaries and rejection of out-of-range or malformed values, including the clarified precision and pairing rules. |
| AC-005 | Verify that evidence and selected issue coordinates attach to the authenticated owner's committed complaint. Unauthorized access is denied. Tests cover traversal attempts, invalid image content and exposure of internal paths or credentials. |
| AC-006 | Inject failure before completion and verify that complaint/image associations and stored files satisfy the approved cleanup contract. Repeated or concurrent matching retries create one complaint and no duplicate evidence. A changed enriched payload follows the clarified conflict contract. |
| AC-007 | Existing JSON submissions and complaints without evidence or coordinates remain compatible. Successful submissions show the committed reference and existing confirmation. Verify upgrade from the existing Flyway history. |
| AC-008 | Verify keyboard access, labels, previews, removal, map selection and feedback on desktop and representative tablet/mobile layouts. Recoverable errors preserve the active draft. Test duplicate activation, logout, stale responses and absence of unsent images in browser storage. |
| AC-009 | Verify the approved 3-photo, 5 MiB, 15 MiB, 24-megapixel and 2048-pixel rules, including metadata removal and orientation. Verify camera track cleanup on capture, close, navigation and logout. |
| AC-010 | Exercise the exact 16 MiB multipart and 32 KiB JSON-part limits and over-limit behavior, including absent Content-Length. Verify authorization precedence, invalid part names and counts, error envelopes and unchanged standalone JSON behavior. |
| AC-011 | Verify ordered original-byte replay comparison, coordinate canonicalization, legacy equivalence and conflict results. Simulate interrupted and uncertain commits, verify grace-period cleanup, and confirm committed and in-flight evidence are protected. |
| AC-012 | Verify India/Nagpur initial display without a selected pin, no tile load before explicit activation, visible attribution, configurable provider, compliant request identification and browser caching, and absence of unauthorized data, prefetch or offline storage. Verify device accuracy display, keyboard selection, clearing and manual submission on tile failure. |

## Approved evidence and location behavior

- Accept optional JPEG and PNG only, up to three images, 5 MiB each and 15 MiB combined, with a 24-megapixel decoded limit per image. Validate both client and server limits and verify actual content on the server. Correct orientation, preserve aspect ratio, resize to at most 2048 pixels on the longest edge without upscaling, and re-encode without metadata. Retain only optimized derivatives.
- Provide separate Take Photo and Upload Images controls. Use native mobile capture where supported, and explicitly activate desktop browser capture. Stop every camera track on capture, close, navigation or logout. Preserve gallery fallback and previews, removal and replacement. Keep unsent files in memory.
- Store derivatives on an environment-configured private persistent filesystem outside public static directories and Git. Use server-generated opaque keys. Store nullable selected issue coordinates on the complaint and image rows with complaint association, opaque key, derivative media type, byte size, dimensions and display order. Preserve original-byte digests as replay metadata. Document persistent-volume, backup and restore requirements. Image retrieval is deferred to US-008. Return no paths or public image URLs.
- Make files durable before the complaint and image metadata commit. Clean known failed attempts when safe. Reconcile abandoned artifacts after a 24-hour grace period, excluding in-flight work and committed evidence. A client disconnect or uncertain commit outcome cannot justify deletion. Resolve ownership and commit state before cleanup.
- Request one fresh device fix only after an explicit action, with a 10-second timeout and accuracy shown. Device and issue pins are distinct. Require deliberate selection or confirmation, keyboard-operable adjustment and clearing. Store only the selected optional pair. Validate ranges before rounding to six decimal places. No continuous tracking or separate device-location persistence. Address, city and PIN remain required and authoritative. Reverse geocoding is deferred.
- Prefer Leaflet with compatible React integration subject to the mandatory reuse assessment. Use the approved OSMF Standard raster service only for the low-volume pilot and keep the tile provider configurable. Initial service region is India. Center on Nagpur without creating a selection. Load visible tiles only after explicit interaction. Provide visible linked attribution, preserve compliant browser identification and referrer, and respect normal HTTP caching. Prohibit bulk downloads, prefetching and offline tile storage. Send no complaint text, identity or explicit issue coordinate fields. Document that tile requests may reveal the viewed area and that service has no guaranteed SLA. Preserve manual submission when tiles are unavailable or disabled. [OSMF tile usage policy](https://operations.osmfoundation.org/policies/tiles/)
- Require HTTPS in production and remote device testing. Support localhost development and permission-denial testing. Add no citizen-specific upload quotas.

## Enriched multipart API contract

`POST /api/v1/complaints` uses the existing verified citizen Bearer authorization and citizen-scoped UUID `Idempotency-Key`. Authorize before parsing or validating the enriched body. Require a browser-generated multipart boundary for browser requests.

| Part | Contract |
| --- | --- |
| `complaint` | Exactly one `application/json` part, at most 32 KiB. Accept the six existing complaint fields and optional JSON-number fields `latitude` and `longitude`. Omit both when no pin is selected. Reject explicit nulls, partial pairs, non-finite values and values outside the specified ranges. Compare and store the pair rounded to six decimal places, with half ties away from zero and signed zero treated as zero. Preserve existing strict JSON rules and field validation. |
| `images` | Zero to three repeated file parts in selection order. Enforce the approved JPEG/PNG, per-file, aggregate and decoded limits. Validate detected image content independently of client filenames and media headers. |

Cap the entire multipart body, including boundaries and part headers, at 16 MiB even when Content-Length is absent. Reject unknown parts and duplicate complaint parts. Return the unchanged 201 receipt and committed reference. Existing standalone JSON retains its exact US-005 contract and 32 KiB ceiling.

| Status | Enriched response |
| --- | --- |
| 400 | Existing validation envelope with message `Validation failed`. Use field keys for complaint/coordinate errors and `images` for malformed or corrupt images, count violations, and decoded-pixel violations. Use `request` for malformed multipart, missing/duplicate/unknown parts or invalid idempotency header. |
| 401 / 403 | Existing authentication and authorization responses, before body parsing. |
| 409 | Existing changed-payload idempotency response. |
| 413 | Existing error envelope with message `Request body too large` for multipart body, JSON part, per-file byte or combined file-byte limit breaches. |
| 415 | Existing error envelope with message `Unsupported media type` for unsupported request or JSON-part media type, or an image detected to be outside the allowlist. |
| 500 | Existing generic unexpected error response. No filenames, internal paths, keys or decoder diagnostics in errors. |

Compare normalized complaint fields, canonical coordinates and ordered SHA-256 digests of validated original image bytes. An equivalent legacy JSON and empty-enrichment multipart request replay the same committed 201. Changed content, order or canonical coordinates returns 409 for the same citizen and key. Matching concurrent retries create one complaint without duplicate image rows or committed files. Failure preserves the prior US-005 retry, logout, stale-response and atomicity guarantees.

## Provider approval record

The owner approved OSMF Standard raster tiles on 2026-12-03 under [GAP-008](gap-registry.md#gap-008--map-provider-and-privacy). The authorization is limited to policy-compliant low-volume pilot use.

## Out of scope

AI-based image analysis, automatic complaint categorization, AI-based priority, video and audio uploads, complaint history and status tracking, administrator complaint management, automatic department assignment, continuous location tracking and notifications.

## Owner-approved amendment recorded 2026-12-03

This section supersedes earlier optional-evidence, optional-coordinate, 3-image, 15 MiB combined, 16 MiB multipart, no-geocoding and legacy-new-write requirements. Earlier text records the original delivery baseline. All fourteen clarification gaps are resolved. The final decisions below govern the amended behavior.

- **FR-001, FR-010** — Use one protected form ordered Title, Category, Description, Photographic evidence, Issue location and map, Address, City and PIN, then Cancel and Submit Complaint. Remove the collapsible evidence side panel. Keep responsive green-and-white styling, existing heading, navigation and illustration, accessible required labels, inline errors, focus and camera/upload/location/lookup progress states. Reuse styled controls, icons and typography.
- **FR-002, FR-003** — Require 1–5 valid JPEG or PNG originals. Enforce 5 MiB per image, 25 MiB combined, 24 decoded megapixels per image and actual content validation. Keep the 2048-pixel optimized derivative, orientation correction, metadata removal and private storage. Style Take Photo and Upload Images, support multi-select, responsive thumbnails, individual Remove and Replace, and a live count. A removed final photo blocks submission. Keep unsent images in memory.
- **FR-004–FR-006** — Require a deliberately confirmed issue coordinate pair for every new complaint. Detect Current Location requests a fresh fix on explicit activation, displays accuracy and shows the result on the existing Leaflet map. Allow confirmation or pin adjustment, including manual selection when GPS is denied, inaccurate or unavailable. Validate ranges and retain six decimal places. Store only the selected issue coordinates. Keep OSMF tile controls and attribution.
- **FR-011** — Reverse-geocode selected issue coordinates through an explicitly approved provider. Populate only returned address, city and PIN values. Allow review and edits; a deliberate map-pin change or fresh current-location action intentionally refreshes all three values, including prior manual edits, with advance disclosure. Accept manual entry for missing values and lookup failures. Address, city and PIN remain required. Provider approval and tile outage behavior are tracked in GAP-012 and GAP-014.

### Amended submission contract

Keep citizen Bearer authorization, POST /api/v1/complaints, the citizen-scoped UUID Idempotency-Key, the 32 KiB application/json part named complaint, repeated images parts, and the existing 201 receipt. Require a valid complete coordinate pair and 1–5 images for every new write. Cap the entire multipart stream at 26 MiB, including requests without Content-Length. Preserve existing field validation, standardized envelopes, authentication precedence, 413 size handling, 409 payload conflict, atomic persistence, reference generation and orphan protection. The JSON-only path cannot create a new complaint. The historical replay and exact error contract are defined below under GAP-013. Preserve historical complaints, evidence, coordinates and receipts as stored. Use an additive Flyway migration for the existing 0–2 display-order constraint and leave applied migrations intact.

### Acceptance criteria changes

| Criteria | Amended verification |
| --- | --- |
| AC-001–002, AC-009 | One to five valid images succeed, zero and six fail, removing the last image prevents submission, and only the final order is committed. Verify JPEG/PNG content, 5 MiB and 25 MiB limits, decoded pixels, derivative size, orientation, metadata and camera cleanup. |
| AC-003–004, AC-012 | Verify explicit GPS detection, accuracy, timeout, permission denial, manual pin selection, confirmation, clearing, valid ranges and exact precision. No confirmed pair means no submission. Verify approved tile activation, attribution, outage fallback and keyboard selection. |
| AC-005–007, AC-010–011 | Retain auth, ownership, idempotency, rollback, cleanup, strict multipart and response checks. Verify 26 MiB actual stream and 32 KiB JSON-part boundaries. JSON cannot create a complaint. Test the approved historical replay decision and verify V3→V4 preserves historical rows and image ordering. |
| AC-008, AC-013 | Verify integrated field order, actions at bottom, desktop/tablet/mobile layout, keyboard/focus, drafts and stale-result handling, lookup progress, partial/failing responses, and protection of edited address values. |


### Final clarification decisions

**GAP-012 / FR-011 / AC-013** — Geoapify Free is approved for the low-volume pilot through a citizen-authenticated, same-origin backend lookup. Disclose that a deliberate location selection sends the selected coordinates for lookup and offer manual entry. Send only the explicitly confirmed issue latitude and longitude and service credential. Keep the key in backend environment configuration, out of the frontend, logs and Git. Add a placeholder only to `.env.example` during implementation. Do not send citizen identity, complaint text, photos or edits. Enforce provider quotas and configurable timeouts. No paid subscription or spending is authorized. Automatically populate available, usable address, city and PIN values. Keep them editable; a deliberate map-pin or current-location change intentionally refreshes all three fields, including prior manual edits. Ignore stale responses and avoid requests during dragging. Incomplete results, missing keys, exhausted quotas and outages leave manual address entry available; missing configuration is reported as a safe backend configuration error without exposing credentials. Keep the lookup independent of submission. Document attribution, configuration, privacy and usage limits. Verify each of these behaviors with mocked outcomes and verify the client receives no provider credentials.

**GAP-013 / AC-007, AC-010–011** — On `POST /api/v1/complaints`, authorize before parsing. New writes use only multipart with 1–5 images and a confirmed valid coordinate pair. JSON retains strict six-field validation, its 32 KiB ceiling and the citizen-scoped UUID header. A matching key and exact normalized historical unenriched payload return the original HTTP 201 receipt. An existing citizen-scoped key with a changed payload, including a complaint with enrichment, returns the existing 409. A valid JSON request with no committed key match returns HTTP 400 with the body below. Invalid requests keep their existing validation envelopes, including 413 for oversize bodies. JSON performs read-only lookup and cannot allocate a reference or write a complaint or evidence. Test the exact status and body, cross-citizen isolation, zero writes and preservation of historical records.

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": {
    "request": "Photos and confirmed issue coordinates are required for new complaints"
  }
}
```

**GAP-014 / FR-004–006 / AC-004, AC-012** — When tiles fail, allow explicit confirmation of a valid GPS fix or a manually entered known latitude and longitude. Display GPS accuracy when available. Validate both values on frontend and backend and use the approved precision. Never confirm a default or fabricated position automatically. If no valid pair is available, preserve the draft and block submission. Verify both outage confirmation paths, invalid and missing pairs, draft retention, and manual address entry when geocoding is unavailable.
