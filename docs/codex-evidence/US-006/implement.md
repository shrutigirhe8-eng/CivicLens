# US-006 — Implementation evidence

## Build and reuse

Extended the existing complaint route, reference allocator, idempotency coordinator, citizen principal, centralized Fetch client and in-memory complaint draft lifecycle. Added V3 for optional coordinates and ordered evidence metadata. Added complaint-scoped multipart decoding using the embedded Tomcat parser, private image processing and storage, and scheduled reconciliation. Reused the existing success receipt and JSON-only request contract.

Added optional gallery, camera and location controls to the complaint form. The map loads Leaflet only after activation. No existing migration, authentication contract, or approved requirement changed.

## Verification

- Maven `clean verify` passed with 21 tests during development. The final full `verify` passed with 24 tests, including the isolated PostgreSQL V2-to-V3 upgrade with an existing complaint, ordered multi-image replay, transaction completion tests and identity and US-005 regressions. A focused rerun passed after adding unknown-part, four-file, 5 MiB and 15 MiB boundary assertions to the multipart test.
- `npm run lint` and `npm run build` passed. The production bundle emitted a separate lazy map chunk.
- Playwright passed all 28 tests with the isolated packaged backend and the Vite proxy. This included live registration, login, legacy complaint submission and photo submission. Mocked browser tests exercised location permission, tile failure, camera permission and track cleanup, and stale results after logout. An earlier run returned 502 on the three live cases while the sandboxed backend could not open its temporary storage root. A fresh isolated private directory and a backend launched with the correct test settings resolved the setup issue.

## Acceptance review

| Criterion | Evidence and remaining checks |
| --- | --- |
| AC-001 | Live legacy and enriched receipts. Browser exercised multiple previews and removal. Native device capture and replacement still need device verification. |
| AC-002 | HTTP and processor tests exercised malformed bytes, unsupported formats and multipart limits. Browser exercised gallery fallback. Complete frontend boundary matrix remains open. |
| AC-003 | Browser verified no early geolocation, a single explicit lookup, accuracy, deliberate pin selection and preservation of the manual city field. |
| AC-004 | Browser verified manual JSON submission after denial. Backend tests exercised optional pairing, invalid coordinates and rounding. |
| AC-005 | Isolated PostgreSQL and HTTP verified role enforcement, committed image and coordinate records and durable opaque storage. The fixture sends a traversal-shaped filename and storage uses a server-generated UUID. |
| AC-006 | Concurrent matching requests replayed the same 201. Changed enrichment conflicts. Rollback and unknown completion exercised via transaction callbacks. End-to-end failed writes and actual disconnect remain open. |
| AC-007 | Verified the legacy JSON path, identical unenriched multipart replay, unchanged receipt, fresh migration and V2 fixture upgrade. |
| AC-008 | Playwright covered desktop, narrow-screen keyboard interaction, replay, pre-existing logout and stale-response handling. Full tablet and native touch evidence control checks remain open. |
| AC-009 | Backend processor tested EXIF orientation, metadata removal and derivative dimensions. Browser verified fallback and track cleanup on close and navigation. Capture and logout cleanup on physical hardware and the full client limit matrix remain open. |
| AC-010 | HTTP tests exercised 16 MiB multipart and 32 KiB JSON-part boundaries, chunked bodies, authorization precedence and legacy JSON compatibility. |
| AC-011 | Verified canonical coordinates, legacy equivalence, concurrent replay, and recent, in-flight and committed file protection during reconciliation. Unknown completion was simulated. Actual client disconnect and end-to-end failed writes remain open. |
| AC-012 | Mocked browser verified explicit OSMF tile activation, attribution and manual fallback. Reviewed Nagpur default, origin referrer, default browser cache and configurable URL. Remote HTTPS device and browser cache behavior remain open. No automated production tile requests were sent. |

## Operations and limitations

See [operator and citizen documentation](../../complaint-evidence-and-location.md) for the private volume, backup and restore, production HTTPS, map viewport privacy and OSMF service limits. In-memory drafts and keys are lost on a full refresh or navigation. Already dispatched requests can complete after logout or navigation. Image retrieval remains deferred.
