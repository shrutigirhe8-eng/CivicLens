# US-005 incremental complaint investigation

## Existing submission bug

Inspected `V2__create_complaints.sql`, the complaint entity/repository/service, controller idempotency handling, `ComplaintPage` Report Another flow and the authenticated API client.

- `citizen_id` is a foreign key only; there is no one-complaint-per-citizen constraint.
- The only citizen-scoped uniqueness is `(citizen_id, submission_key)`, which is required for idempotent replay.
- Each ordinary submission generates a fresh UUID; retries retain the same key.
- The backend service inserts a new row for a new key and the frontend success action resets the form.

The hardening change centralizes Report Another reset so pending timers, uncertain state, loading state, images, coordinates, address fields, errors and receipt state are all cleared. A regression test now verifies that a second UI submission receives a different idempotency key. A backend integration regression verifies two complaints from one citizen with different keys and locations when the isolated database suite is enabled.

No database one-to-one restriction was found. Duplicate detection is a new amendment, not an explanation for the existing schema behavior.

## Verification

Frontend lint and production build passed after the reset change. The focused backend test source was updated; integration execution requires the configured isolated PostgreSQL environment. Owner decisions resolved GAP-010 through GAP-028, including durable warning persistence and consumption, original-image digest binding, `READ COMMITTED` post-lock rechecks, strict radius configuration and category-level advisory locking as the accepted MVP concurrency limitation. The amended implementation is now present; database-dependent verification remains blocked until isolated PostgreSQL is available.
