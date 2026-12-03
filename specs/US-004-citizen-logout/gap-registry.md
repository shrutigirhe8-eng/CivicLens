# US-004 — Citizen Logout Clarification

The owner selected Option A for all six decisions on 2026-11-27. Clarify is complete. The [clarified specification](spec.md) incorporates the approved behavior. US-002 and US-003 are recorded complete. No prerequisite blocker was found.

All options preserve offline local logout, existing Bearer contracts and protected route guards. A separately retained JWT may remain valid until expiry, subject to existing server checks.

## GAP-001 — Account controls and confirmation

**Traceability** FR-001, FR-002, FR-011 and AC-001, AC-002, AC-010.

**Decision needed** Confirm how citizens access Profile and Logout and how the dialog behaves. Today the shared header avatar links directly to Profile. Changing it to a dropdown trigger changes an existing interaction on both protected pages.

- **A.** Use the initials avatar as the single disclosure trigger and align the dropdown to the right below it, within the viewport. Offer Profile and Logout. Use “Log out of CivicLens?” with Cancel and Logout. Close the disclosure on Escape or outside click. On opening the dialog, focus Cancel, contain focus within the dialog and let Escape cancel. Backdrop clicks leave the dialog open. Cancel returns focus to the avatar. Provide the same actions on touch screens.
- **B.** Keep the avatar as a direct Profile link and add a separately labeled account disclosure next to it with Logout. Use the same menu placement, dismissal and dialog behavior as A, returning focus to the disclosure trigger.

**Recommendation** A. The existing initials provide a recognizable account control and leave more room in the shared header on small screens.

**Impact** A changes how citizens reach Profile and requires one keyboard-operable trigger. B preserves the Profile shortcut and adds a second header control.

**Dependencies** GAP-003 governs focus after confirmed logout. GAP-006 verifies both protected routes and small-screen behavior.

**Owner selection** A. **Resolution status** Resolved.

## GAP-002 — Protected data and in-flight requests

**Traceability** FR-004 through FR-006 and AC-003 through AC-005, AC-009.

**Decision needed** Define what cleanup applies to pending profile changes and verification. The hook already tracks auth generations, and profile reads can be aborted. A profile update already sent to the server may still complete after local logout.

Both options immediately clear the app's citizen, protected view data and drafts, expiry timer and pending verification state, invalidate the auth generation and ignore old successes and failures even after re-login. Both preserve unrelated storage and allow already accepted server work to finish.

- **A.** Abort pending verification and protected reads where supported. Let an already dispatched update settle while discarding its result and any UI effects. Document that logout does not cancel a submitted profile change.
- **B.** Also attempt to abort pending profile writes on the client. Document that the server may still apply any update it received and that aborting provides no rollback guarantee.

**Recommendation** A. Citizens get immediate logout and predictable treatment of changes they already submitted, while pending reads can stop early.

**Impact** Both protect the next session from stale results. B requires write cancellation plumbing and can yield an uncertain write outcome even when the client sees cancellation.

**Dependencies** GAP-005 governs the infrastructure reused. GAP-006 verifies races against both signed-out state and a later login.

**Owner selection** A. **Resolution status** Resolved.

## GAP-003 — Feedback and browser history

**Traceability** FR-007 through FR-009, FR-012 and AC-006 through AC-008.

**Decision needed** Choose feedback lifetime and define the outcome for restored browser entries. The current route shell handles History API navigation. A page may also be restored from the browser's back-forward cache. [MDN pageshow event](https://developer.mozilla.org/en-US/docs/Web/API/Window/pageshow_event)

Both options replace the current entry with the public landing page, focus its main heading, announce “You’ve been logged out.” as a status, and omit account details from feedback. Older protected entries and browser-restored snapshots must pass the existing signed-out guard before showing citizen data, including offline. Protected entries follow the existing redirect to login.

- **A.** Keep the confirmation visible on the landing page until the next route navigation. Hold it in application memory so a reload or separate visit does not announce an earlier logout.
- **B.** Use a dismissible notification on the landing page that expires after eight seconds or the next route navigation, whichever comes first. Dismissing it returns focus to the landing heading.

**Recommendation** A. Citizens can read the confirmation at their own pace, and it clears naturally when they move on.

**Impact** Both retain browser history and support offline logout. B adds a dismiss control and a second timer to manage.

**Dependencies** GAP-004 governs whether the confirmation can report success. GAP-006 defines history verification.

**Owner selection** A. **Resolution status** Resolved.

## GAP-004 — Tab scope and storage failure

**Traceability** FR-003, FR-004, FR-008, FR-009, FR-012, FR-013 and AC-003, AC-006 through AC-008, AC-012.

**Decision needed** Confirm which tabs logout affects and how CivicLens reports an inability to remove the token. Session storage is tab-scoped, and an opener can supply an initial copy to a newly opened tab. [MDN sessionStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/sessionStorage)

Both options remove only the CivicLens token. If removal fails, immediately clear in-memory auth and protected data, suppress restoration in the current document, redirect to the public landing page and display a warning that saved sign-in could not be cleared. Offer a retry for the storage cleanup. Report successful logout only when cleanup succeeds. If storage remains inaccessible, durable cleanup across reload cannot be guaranteed.

- **A.** Apply logout to the current tab. Document that other tabs with their own token copy remain independent.
- **B.** Also notify currently listening same-origin tabs to clear their local auth using a browser-only signal that contains no token or citizen information. Document the limitation for tabs that miss the signal and apply the same failure handling per receiving tab.

**Recommendation** A. It matches the existing sessionStorage model and gives citizens a clear boundary for what local logout covers.

**Impact** A leaves independently authenticated tabs signed in. B signs out more open tabs and needs cross-tab coordination and tests. Neither option changes the server lifetime of an issued JWT.

**Dependencies** GAP-003 supplies success feedback. GAP-006 verification must reflect the chosen tab scope and failure behavior.

**Owner selection** A. **Resolution status** Resolved.

## GAP-005 — Existing auth and API infrastructure

**Traceability** FR-005, FR-010, FR-013 and AC-004, AC-009, AC-011, AC-012.

**Decision needed** Resolve the specification's references to Axios and context. The route shell owns a shared auth hook with generation and timer handling. The centralized client uses Fetch. There is no separate auth context provider or Axios dependency to reuse.

- **A.** Accept the route-shell-owned hook and shared Fetch client as the existing equivalents. Extend their current boundaries and keep one auth state owner.
- **B.** Explicitly authorize refactoring shared auth ownership behind a React context and migrating centralized HTTP transport to Axios. Retain one auth state owner and one API client and preserve all current auth, registration and profile contracts.

**Recommendation** A. The current boundaries already support the required behavior and keep the changes focused on logout.

**Impact** A preserves the existing dependency set. B adds a dependency and increases regression coverage across existing API consumers.

**Dependencies** GAP-002 uses the selected request boundary. GAP-006 covers regressions for either choice.

**Owner selection** A. **Resolution status** Resolved.

## GAP-006 — Verification baseline

**Traceability** FR-003 through FR-011, FR-013 and AC-001 through AC-012.

**Decision needed** Confirm whether frontend browser verification and the existing regression suite are sufficient or whether a live backend smoke run is also required. Offline logout itself makes no backend request.

- **A.** Require the existing frontend regression suite, lint and build, plus deterministic browser tests for confirmation, offline logout with no logout request, storage cleanup and its failure path, reload, Back, direct protected navigation, stale reads and writes, expiry timer cleanup, re-login, keyboard focus, responsive layouts and reduced motion. Exercise real browser history restoration where supported and record actual back-forward cache coverage. Check the approved tab behavior and ensure existing API contracts stay intact.
- **B.** Require A and add a smoke run against an isolated running backend with documented local setup. Verify real login and profile access before logout, loss of protected UI after logout and successful re-login.

**Recommendation** A. Deterministic browser tests can reproduce offline conditions and orchestrate late responses. Existing regression coverage remains required.

**Impact** B adds live end-to-end integration evidence and a dependency on backend test infrastructure. A still verifies the browser behavior and local security boundary.

**Dependencies** Verify GAP-001 through GAP-005 as selected.

**Owner selection** A. **Resolution status** Resolved.
