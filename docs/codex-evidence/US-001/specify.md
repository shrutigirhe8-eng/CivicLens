# US-001 — Specify evidence

## Understand

- Read the approved constitution and agent instructions, the evidence guide, and the empty story tracker with `Get-Content`.
- Ran `git status --short --untracked-files=all` and listed repository files with `rg --files --hidden` using exclusions for Git internals, local dependencies, build output, environment secrets, and the lockfile. The working tree already contained five untracked governance and supporting files.
- Inspected the POM and Hibernate validation setting with `rg -n`, listed the Flyway directory with `Get-ChildItem`, and read the backend entry point, context test, frontend entry point, and frontend package manifest with `Get-Content`. Found the starter infrastructure, an empty migration directory, and no registration implementation or prior story dependency. Live database state was outside the inspection.

## Document

- Created the [working specification](../../../specs/US-001-citizen-registration/spec.md) with the supplied requirements, response contracts, acceptance criteria, and unresolved decisions.
- Updated the [story tracker](../../../specs/story-index.md) to record Specify completion and pending Clarify. No clarification selections, implementation results, or test results were recorded.
