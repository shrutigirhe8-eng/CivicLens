# CivicLens repository baseline

This is the snapshot from governance initialization. Dependency versions come from repository declarations and the frontend lockfile. Source and configuration findings come from static inspection.

| Area | Repository evidence and outstanding work |
| --- | --- |
| Backend | `backend/pom.xml` targets Java 17 and declares Spring Boot 4.2.0, Spring MVC via the Web MVC starter, Data JPA, Validation, Actuator, Flyway with PostgreSQL support, the PostgreSQL driver, DevTools, Lombok, and Spring Boot test starters. Wrapper scripts declare Wrapper 3.3.4 and Maven 3.10.1. The Java baseline contains a boot application and a JUnit Jupiter Spring context smoke test. Spring Security is absent from the POM. No project-written Mockito tests or dedicated integration test environment were found. |
| Database | `application.properties` uses environment placeholders for PostgreSQL connection settings, imports local environment configuration, and sets Hibernate DDL mode to `validate`. `backend/.env` is ignored and `backend/.env.example` provides setup keys. The Flyway directory exists locally and is empty, so a fresh Git checkout has no migration files. Live connectivity, server version, and migration history were outside this inspection. |
| Frontend | The lockfile pins React and React DOM 19.3.1, TypeScript 6.0.3, Vite 8.4.0, and ESLint 10.15.0. React and TypeScript lint and bundler configuration, a scaffold README, and Vite demo source are present. Feature organization, centralized API communication, and a frontend test runner have yet to be introduced. |
| Story tooling | No local Spec Kit configuration or story artifacts existed at initial inspection. Upstream workflows expect `.specify/memory/constitution.md`. If the owner authorizes integration, configure the chosen Spec Kit version to read this root file where supported, or use a generated mirror with a consistency check and edits made only at the root. [Upstream Spec Kit upgrade documentation](https://github.com/github/spec-kit/blob/main/docs/upgrade.md) |

## Runtime verification

The inspection did not resolve Maven dependencies, run application builds or tests, start either application, or connect to PostgreSQL. Installed dependency versions, runtime compatibility, database connectivity, server version, and applied migration history remain unverified. The repository contained no implemented user stories at inspection. CivicLens uses its custom workflow with root `constitution.md` as the canonical governance source.
