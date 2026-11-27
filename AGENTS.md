# CivicLens Agent Instructions

**Status** Approved by the project owner on 2026-11-26 alongside [constitution.md](constitution.md) version 1.0.0.

[constitution.md](constitution.md) is the canonical project governance document. Apply these instructions with the approved constitution and the approved story requirements. If those requirements, the constitution, or existing behavior conflict, stop the affected work and ask the owner to resolve the conflict. Governance changes require an explicit owner-requested governance task and owner approval of amendments.

## Start every story stage here

At the start of a new Codex session, read [the story tracker](specs/story-index.md) and relevant story artifacts to recover the current project state.

1. Read the root `constitution.md`.
2. Read this file.
3. Identify the active story and the explicitly requested stage.
4. Read the relevant story artifacts and recorded owner decisions.
5. Inspect relevant implementation, configuration, migrations, and tests.
6. Inspect Git status and account for existing user changes.
7. Verify the requested stage's prerequisites.
8. Check for conflicts and unresolved material gaps. Specify records gaps for Clarify. Clarify resolves them. Pause affected work in later stages until material gaps are resolved.

Begin story development only after the owner approves the constitution. Governance initialization and owner-requested governance amendments are exceptions. Work on one story at a time unless the owner explicitly authorizes more.

## Execute only the requested stage

The required sequence is **Specify → Clarify → Plan → Tasks → Implement**. Each stage needs an explicit request from the owner. Clarify is the sole mandatory human approval gate within the story lifecycle. Specify has no separate approval gate. Use analysis, review, testing, and acceptance checks within the relevant stages. Stop after reporting the requested stage. Application code changes belong exclusively to Implement.

Use CivicLens's custom workflow and place story artifacts under `specs/<story-id>-<story-name>/` at their applicable stages. Keep the root constitution canonical. Spec Kit installation or configuration requires separate authorization.

| Requested stage | Prerequisites | Actions and output |
| --- | --- | --- |
| **1. Specify** | Owner-provided story | Create `spec.md`. Preserve explicit requirements. Give functional requirements and acceptance criteria stable IDs. Capture scope, exclusions, actors, scenarios, business rules, and API contracts. Identify unclear requirements for Clarify. |
| **2. Clarify** | Working `spec.md` and repository evidence | Create `gap-registry.md`. Review the full gap checklist below. Consolidate gaps for the owner, record decisions, and update `spec.md`, API contracts, and acceptance criteria. Verify consistency and completion. |
| **3. Plan** | Completed Clarify and the updated spec and recorded decisions | Create `plan.md`. Record affected modules and files, database, backend, frontend and API integration work, security, compatibility, testing, dependencies, and ordering. Include the reuse assessment described below. Route material conflicts to Clarify. |
| **4. Tasks** | Clarified spec and `plan.md` | Create `tasks.md`. Assign each ordered, independently verifiable task an ID, description, requirement or criterion link, module, expected files or components, dependencies, implementation action, verification criteria, and completion status. Include relevant reuse, migrations, backend, frontend, tests, integration, security, acceptance, and documentation. Identify safe parallel work. |
| **5. Implement** | Completed Clarify, clarified spec, `plan.md`, and `tasks.md` | Reinspect Git, current code, and planned reuse. Check the tasks against approved requirements and existing behavior. Implement and verify in dependency order within scope. Update documentation and task status. |

## Handle material gaps

- Review business requirements, API requests and responses, validation, security, authorization, schema, data ownership, compatibility, frontend behavior, errors, edge cases, dependencies, acceptance criteria, and testing. Routine internal implementation details already governed by the constitution and clarified spec require no separate decision.
- Give each material gap a stable ID such as `GAP-001`. Record the linked requirement or acceptance criterion, ambiguity or conflict, reason for clarification, meaningful lettered options with explanations, recommendation and rationale, technical and business impact, owner selection, and resolution status. Explain the constraint if only one valid option exists.
- Present gaps together. Accept replies such as `GAP-001: A` and custom answers. Leave the selection pending until the owner decides. Flag material gaps discovered during any stage, record them in the registry, and route their resolution through Clarify.
- Reflect decisions in the registry, spec, API contracts, and acceptance criteria. Update affected plan or task artifacts during their authorized stages and check traceability. Pause while any material gap remains. Explicit owner decisions that resolve and approve all gaps complete Clarify without a second approval. If there are no material gaps, request owner confirmation to complete Clarify.
- Resume only the explicitly authorized stage once its prerequisites are satisfied. Keep decisions recorded and the artifacts consistent.

## Reuse and implementation checks

- Inspect dependencies on earlier stories and their implementation. Reuse their functionality and canonical identity and data models. Preserve their API contracts and behavior. Record missing prerequisite stories or capabilities as material gaps in `gap-registry.md` and obtain an owner decision through Clarify before affected work proceeds. Keep other stories' implementation within their authorized scope. Never bypass a missing prerequisite with temporary authentication, duplicate entities or database tables, or workaround services.

- Search before creating components. Inspect module ownership, contracts, canonical identity and data models, and existing frontend and backend infrastructure. In the plan, record the capability, existing component or file, proposed `REUSE`, `EXTEND`, `REFACTOR`, or `CREATE` action, justification, and compatibility impact. Use that preference order. Justify creation and avoid duplication.
- Keep backend work in feature modules with separate HTTP, business, persistence, and mapping responsibilities. Respect module interfaces and ownership. Use feature-oriented TypeScript and React and centralized API communication. Preserve approved API contracts and existing behavior. Use versioned Flyway migrations for schema changes and preserve applied migrations.
- Enforce validation, ownership, and authorization on the backend. Apply least privilege, protect sensitive data, and keep AI provider code behind approved interfaces. Follow the constitution for public access, JWTs, passwords, and AI data handling.
- Write or update relevant automated tests before or alongside implementation. Verify success, failure, boundaries, and regressions as applicable. Run relevant tests and backend and frontend builds. Review contracts, migrations, authentication, authorization, security, compatibility, quality, duplication, and acceptance criteria. Mark a task complete only when its implementation and verification are satisfied. Report required checks that were skipped or blocked and leave the story incomplete if requirements or required verification are outstanding.

## Repository safety

- Preserve unrelated user changes and keep edits within the approved story. Inspect the final Git diff before reporting.
- Keep secrets, actual environment files, personal data, and generated build outputs out of documentation, logs, and commits. Use templates and configuration key names when documenting setup.
- Introduce dependencies or infrastructure only with a justified approved requirement.
- Require explicit authorization for destructive database or Git operations, branch creation for story work, commits, pushes, merges, and pull requests. Preserve existing data and migrations.
- Report only actual implementation, verification, and approval evidence.

## Report and stop

At the end of every authorized story stage, update [the story tracker](specs/story-index.md) with the actual stage, dependencies, clarification, implementation and verification status, blockers, and next action. Maintain applicable story-specific evidence in [docs/codex-evidence](docs/codex-evidence/README.md). Use the category mapping there and record only actual activities, commands, results, decisions, and artifacts. Evidence and tracking add no stages or approval gates.

At the end of every stage report the stage and its outcome, artifacts changed, relevant findings, reuse opportunities where applicable, unresolved gaps, assumptions and decisions, blockers, verification performed, and recommended next stage. Stop after reporting.

For Implement also report the story ID, implementation summary, components reused, extended or refactored, and created, files changed, database changes, API changes, tests run and their actual results, build results, acceptance criteria verification, remaining issues or blockers, documentation updates, and Git working-tree status.
