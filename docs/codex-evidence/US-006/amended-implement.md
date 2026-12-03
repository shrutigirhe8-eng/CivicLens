# US-006 amended implementation evidence

Verified completed amended Plan and Tasks, all fourteen gap resolutions, and preserved the original worktree changes. Extended the existing complaint route, citizen Bearer authorization, centralized Fetch, Leaflet, camera picker, complaint reference and transaction lifecycle. Added V4 image order expansion and a complaint-owned Geoapify adapter. The application now requires multipart evidence and confirmed coordinates for new complaints. JSON can only read an exact historical receipt or return the approved error. No historical data backfill was added.

## Acceptance review

Maven verify passed 28 tests on isolated PostgreSQL. A focused rerun also passed after extending the multipart fixture to exercise each permitted image count from one through five. Frontend lint and production build passed. Playwright passed all 30 tests, including real registration, login and multipart complaint submission through the Vite proxy. Earlier startup failures on the previous test database and occupied smoke port were resolved by using a fresh isolated cluster and separate application ports. External provider behavior was exercised with fixtures and mocked requests. The Git whitespace check passed.

| Criterion | Evidence and outstanding verification |
| --- | --- |
| AC-001 | Backend created submissions with one through five eligible files across fixtures. Browser exercised preview, multi-select, removal of the final photo and live multipart receipt. Native capture remains open. |
| AC-002 | Server covered zero and six files, spoofed image bytes, exact and over-limit uploads and media validation. Browser covered photo limits enforced by form logic and camera fallback. The full browser boundary matrix remains open. |
| AC-003 | Browser covered explicit one-shot GPS, accuracy, display on the map and deliberate selection. Physical device and geolocation timeout checks remain open. |
| AC-004 | Browser covered permission denial, manual coordinate confirmation, and rejection before confirmation. Backend covered coordinate validation and precision. |
| AC-005 | HTTP tests covered authorization precedence and committed owner, coordinate and private-image metadata. The fixture sends a traversal-shaped filename while storage uses generated keys. |
| AC-006 | Concurrent replay produced a single receipt and file set. Tests covered changed/reordered input, failed second-file write and known or unknown completion. Actual network disconnect verification remains open. |
| AC-007 | Verified V3 upgrade preservation, exact read-only JSON replay, cross-citizen key isolation, and unchanged 201 multipart receipt. |
| AC-008 | Browser tested desktop, tablet and mobile widths, draft recovery, stale auth responses and keyboard paths. Full native touch/camera device coverage remains open. |
| AC-009 | Processor and HTTP tests covered the byte, pixel and derivative rules, format and orientation. Browser covered close and navigation cleanup. Physical camera capture/logout remains open. |
| AC-010 | HTTP tests exercised 26 MiB streamed request and 32 KiB JSON part boundaries, unknown parts and authorization precedence. |
| AC-011 | HTTP and transaction tests exercised ordered digests, canonical coordinates, replay and reconciliation protection. Actual disconnect remains open. |
| AC-012 | Browser exercised mocked tile activation/outage, attribution, confirmed GPS while tiles failed, and manual coordinates. HTTPS physical-device and real cache behavior remain open. |
| AC-013 | Backend and mocked browser covered authenticated lookup, strict coordinate-only input, missing key, partial suggestions, auto-fill, edit confirmation and stale results. Live Geoapify, provider timeout and quota exhaustion are unverified. |

## Operations

See the [amended operations guide](../../complaint-evidence-and-location.md). Set a private persistent evidence root for submissions. Enable optional address suggestions using the backend-only Geoapify Free key. Drafts and retry keys remain in memory. A dispatched request can commit after navigation or logout. Pilot quota accounting is local to the single backend instance. OSMF tiles and Geoapify are external services. No paid account or production deployment was used for verification.
