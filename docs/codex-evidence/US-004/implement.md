# US-004 — Implementation evidence

## Build

- Extended the shared auth hook and Fetch client for intentional local cleanup, targeted storage retry, pending verification cancellation and stale-session protection. Reused the current JWT key and profile read cancellation.
- Extended the route shell and landing view for replace navigation, guarded browser restoration, focus and status feedback. Added the authenticated account disclosure and native confirmation dialog in the existing header actions slot. Reused the profile and dashboard views.
- No US-004 changes to backend source, API contracts, dependencies, configuration or migrations. Pre-existing worktree edits were preserved.

## Test

| Check | Result |
| --- | --- |
| `npm run lint` and `npm run build` | Passed. |
| `npm test -- --config playwright.us004-external.config.ts --workers=1` | 18 passed in headless Edge, including eight logout tests and live registration and login through Vite. The temporary config pointed to a separately started Vite server. Live regressions used an existing packaged backend and disposable PostgreSQL. Deterministic logout and profile tests used controlled responses. |
| Maven `-o -B clean package` | Passed all 12 backend tests and produced the Spring Boot JAR. The offline run used Maven 3.9.11 with a task-local cache and required an approved unsandboxed retry after Java failed to access archive paths. HTTP tests used disposable PostgreSQL. The context smoke used the existing development connection and reported no schema migration. |

The final live browser run used a fresh backend process after an earlier repeated run triggered the existing registration rate limit. Headless Edge reported `pageshow.persisted` on a real protected document restoration. A separate simulated restore test independently exercised the missing-token branch.

## Review

| Acceptance criteria | Evidence |
| --- | --- |
| AC-001, AC-002, AC-010 | Dashboard and profile account actions, touch and keyboard controls, focus containment and return, backdrop behavior and reduced motion verified. The menu fit at 360, 768 and 1280 pixels. |
| AC-003, AC-006, AC-008 | Current-tab token removal preserved unrelated storage and the independent tab. Simulated storage failure showed a warning and retry. Offline logout used replace navigation, restored public controls, focused the landing heading and made no logout request. |
| AC-004, AC-005, AC-009 | A pending profile read aborted. Deferred verification and a dispatched PATCH did not restore old auth or disrupt re-login. Advancing the prior session's expiry left the new citizen signed in. |
| AC-007 | Back navigation offline, reload, direct URL access and real and simulated browser restoration withheld previous citizen content. |
| AC-011, AC-012 | Existing frontend and backend checks passed. Reviewed existing request methods, paths and Bearer transport. The [logout documentation](../../citizen-logout.md) explains local scope, storage limits, dispatched writes and residual token lifetime. |
