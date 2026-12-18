# Duplicate complaint detection configuration

US-005 duplicate detection is enabled for multipart complaint submissions. The backend compares current `SUBMITTED` complaints with complete coordinates, exact category codes and an inclusive Haversine radius.

Configuration is environment-driven:

- `CIVICLENS_DUPLICATE_RADIUS_METRES`: finite value greater than 0 and at most 1000; default `25`.
- `CIVICLENS_DUPLICATE_WARNING_MINUTES`: positive warning lifetime; default `15`.

The first match returns a generic `409` with code `GEOGRAPHICAL_DUPLICATE`. The citizen may acknowledge a separate issue with a trimmed 20–500 character reason using the same idempotency key within the warning lifetime. Warnings contain only canonical payload and ordered original-image SHA-256 digests. Category-level transaction advisory locking is an accepted MVP concurrency trade-off.

Integration verification requires an isolated PostgreSQL database and private test storage. No production database or credentials should be used for tests. Database-dependent migration, concurrency and orphan-cleanup checks remain blocked until that environment is available.
