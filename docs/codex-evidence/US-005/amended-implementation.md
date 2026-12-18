# US-005 amended implementation evidence

## Implemented

- Added additive V5 Flyway tables for durable duplicate warnings and complaint-owned override audits.
- Added externalized radius and warning lifetime configuration, canonical payload/image digest binding, deterministic category advisory locking, Haversine matching and `SUBMITTED` filtering.
- Added same-key acknowledgement validation and atomic warning consumption/override persistence with rollback image cleanup reuse.
- Added the generic `GEOGRAPHICAL_DUPLICATE` HTTP 409 discriminator and accessible frontend acknowledgement dialog preserving form state and evidence.
- Preserved the one-to-many citizen relationship and Report Another fresh-key reset.

## Verification and blockers

Frontend `npm run lint` and `npm run build` passed. Backend sources compiled in the available incremental build. Focused pre-existing complaint unit tests had passed earlier in this implementation session; a subsequent Maven test-compile attempt was blocked by a dependency archive file lock. No isolated PostgreSQL service, Docker runtime or `psql` executable is available, so Flyway application, PostgreSQL concurrency/transaction tests, rollback/orphan checks and live duplicate API/Playwright verification could not run. Database-dependent acceptance criteria are therefore not marked passed.

## Configuration

Set `CIVICLENS_DUPLICATE_RADIUS_METRES` (finite, greater than 0 and at most 1000; default 25) and `CIVICLENS_DUPLICATE_WARNING_MINUTES` (positive; default 15). Use isolated test-only `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` and private complaint storage when executing integration tests.
