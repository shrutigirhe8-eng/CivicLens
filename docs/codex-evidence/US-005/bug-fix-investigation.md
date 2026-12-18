# US-005 duplicate/submission bug-fix evidence

## Investigation

The request was traced from the multipart controller through `ComplaintMultipart`, `ComplaintService`, `ComplaintImageStorage`, the V5 migration and the global exception handler. The isolated PostgreSQL reproduction applied Flyway V1–V5 successfully and reached the HTTP test application context.

The confirmed cause of the generic 500 was first the missing `CIVICLENS_COMPLAINTS_STORAGE_ROOT`, and then (after storage was configured) an independent JDBC binding defect: PostgreSQL cannot infer a SQL type for `java.time.Instant` in `ComplaintRepository.findWarning` (`Can't infer the SQL type to use for an instance of java.time.Instant`). The repository now converts all warning timestamps to explicit UTC `OffsetDateTime` values before binding. The storage root is mapped and documented as a required private volume, and the test harness uses an explicit isolated root rather than an ACL-restricted system temp location.

This is independent of duplicate detection. Controlled PostgreSQL calculations verified the Haversine expression returns metres (0 m for identical coordinates, about 22.24 m for a 0.0002 degree latitude delta, and about 111.19 m for 0.001 degrees). The query filters `SUBMITTED`, exact category, and non-null coordinates; historical rows without coordinates are excluded. The query was hardened with explicit double-precision casts. No backend false-positive was reproducible from different coordinates after those checks; a live false-positive report remains blocked until the running process is restarted with the corrected build and storage configuration.

## Corrective changes

- Added the explicit storage-root property mapping and documented the mandatory private-volume configuration.
- Hardened Haversine SQL casts and retained the inclusive 25-metre comparison, exact category and `SUBMITTED` predicates.
- Added secure unexpected-error logging of method/URI and stack trace without request payloads, credentials or raw tokens.
- Changed generic HTTP 500 frontend feedback to a retry instruction; only a coded HTTP 409 `GEOGRAPHICAL_DUPLICATE` response opens the duplicate dialog.
- Preserved category advisory locking, idempotency, warning/override transactions, evidence cleanup and the `GEOGRAPHICAL_DUPLICATE` discriminator.
- Updated the HTTP test fixture to use `CIVICLENS_TEST_STORAGE_ROOT`, preventing test ACLs from masking request behavior.

## Verification and blockers

- Isolated PostgreSQL database creation and Flyway V1–V5 migration: passed.
- Direct advisory-lock and Haversine SQL checks: passed.
- Full HTTP integration execution: blocked after context setup by the local Maven/dependency lock and, before the fixture correction, by restricted system-temp ACLs. It must be rerun with a configured private root and an unlocked Maven installation.
- Playwright browser verification: blocked because the local Chromium executable is not installed.
- Frontend lint/build had passed before this investigation; rerun with the project toolchain before closing the story.

The application database and existing complaint data were not modified. No commit or push was performed.
