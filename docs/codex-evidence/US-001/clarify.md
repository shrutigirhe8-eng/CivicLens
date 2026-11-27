# US-001 — Clarify evidence

## Understand

- Read the approved governance files, story tracker, story specification, and evidence guide with `Get-Content`. Reviewed 14 functional requirements, 17 acceptance criteria, and five API response contracts.
- Ran `git status --short --untracked-files=all` and `rg --files backend/src frontend/src`. Inspected the Maven and frontend manifests, Vite configuration, and backend context test with `Get-Content`. Found starter infrastructure with no registration code, declared Spring Security starter, frontend route or proxy configuration, or frontend test script.
- Listed the migration directory with `Get-ChildItem`, checked the Hibernate schema-validation setting with `rg`, and verified that the local environment file is ignored with `git check-ignore backend/.env`. The migration directory was empty. No live database or runtime verification was performed.

## Document

- Created the [gap registry](../../../specs/US-001-citizen-registration/gap-registry.md) with 16 material decisions, recommendations, and dependencies. The working specification retains the supplied contracts while decisions are pending.
- Updated the [story tracker](../../../specs/story-index.md) to show Clarify in progress. Owner selections and implementation verification remain pending.

## Owner decisions recorded

- Recorded option A for all 16 gaps, with owner amendments on password spaces, global exception handling, and work deferred to user story 2. Updated the working specification and story tracker. Fifteen gaps are resolved. GAP-016 remains open for the trusted-edge policy details required by the selected option.
- The owner subsequently changed GAP-016 to option B. Updated the registry, specification, and tracker to record application-level throttling. GAP-016 remains open for the rate-limit policy, deployment topology, and HTTP 429 contract.
- The owner confirmed option B with the complete single-instance rate-limit policy and exact HTTP 429 contract. Recorded the resolution and updated the specification, including throttling acceptance criteria. Clarify is complete with all 16 decisions recorded.
