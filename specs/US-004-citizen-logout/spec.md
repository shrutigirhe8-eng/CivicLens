# US-004 — Citizen Logout

| Attribute | Value |
| --- | --- |
| Feature | Identity and authenticated navigation |
| Actor | Authenticated citizen |
| Scope | Frontend logout and protected-route behavior |
| Dependencies | [US-002 authentication](../US-002-citizen-login-and-jwt-authentication/spec.md) and [US-003 profile](../US-003-citizen-profile-management/spec.md), both recorded complete |
| Stage | Clarify complete. All six [owner decisions](gap-registry.md) are resolved. |

## Story

As an authenticated citizen, I want to securely log out of CivicLens so that other people cannot access my account through my browser after I leave the application.

## Scenarios

- From the dashboard or profile, a verified citizen opens the account dropdown and chooses Logout. The confirmation dialog offers Cancel and Logout. Cancel leaves the citizen signed in.
- A citizen confirms logout, including while offline. CivicLens removes local authentication and protected data, replaces the current route with the public landing page and restores Login and Sign Up.
- An earlier verification or profile request settles after logout. Its result cannot repopulate protected state, restore authentication, or replace the public view. The same stale response cannot overwrite a subsequently authenticated citizen.
- Browser Back, reload or a direct protected URL after logout does not render the previous citizen's data. The citizen can use the normal sign-in flow again.

## Functional requirements

| ID | Requirement |
| --- | --- |
| FR-001 | Provide a Logout action in a responsive authenticated account dropdown on both the dashboard and profile routes. Preserve access to the existing profile route. |
| FR-002 | Provide an accessible confirmation dialog with Cancel and Logout actions. Cancelling leaves authentication and navigation intact. |
| FR-003 | On confirmation, remove the existing CivicLens JWT from `sessionStorage`. |
| FR-004 | Clear shared auth state, citizen information and protected cached data held by the application. |
| FR-005 | Invalidate the previous auth generation so pending or stale verification and protected API responses cannot restore the former authentication state or overwrite a later login. |
| FR-006 | Clear authentication-related timers and pending verification state. |
| FR-007 | Replace the current history entry with the public landing route `/` on confirmed logout and restore Login and Sign Up navigation. |
| FR-008 | Prevent signed-out access to protected content through Back, refresh and direct URLs, including the dashboard and profile. |
| FR-009 | Complete logout without backend connectivity. |
| FR-010 | Support successful login again after logout. Preserve existing registration, login, profile and authenticated navigation behavior outside the logout flow. |
| FR-011 | Use the existing green-and-white visual system, shared navigation, accessible interactive semantics, keyboard controls, visible focus, focus management and reduced-motion support. |
| FR-012 | Provide the approved landing-page confirmation or storage failure warning and retry. |
| FR-013 | Preserve stateless JWT Bearer authentication and document residual validity of an already issued token until expiry, subject to existing backend authorization checks. |

## Architecture and API boundaries

Extend the route-shell-owned `useCitizenAuth` hook and shared Fetch client as the approved authentication and API boundaries. Keep a single auth state owner. Reuse the existing protected routes and shared header. The story requires no new authentication context provider or HTTP client dependency.

There is no proposed logout API. The local flow must succeed without an API call. Logout does not itself revoke an issued JWT on the server. A separately retained token can still be accepted until expiry if it passes existing checks. Keep the existing login, `/me`, profile, and registration contracts. No logout API, blacklist, refresh-token support or database change is authorized by this specification. Any request for such a change requires an explicit, justified scope decision during Clarify.

## Repository baseline and reuse

- US-002 and US-003 are recorded as implemented and verified. The route shell gates `/dashboard` and `/profile`, and routes signed-out protected navigation through the existing login behavior. The current right-side header avatar links to Profile on both protected pages.
- `useCitizenAuth.ts` owns the JWT storage key, expiration timer, auth generation, verification request ordering and current-account context. Its existing clear path responds to expiry or definitive authentication failure. No intentional logout action was found.
- `frontend/src/services/api.ts` uses Fetch and attaches Bearer headers to protected requests. Profile data and drafts are currently held in feature state. The shared header, palette, and existing Playwright account tests are available for reuse. No prior-story completion blocker was identified.

## Measurable acceptance criteria

| ID | Criterion |
| --- | --- |
| AC-001 | A verified citizen can open the account dropdown from both `/dashboard` and `/profile`, reach Logout and navigate to the existing profile page. Signed-out navigation exposes no logout control. |
| AC-002 | Selecting Logout opens “Log out of CivicLens?” with focus on Cancel and contains focus while open. Cancel or Escape closes the dialog, restores focus to the avatar, preserves authentication and leaves the route unchanged. A backdrop click leaves the dialog open. |
| AC-003 | Confirmation removes only the CivicLens JWT from the current tab and clears citizen state, protected data and drafts. Other tabs with independent tokens remain signed in. Simulated removal failure clears in-memory state, blocks restoration in the current document and shows a warning and retry on the public landing page. A successful retry clears the token and shows confirmation. |
| AC-004 | Pending verification and protected reads are aborted where supported. Late successes or failures from the former generation, including dispatched profile writes, cannot alter signed-out or newly signed-in state or surface stale feedback. |
| AC-005 | Confirmed logout cancels authentication timers and clears pending verification state. Advancing the former expiry timer or resolving a previously pending auth request does not change the signed-out state. |
| AC-006 | Confirmed logout replaces the current history entry with `/`, displays Login and Sign Up, focuses the main heading and announces “You’ve been logged out.” without account details. Confirmation clears on route navigation and is absent on reload or a separate visit. |
| AC-007 | After successful token removal, Back, browser-restored snapshots, refresh and direct visits to `/dashboard` or `/profile` reveal no previous citizen content and follow the existing redirect to login, including offline. |
| AC-008 | With the browser's network disabled after sign-in, local logout succeeds and the landing page shows signed-out navigation without requiring any logout API. |
| AC-009 | A new successful login after logout establishes fresh auth state and opens the correct citizen dashboard, without restoring another citizen's data. |
| AC-010 | Dropdown and dialog are operable by keyboard, expose accessible names and state, show visible focus, and work at representative desktop, tablet and mobile sizes. Reduced motion preserves all controls and feedback. |
| AC-011 | The frontend regression suite covers registration, login, dashboard and profile. Deterministic browser verification, lint and build pass. Verification evidence states whether real browser back-forward cache restoration was exercised. |
| AC-012 | Documentation explains current-tab scope, storage failure limits, already dispatched profile writes and residual JWT validity. Existing backend auth contracts remain compatible and the local flow writes no server-side session or revocation data. |

## Approved logout behavior

- **FR-001, FR-002, FR-011 · GAP-001.** Use the initials avatar as the sole account disclosure trigger on dashboard and profile. Place Profile and Logout in a right-aligned dropdown below the avatar within the viewport. Escape and outside clicks close the dropdown. Logout opens the “Log out of CivicLens?” dialog with Cancel and Logout. Initial focus is on Cancel and stays within the dialog while open. Escape cancels, backdrop clicks leave the dialog open, and cancellation returns focus to the avatar. Touch users have the same actions.
- **FR-004 through FR-006 · GAP-002.** Immediately clear citizen information, protected view data and drafts, the expiry timer and pending verification state. Invalidate the previous auth generation and discard its late successes and failures even after a new login. Abort pending verification and protected reads where supported. Let already dispatched updates settle and discard their results and UI effects. Document that local logout does not cancel a submitted profile update.
- **FR-007 through FR-009, FR-012 · GAP-003.** Replace the current entry with `/`, restore Login and Sign Up, and focus the landing page's main heading. After successful token removal, announce “You’ve been logged out.” as a status and keep it visible on the landing page until the next route navigation. Keep the confirmation in memory and omit account details. Reloads and separate visits do not repeat it. Older history entries and browser-restored protected snapshots must pass the signed-out guard before any protected content appears, including offline. Follow the existing redirect to login.
- **FR-003, FR-004, FR-012, FR-013 · GAP-004.** Remove only the CivicLens JWT from the current tab's `sessionStorage`. Other tabs with independent tokens remain signed in. If removal fails, immediately clear in-memory auth and protected data, suppress restoration in the current document, replace navigation to the public landing page, warn that saved sign-in could not be cleared and offer a cleanup retry. Report success only after token removal succeeds. Document that durable cleanup across reload cannot be guaranteed while storage is inaccessible, and that a separately retained JWT may remain valid until expiry.
- **FR-005, FR-010, FR-013 · GAP-005.** Use the approved shared auth hook and Fetch client from the architecture section.

## Verification requirements

Under GAP-006, run the existing frontend regression suite, lint and build and add deterministic browser coverage for the approved behavior in AC-001 through AC-012. Cover storage failure and retry, stale reads and writes, expiry timer cleanup, offline logout without a logout request, independent tabs, re-login, keyboard focus, responsive layouts and reduced motion. Exercise real browser history restoration where supported and report actual back-forward cache coverage. Verify compatibility with existing API contracts. An isolated live backend smoke run is optional.

## Out of scope

Server-side token revocation, token blacklists, refresh tokens, global logout across devices, session management, password changes and account deletion.
