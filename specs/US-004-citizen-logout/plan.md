# US-004 — Citizen Logout implementation plan

## Scope and prerequisites

The [clarified specification](spec.md) and [six approved Option A decisions](gap-registry.md) govern this plan. US-002 authentication and US-003 profile are complete in the tracker and their integration points are present in the worktree. Reinspect the existing uncommitted changes before implementation and preserve them.

The frontend Identity feature owns local sign-out. The existing Spring Security Bearer checks remain authoritative. Preserve the methods, paths, envelopes, authorization and existing error behavior of registration, login, current authentication and profile. Logout, including storage retry, makes no API call. No backend source, deployment configuration, database schema, Flyway migration or dependency changes are required.

## Mandatory reuse assessment

| Capability | Existing component or file | Action | Justification and compatibility impact |
| --- | --- | --- | --- |
| Session ownership and cleanup | `frontend/src/features/identity/useCitizenAuth.ts` | EXTEND | Reuse the token key, auth state, generation/context checks, expiry and verification lifecycle. Add intentional logout and targeted cleanup retry within the same owner. Preserve sign-in, expiry, 401, 403 and transient-error behavior outside logout. |
| Verification and profile transport | `frontend/src/services/api.ts` and existing Identity request wrappers | EXTEND | Pass an abort signal through the existing current-auth request path. Profile GET already supports cancellation. Preserve Fetch, Bearer headers and PATCH behavior. |
| Protected view and account data | `frontend/src/features/identity/ProfilePage.tsx`, `CitizenDashboard.tsx`, and the profile request guard in `useCitizenAuth.ts` | REUSE | Keep existing views, account-scoped results and profile read cleanup. Unmount protected views on sign-out to discard view data and drafts. Extend a view only if verification shows a stale rendering or feedback path survives cleanup. |
| Routing and browser restore | `frontend/src/App.tsx` | EXTEND | Reuse History API replace navigation and protected guards. Coordinate confirmed logout, route transitions and browser restoration while preserving public routing and the signed-in header brand link to the dashboard. |
| Account disclosure | `frontend/src/components/SiteHeader.tsx`, `site-header.css`, and `frontend/src/styles/colors.css` | EXTEND | Change the protected avatar to a single disclosure trigger on both protected pages. Keep the Profile destination, header position and public actions. |
| Confirmation | No shared confirmation dialog found in the inspected components | CREATE | Add a focused Identity confirmation dialog using native modal semantics where practical and existing palette and button styling. Keep logout state ownership in the hook. |
| Landing notification and focus | `frontend/src/features/landing/LandingPage.tsx` and `landing.css` | EXTEND | Render the route shell's transient status or retry action and expose the existing landing heading for focus. Preserve the public landing content. |
| Test infrastructure | `frontend/playwright.config.ts`, `frontend/tests/`, and `frontend/package.json` | REUSE | Use the existing Vite and Playwright setup and current npm scripts. Adapt authenticated avatar assertions to the approved disclosure, preserving regression coverage. |
| Logout-specific browser coverage | Existing login, profile and landing browser patterns | CREATE | Add a focused `frontend/tests/logout.spec.ts` suite for offline, lifecycle and race cases that the existing tests do not exercise. |
| API security and identity data | Existing identity controllers, `CitizenAuthenticationSecurity.java`, canonical users model and Flyway history | REUSE | Retain stateless JWT validation, profile ownership and canonical identities. No session record, revocation state, endpoint, migration or API contract change. |

## Integration and sequence

1. Establish regression expectations and logout browser cases before or alongside implementation. Preserve the existing fixture patterns and use distinct test citizens for re-login races.
2. Extend the auth hook and existing Fetch boundary. On confirmation, invalidate the generation and account context synchronously, retire the current token and citizen references, clear timers and pending verification, and abort verification and protected reads where supported. Preserve guards across response parsing and state updates to discard old successes and failures, including late profile PATCH outcomes after a fresh login. Allow dispatched writes to settle without UI effects. Attempt removal of only the CivicLens token key. On failure, suppress restoration in the current document and expose a targeted retry. Retire the retry when a new login establishes a session so stale cleanup cannot remove the new token.
3. Wire route and restore behavior through the shell. Replace the current entry with `/` even on storage failure and switch immediately to public navigation. Coordinate the redirect with the protected route guard so it cannot send the explicit logout to login instead. Apply the existing signed-out guard on popstate, reload, direct navigation and browser restoration. Ensure a previously protected document is guarded before its content can be shown when restored, with no network prerequisite after local logout. Inspect page hide and restore behavior during browser verification.
4. Add the avatar disclosure, modal and landing feedback. Follow the approved dismissal and focus rules, including Cancel as initial focus, focus containment, Escape cancellation, ignored backdrop clicks and return to the avatar. Keep public Login and Sign Up. Focus the landing heading and announce the approved success status after cleanup. Keep success only in memory until route navigation. On cleanup failure show the warning and retry without success feedback.
5. Run browser and regression checks, review the changes against the API/security boundary, and document the behavior and verification in story evidence. Document independent tabs, storage failure limits, potential completion of dispatched writes and residual JWT validity until expiry subject to server checks.

## Verification and traceability

| Criteria | Planned evidence |
| --- | --- |
| AC-001, AC-002, AC-010 | On dashboard and profile, verify Profile and Logout actions, disclosure dismissal, modal name and focus containment, Cancel/Escape focus return, backdrop behavior, visible focus, desktop/tablet/mobile and reduced motion. Check public header actions and absence of logout when signed out. |
| AC-003, AC-006, AC-008 | Inspect only the CivicLens key removal, preservation of unrelated storage and independent tab state. Simulate storage failure and retry and check that stale auth cannot restore in the same document. Confirm offline replace navigation, zero logout requests, heading focus and status lifetime. |
| AC-004, AC-005, AC-009 | Delay verification and profile reads and writes. Verify applicable cancellation and guard late successes and failures through logout and a fresh login with a different citizen. Advance the former expiry timer and check that it cannot mutate signed-out or newly signed-in state. |
| AC-007 | Verify Back, reload and direct dashboard/profile navigation after logout, including offline. Exercise real back-forward cache restoration where supported, observe whether it actually occurred and distinguish simulated restore events from real restoration in evidence. |
| AC-011, AC-012 | From `frontend/`, run `npm run lint`, `npm run build` and `npm test`. Check registration, login, dashboard and profile regressions and review request paths, methods and Bearer behavior against prior contracts. Record actual results and the local logout limits in documentation. |

The isolated live backend smoke test is optional under GAP-006. The verification baseline uses the existing frontend harness and its local Vite server. There are no unresolved dependency or clarification blockers at Plan completion. Tasks and implementation verification require their own authorization.
