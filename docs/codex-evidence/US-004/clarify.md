# US-004 — Clarify evidence

## Understand

- Reviewed the approved governance, story tracker and US-004 specification. US-002 and US-003 are recorded complete.
- Inspected the Git worktree and searched the frontend auth hook, route shell, shared API client, profile feature and browser tests. Existing worktree changes belong outside this Clarify update.
- Found existing generation tracking, timer cleanup, profile read cancellation, protected routing and a shared account avatar. The route shell owns the auth hook, and the shared client uses Fetch.
- Recorded six decision groups. Coverage was separated from the architecture discrepancy so each could be decided independently.
- On 2026-11-27, the owner selected Option A for GAP-001 through GAP-006. The selections approve the avatar dropdown, request cleanup and stale-result rules, landing-page confirmation and history behavior, current-tab scope and storage failure handling, reuse of the auth hook and Fetch client, and deterministic frontend verification.

## Document

- Recorded all six selections in the [gap registry](../../../specs/US-004-citizen-logout/gap-registry.md), reflected them in the [specification](../../../specs/US-004-citizen-logout/spec.md) and acceptance criteria, and updated the [story index](../../../specs/story-index.md) to Clarify complete. The existing API contracts remain applicable.
- Application tests and builds were not run for this documentation-only stage.
