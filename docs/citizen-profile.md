# Citizen profile

Signed-in citizens can open `/profile` from the dashboard or from the green initials link in the header. Full name and mobile number are editable. Email, account role and membership month and year are read-only. The account ID is retained in the API response and omitted from the UI. The membership date uses the browser's local timezone, and the country prefix is displayed separately from the ten-digit number.

## API and authorization

`GET /api/v1/citizens/me/profile` returns the caller's profile. `PATCH` at the same URL accepts one or both of `fullName` and `phoneNumber`. Both methods require US-002 Bearer authentication and current citizen authorization. The backend derives the account ID from the authenticated principal. All responses use `Cache-Control: no-store`. See the [approved response contracts](../specs/US-003-citizen-profile-management/spec.md#approved-api-contracts).

The existing canonical `users` table enforces mobile uniqueness. A conflicting write returns 409 and rolls back the entire PATCH. Concurrent writes to the same account serialize against the current row. Omitted values are preserved. A normalized no-op succeeds without writing or advancing `updated_at`. The existing trigger updates the timestamp on an actual change. US-003 adds no schema migration or new table.

## Browser behavior

Save Changes updates the form, header initials and dashboard welcome from the confirmed response. Cancel restores the last saved values locally. Validation and mobile conflicts preserve the draft, as do transient failures. A definitive 401 or expiration clears authentication and returns to login. A 403 retains the token and blocks profile access. The public landing page and US-001/US-002 auth contracts retain their existing behavior.

## Verification

Use a disposable PostgreSQL instance and test-only signing configuration as described in the [registration](citizen-registration.md#local-verification) and [authentication](citizen-authentication.md#verification) guides. Use a separate backend build copy or output if a configured backend is running with automatic reload. Run the Maven package and HTTP suite, and run the frontend Playwright suite, lint and build. Profile browser tests use controlled fixtures for pending saves, stale authentication responses, retries and layout.
