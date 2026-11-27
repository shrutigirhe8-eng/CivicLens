# CivicLens Constitution

**Version** 1.0.0  
**Status** Approved  
**Owner approval date** 2026-11-26

The project owner approved this constitution and its corresponding [AGENTS.md](AGENTS.md).

## Product vision

CivicLens helps citizens register and submit civic complaints about public infrastructure and community issues, manage evidence, track progress, and participate in verifying resolutions. The vision includes categorization, administrative management and status changes, AI-assisted classification and duplicate identification, transparent resolution, secure authentication and authorization, and public access where explicitly permitted. Every capability enters development through an explicit user story.

## Principles

### I. Specification-driven development

Preserve every explicit story requirement, including the identifier, title, business, functional and non-functional requirements, actors, API methods and paths, parameters, request and response bodies, status codes, validation, access rules, UI behavior, and acceptance criteria where provided. Record missing, ambiguous, or conflicting requirements for owner clarification. Keep each story within its approved scope. Treat prior implementation assumptions as unapproved unless supported by an approved requirement.

### II. Mandatory development lifecycle

Every story follows **Specify → Clarify → Plan → Tasks → Implement**. Execute each stage only when explicitly requested by the project owner. Completing a stage gives no authorization to start the next one. Clarify is the sole mandatory human approval gate within this lifecycle. Specify has no separate approval or acceptance status. Analysis, testing, review, documentation, and acceptance verification belong within these stages. Owner approval of this constitution is a governance prerequisite for starting story development.

### III. Modular monolith backend architecture

Use a feature-oriented modular monolith. Under the current base package, `com.example.backend`, organize business capabilities under `modules/<feature>`, with only the relevant `controller`, `dto`, `entity`, `mapper`, `service`, `repository`, `exception`, and `enums` packages. Use sibling `common`, `config`, and `security` packages when shared responsibilities warrant them. Keep Flyway migrations under `src/main/resources/db/migration` and mirror applicable production packages under `src/test/java`. Identity, complaint, administration, evidence, notification, and AI are candidate boundaries. Create packages and components only as required by an approved story.

### IV. Separation of responsibilities

| Layer | Responsibility |
| --- | --- |
| Controllers | Handle HTTP requests and responses, validate requests, and delegate to services. Keep business rules and database access out of controllers. |
| Services | Own business rules, transactions, and business-level authorization. Coordinate repositories and approved service interfaces. |
| Repositories | Own persistence and queries. Keep business workflows in services. |
| Entities | Model persistence, relationships, and constraints. Keep persistence entities out of public API responses. |
| DTOs | Define explicit request and response contracts, declare input validation where appropriate, and expose only required fields. |
| Mappers | Own reusable transformations between DTOs and entities. |

Keep shared infrastructure, configuration, and security separate from feature-specific business rules.

### V. Reuse before creation

Inspect existing entities, DTOs, controllers, services, repositories, mappers, enums, validation, exception handling, response contracts, authentication, authorization, tables, migrations, frontend components, hooks, API clients, and tests. Reuse compatible components first. Extend them while preserving behavior when needed. Refactor only when justified and in scope. Create components only when the preceding options are unsuitable. Preserve canonical identity and other business models. Avoid duplicate components, tables and endpoints, unnecessary abstractions, circular dependencies, and uncontrolled access to another module's persistence layer. Use explicit interfaces at module boundaries.

### VI. Frontend architecture

Use React and TypeScript with feature-oriented organization. Use `src/app` for app composition and place feature-specific components, pages, hooks, services, types, and utilities under `src/features/<feature>` as needed. Use shared `components`, `services`, `hooks`, `types`, `utils`, `assets`, and `styles` directories where justified by use. Adapt to the existing structure and create directories when needed.

Centralize API communication and authentication state. Reuse components and keep presentation separate from business logic. Build responsive, accessible interfaces with relevant loading, success, empty, and error states. Validate inputs, follow approved API contracts, and protect routes when required. The backend remains responsible for authoritative validation and authorization.

### VII. API contract integrity

Preserve owner-approved paths, HTTP methods, request and response field names, types, status codes, authentication, authorization, validation, and errors. Apply consistent REST conventions where the contract leaves room for implementation decisions. Record incomplete, conflicting, or incompatible contracts as clarification gaps. Centralize exception handling and reuse compatible mechanisms. Use a response wrapper only where compatible with the approved contract. Preserve backward compatibility unless the owner explicitly approves the breaking change.

### VIII. Database integrity and migration discipline

Use PostgreSQL and manage schema changes through versioned Flyway migrations as the authoritative schema history. Use Hibernate validation or an approved equivalent and keep automatic Hibernate schema updates out of the permanent strategy. Protect integrity with suitable primary and foreign keys, uniqueness, indexes, and transactions for atomic operations. Reuse canonical tables and relationships. Preserve applied migrations and add new versions for later changes. Explicit approval is required for destructive data operations, including drops, truncation, and resets. Keep credentials in environment-based configuration and keep real environment files with secrets out of version control. Report configuration discrepancies and resolve them through authorized implementation tasks.

### IX. Authentication, authorization and security

The intended access categories are `CITIZEN`, `ADMIN`, and anonymous visitors. Anonymous access is unauthenticated and requires a persisted role only if explicitly specified. Approved stories define permissions, public access, and any additional roles. Enforcement belongs on the backend and includes resource-level ownership checks to prevent insecure direct object references. Apply least privilege and validate all untrusted input. Protect sensitive data in logs, responses, and exceptions.

Use secure one-way password hashing and keep plaintext passwords out of storage and logs. When JWT authentication is approved, sign and validate tokens, verify authenticity and expiration, and reject invalid, expired, or tampered tokens. Clarify role naming, token storage, logout, revocation and lifecycle, and permissions where unresolved. Keep signing keys, credentials, and API keys out of source code.

### X. AI integration and responsible behavior

Use replaceable service interfaces and isolate provider-specific logic from core business rules. Handle outages, timeouts and malformed responses. Validate AI output before use, minimize citizen data sent to external providers, and treat predictions as estimates. Preserve human oversight for consequential administrative decisions. Define fallbacks that preserve data integrity and prevent unauthorized decisions. Support deterministic tests through mocks or test doubles. Clarify providers, models, integration strategies, confidence thresholds, and fallbacks in the relevant story.

### XI. Testing and quality assurance

Each implementation requires appropriate automated tests. Cover applicable units, services, controller/API contracts, persistence, integration, authentication, authorization, input validation, frontend components and interactions, regressions, and acceptance criteria. Cover success, failure, and boundary conditions. Write or update tests before or alongside implementation and work test-first where practical. Preserve existing test coverage and approved acceptance criteria. Run relevant tests and builds before marking a story complete. Report actual results and mark verification incomplete when a required check cannot run.

### XII. Maintainability and code quality

Use clear names, consistent conventions, simple readable designs, suitable SOLID principles, focused changes, and meaningful error handling. Minimize duplication. Avoid premature optimization, unnecessary patterns, unrelated refactoring, dead code, and placeholders presented as finished work. Keep business values configurable or explicitly defined when required.

### XIII. Documentation and traceability

Give each story its own artifacts. Use `specs/<story-id>-<story-name>/` with `spec.md`, `gap-registry.md`, `plan.md`, and `tasks.md` created during the applicable stages. Add API contracts, data models, or test evidence when needed. Link story requirements and acceptance criteria to clarification decisions, plans, tasks, code changes, and tests. Update relevant documentation when approved changes affect architecture, APIs, setup, or database behavior. Document module ownership, interfaces, data flows, architectural decisions, public API behavior, authentication, and errors as applicable.

### XIV. Git and repository safety

Inspect Git status at startup and review the final diff. Preserve user changes and keep edits focused. Use story branches when authorized. Keep secrets, private data, generated outputs, and unrelated files out of commits. Commit, push, merge, PR creation, and destructive Git operations require explicit authorization.

### XV. Constitution governance

This root constitution is the canonical source of project-wide principles. [AGENTS.md](AGENTS.md) implements its operating rules. Approved stories define feature behavior within these principles. Report conflicts between the constitution, story, or existing behavior and seek clarification before affected work proceeds.

Propose amendments explicitly with their rationale, affected principles, and implementation implications. Obtain owner approval, update the version when appropriate, and update AGENTS.md when execution rules change. Amend governance through an authorized governance task. Governance initialization and owner-requested governance amendments may proceed while the constitution is in draft.

## Cross-story dependencies

Inspect prerequisite stories, their artifacts, and the current implementation before planning and recheck them before implementation. Reuse prior functionality and canonical identity and data models. Preserve previously implemented behavior and API contracts. Record missing prerequisite stories or capabilities as material gaps in `gap-registry.md` and obtain the owner's decision through Clarify before affected work proceeds. Keep prerequisite implementation within its own authorized story. Temporary authentication, duplicate entities or tables, and workaround services must never substitute for missing prerequisites.

## Story tracking and development evidence

Use the custom specification-driven workflow in this constitution. Keep [the story tracker](specs/story-index.md) current at the end of every authorized story stage. At the beginning of each Codex session, inspect the tracker and relevant story artifacts to recover project state. Record only real stories and statuses supported by the artifacts. The tracker supports the workflow without adding an approval gate.

Maintain applicable story-specific Build with Codex evidence under [docs/codex-evidence](docs/codex-evidence/README.md), using the category mapping in its README. Record actual activities, commands, results, decisions, and implementation evidence. Evidence categories are reporting labels within the five stages and confer no authorization or approval. Omit evidence for activities that have not occurred.

## Story stages

### 1. Specify

Read the governance documents, existing specifications, and relevant implementation. Create `spec.md` from the owner's story. Assign stable IDs to functional requirements and acceptance criteria. Document scope, exclusions, actors, scenarios, rules, and API contracts. Preserve explicit requirements and flag unresolved items for Clarify without selecting business behavior. Produce the working specification and its list of unresolved requirements. End the stage without application code changes or a separate approval request.

### 2. Clarify

Use `spec.md` and repository evidence to review business rules, API requests and responses, validation, authorization, security, schema, data ownership, compatibility, UI behavior, errors, edge cases, dependencies, acceptance criteria, and testing. Create `gap-registry.md` and consolidate all material gaps. Each entry includes a stable ID such as `GAP-001`, related requirement or criterion, missing or conflicting information, reason a decision is needed, meaningful lettered options with explanations, recommended option and rationale, business and technical impact, owner selection, and resolution status. Explain the constraint when only one valid option exists.

Accept compact selections such as `GAP-001: A` and custom answers. A recommendation conveys no approval. Record owner decisions and update `spec.md`, including affected API contracts and acceptance criteria. Check that the artifacts agree and that all material gaps are resolved. Pause for unresolved decisions. If there are no material gaps, request explicit confirmation that Clarify is complete. Recorded owner decisions that resolve and approve every gap satisfy Clarify without a second approval. Planning requires completed Clarify and a separate explicit request to execute Plan.

### 3. Plan

Verify Clarify is complete and use the clarified specification and recorded decisions. Inspect the current implementation. Produce `plan.md` covering affected modules and files, backend and frontend work, database changes, API integration, test strategy, security, compatibility, dependencies, and sequencing. For each required capability, list the existing component or file where applicable, proposed action (`REUSE`, `EXTEND`, `REFACTOR`, or `CREATE`), justification, and compatibility impact. Check the plan against the constitution and specification. Route material requirements or architecture conflicts to Clarify. End the stage with documentation only.

### 4. Tasks

Use the clarified specification and `plan.md` to produce `tasks.md`. Give each ordered, independently verifiable task an ID, description, linked requirement or acceptance criterion, module, expected files or components, dependencies, implementation action, verification criteria, and completion status. Include relevant reuse, migrations, backend, frontend, tests, integration, security, acceptance checks, and documentation work. Identify tasks that can safely run in parallel. Perform consistency analysis within this stage as needed. End the stage with documentation only.

### 5. Implement

Read both governance files and all story artifacts. Verify Clarify is complete and the plan and tasks exist. Inspect Git status, recheck current code and reusable components, and reconcile tasks with approved behavior before editing. Execute tasks in dependency order within story scope. Follow module boundaries, preserve API contracts and existing behavior, and write or update relevant tests.

Run relevant tests and applicable backend and frontend builds. Check APIs, migrations, authentication, authorization, security, compatibility, maintainability, duplication, and every acceptance criterion as applicable. Review the final Git diff and update documentation and task status. Mark tasks complete only after implementation and verification. Keep the story open if required behavior or verification is outstanding.

Report the story ID, implementation summary, components reused, extended or refactored, and created, files changed, database and API changes, tests run and actual results, build results, acceptance verification, issues or blockers, documentation updates, and Git working-tree status. Commit and push only when explicitly authorized.

## Technology standards

The intended stack is Java 17, Spring Boot, Maven Wrapper, Spring MVC, Spring Data JPA, Spring Security, Bean Validation, PostgreSQL, Flyway, JUnit, Mockito, and suitable integration test infrastructure. The frontend uses React, TypeScript, Vite, and ESLint. Add dependencies or infrastructure only when a justified approved requirement warrants them.

See [the repository baseline](docs/repository-baseline.md) for inspection findings.
