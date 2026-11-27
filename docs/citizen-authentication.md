# Citizen login and authentication

The public `/login` page opens the protected `/dashboard` after valid citizen login. The dashboard shows the verified citizen's name and labeled placeholders. Landing and registration remain public. Login reuses the canonical PostgreSQL `users` table and Argon2id hashes.

## Configuration

Supply the required signing settings through the runtime environment or the ignored local `backend/.env`. The backend fails startup on missing or invalid signing configuration.

| Setting | Value |
| --- | --- |
| `CIVICLENS_JWT_SECRET` | Base64 of at least 32 cryptographically random bytes. Generate a unique key for each environment and keep it secret. |
| `CIVICLENS_JWT_ISSUER` | Required token issuer for the environment. |
| `CIVICLENS_JWT_AUDIENCE` | Required API audience for the environment. |
| `CIVICLENS_AUTH_LOGIN_LIMIT` | Optional per-IP attempt limit. Defaults to five. |
| `CIVICLENS_AUTH_LOGIN_WINDOW` | Optional rolling duration. Defaults to `15m`. |

Use HTTP on localhost in development through the existing Vite proxy. Production requires same-origin HTTPS. Bearer API clients can call the endpoints without an Origin header. Preserve registration's separate security configuration.

## Authentication and limits

`POST /api/v1/auth/login` issues one HS256 access token valid for 30 minutes. Successful login JSON is the sole token response. The frontend stores the token in `sessionStorage` and sends it in the Authorization header through the shared API client. `GET /api/v1/auth/me` verifies the token and current account and role. Both endpoints use `Cache-Control: no-store`. See the [API contracts](../specs/US-002-citizen-login-and-jwt-authentication/spec.md#api-contracts).

The dashboard verifies a stored token before displaying citizen content, rechecks on window focus, and uses `exp` for its local timer. Expiration or a definitive 401 clears browser authentication. A 403 keeps the token and removes citizen access. Network and server failures keep the token and offer retry. No authentication cookies are issued. The approved sessionStorage design retains residual XSS exposure. Render untrusted values as text, avoid raw HTML injection, and redact passwords, signing keys and Authorization values from logs, including reverse-proxy logs.

Every login attempt counts toward the separate in-memory login limit, including throttled requests. IP matching uses the direct connection address and ignores forwarded headers. A restart clears counters, replicas would track independent budgets, and clients sharing a direct IP share a budget. HTTP 429 includes `Retry-After` in seconds. The local Vite proxy is the direct peer when using the development setup.

## Verification

Use isolated PostgreSQL with test-only signing settings and the test datasource variables in the [registration guide](citizen-registration.md#local-verification). Use a separate build output or isolated checkout when a workspace backend is running with automatic reload. An isolated checkout still needs a local dotenv fixture because the application imports that file.

Run `mvnw.cmd clean package` on Windows or `./mvnw clean package` elsewhere. Run `npm test`, `npm run lint`, and `npm run build` from the frontend. For live browser coverage, launch the packaged backend against isolated PostgreSQL and set `CIVICLENS_E2E_BACKEND=1` and `CIVICLENS_API_TARGET` as applicable.
