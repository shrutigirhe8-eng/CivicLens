# Citizen registration

Open `/register` to create a CivicLens citizen account. Successful registration displays a confirmation on the `/login` placeholder. The placeholder has no login or session functionality.

## API and data

`POST /api/v1/auth/register` is public and accepts JSON with `fullName`, `email`, `phoneNumber`, and `password`. The backend assigns `CITIZEN`. The API accepts no confirmation field or client-supplied role. See the [registration contract](../specs/US-001-citizen-registration/spec.md#api-contract) for validation and exact response examples.

Flyway creates the canonical `users` table in a fresh PostgreSQL schema. PostgreSQL enforces separate uniqueness for normalized email and mobile and maintains the UTC instants for creation and update using timezone-aware columns. The application stores a salted Argon2id hash. Only the registration response DTO is sent to clients. Hibernate validates the schema on startup. Review migration history and canonical schema compatibility before pointing the application at an existing environment.

## Throttling and deployment

Set `CIVICLENS_REGISTRATION_LIMIT` and `CIVICLENS_REGISTRATION_WINDOW` to override the defaults of five attempts and 15 minutes. Duration values include a unit, such as `15m` or `30s`. Every attempt counts, including a throttled request. A blocked request returns HTTP 429 with `Retry-After` in seconds before hashing or querying PostgreSQL.

This policy assumes one backend instance and uses the direct connection IP. Forwarded IP headers are ignored. A restart clears counters, multiple replicas would use independent counters, and clients behind a shared IP or proxy share a budget. Reconfirm the deployment design before adding a production proxy or replicas. The MVP retains the distinct duplicate-email and duplicate-mobile messages, which reveal whether those identifiers already exist.

Browser calls use the same origin. For development, Vite proxies `/api` to `http://127.0.0.1:8080` by default. Set `CIVICLENS_API_TARGET` to use another local backend address. The backend sees the Vite connection address during development. For production, serve the frontend and the API under the same origin, with history fallback for `/register` and `/login`.

## Local verification

Run the backend wrapper from `backend/` using the local environment setup in `.env.example`. For integration verification, use a disposable PostgreSQL database. Point the normal datasource variables at that database for the context smoke test, and set `CIVICLENS_TEST_DB_URL`, `CIVICLENS_TEST_DB_USERNAME`, and optionally `CIVICLENS_TEST_DB_PASSWORD` for the HTTP and migration suite. Run `mvnw.cmd clean package` on Windows or `./mvnw clean package` on other platforms. The HTTP suite is skipped when its dedicated URL is absent. The tests insert synthetic rows and must run against an isolated database.

From `frontend/`, run `npm ci`, install Chromium with `npx playwright install chromium` or set `CIVICLENS_BROWSER_PATH` to a compatible Chromium executable, then run `npm test`, `npm run lint`, and `npm run build`. To include the live browser smoke test, run the backend against isolated PostgreSQL, set `CIVICLENS_E2E_BACKEND=1`, and set `CIVICLENS_API_TARGET` if the backend uses a non-default port.
