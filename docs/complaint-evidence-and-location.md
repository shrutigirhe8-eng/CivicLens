# Complaint evidence and location

## Amended complaint workflow

Open **Report an Issue** and complete the integrated form. New complaints require a confirmed issue location and 1–5 JPEG or PNG photos. Each original may be up to 5 MiB, with 25 MiB combined and 24 decoded megapixels per photo. The multipart request limit is 26 MiB including headers and boundaries. The complaint JSON part retains its 32 KiB limit. Existing historical JSON requests can recover an exact receipt using the original citizen and key. They cannot create a complaint.

Use Current Location to select a fresh device fix, center the map and automatically look up the address. Clicking the map or releasing the dragged marker also refreshes Address, City and PIN code, including any prior edits. Zooming and panning keep the selection. If tiles are unavailable, use a real device fix or enter and confirm a known coordinate pair. Missing lookup values remain blank for manual entry. Returned values remain editable.

- Apply Flyway V4 before deploying the amended writer. Preserve V1–V3 and existing rows. Replace old JSON writers during rollout and keep the V4 range when rolling back if image positions 3 or 4 are in use. The original storage, backup and reconciliation guidance below still applies.
- Set `CIVICLENS_COMPLAINTS_STORAGE_ROOT` to a writable private persistent volume for new submissions. Configure any reverse proxy to pass requests up to the application's 26 MiB multipart ceiling if it has a lower default.
- Set `CIVICLENS_GEOAPIFY_API_KEY` on the backend for suggestions. `CIVICLENS_GEOAPIFY_TIMEOUT_MS` defaults to 3000. Keep the key out of frontend configuration and Git. The low-volume Free integration uses a single backend quota owner with an in-memory rolling limit. Avoid parallel instances using the same quota and account for restart resets. Leave provider billing on the approved Free tier. Missing credentials now return a safe HTTP 503 identifying the required configuration name; exhausted quota or provider failure returns a safe temporary-unavailability response. All cases leave manual entry available.
- Only the confirmed issue pair and provider credential are sent to Geoapify. The pair can identify a private location. Keep the lookup disclosure, visible attribution and existing OSMF tile attribution. Geoapify results can be incomplete and should be reviewed before submission. [Geoapify attribution and pricing](https://www.geoapify.com/pricing/) · [Privacy policy](https://www.geoapify.com/privacy-policy/)

## Original delivery and operational baseline

The historical limits and optional fields below describe the original release. The amended workflow above governs new submissions.

On **Report an Issue**, open **Add photos or issue location**. Photos are optional. Use **Take Photo** or **Upload Images** to attach up to three JPEG or PNG photos. Each may be up to 5 MiB, with a 15 MiB combined limit and a 24-megapixel decoded limit per photo. The server keeps an optimized copy without metadata. Unsent photos are held in the active form only.

Open the map only when you want to use it. You can choose a pin, or request a one-time device fix and explicitly use it as the issue location. Address, city and PIN remain required. Camera, location permission and map failures still allow manual submission. If submission outcome is uncertain, retry from the same form to keep the original request key and files.

## Deployment

- Set `CIVICLENS_COMPLAINTS_STORAGE_ROOT` to an absolute, dedicated private persistent volume outside the repository and public static paths. Restrict service-account and backup access on the volume, including inherited Windows ACLs. An unset root permits submissions without photos. Photo submissions need a configured writable root.
- Apply Flyway V3 to the complaint database. Back up the complaint database and private volume together with submission paused or with a coordinated snapshot. Restore them to the same consistent point before reopening submissions. Verify that referenced opaque keys exist and that the volume is private. Allow room for ongoing writes, committed images and delayed reconciliation.
- Reconciliation runs hourly and only considers unreferenced artifacts older than 24 hours. It checks the database and writer lock before removal. Committed images remain with their complaints. A disconnect alone does not remove evidence. Retrieval remains deferred to US-008.
- Use HTTPS for production and remote-device camera or location checks. Loopback development can use localhost. The authorized complaint endpoint supports multipart with one `complaint` JSON part and repeated `images` parts. The full request is capped at 16 MiB and the JSON part at 32 KiB. The legacy 32 KiB JSON contract remains available.
- The pilot uses OpenStreetMap Foundation Standard raster tiles. Set `VITE_COMPLAINT_TILE_URL` to an owner-approved replacement template, or set it to an empty string to disable tiles. Supply the approved linked attribution with `VITE_COMPLAINT_TILE_ATTRIBUTION` when replacing the service. Rebuild the frontend after changing Vite environment values. Keep the OSMF referrer and normal browser caching intact, with no bulk download, prefetch or offline tile storage. Tile requests expose the viewed area and network metadata. The service provides no guaranteed SLA. [OSMF tile usage policy](https://operations.osmfoundation.org/policies/tiles/) · [OSMF privacy policy](https://osmfoundation.org/wiki/Privacy_Policy)
