# US-002 — Specify evidence

## Understand

- Reviewed the approved governance, story tracker, US-001 task checklist and implementation evidence. Confirmed 11 verified prerequisite tasks and the recorded completion of all 20 US-001 acceptance criteria.
- Ran `git status --short --untracked-files=all`, listed application and story files with `rg --files`, and searched Identity, Spring Security, and frontend source for reuse points. Found the canonical V1 migration, existing role and encoder, registration-only security and throttling, shared layout, credential-omitting client, and login placeholder.
- Reviewed the supplied login and current authentication contracts, validation, frontend requirements and exclusions. Flagged 11 pending clarification topics. This was static inspection. No builds, tests, or database checks ran.

## Document

- Created the [US-002 working specification](../../../specs/US-002-citizen-login-and-jwt-authentication/spec.md) and updated the [story tracker](../../../specs/story-index.md) to Specify complete. Proposed JWT policy decisions remain pending.
