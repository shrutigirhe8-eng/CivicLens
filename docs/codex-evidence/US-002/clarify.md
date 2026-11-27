# US-002 — Clarify evidence

## Understand

- Reviewed the working specification, governance requirements, story tracker, and US-001 completion state. Checked Git status and inspected the existing Identity repository, canonical role constraint, Spring Security configuration, frontend JSON client and Vite proxy with `Get-Content` and `rg`.
- Confirmed the reusable Argon2id encoder, registration-scoped limiter and security, shared frontend components and Playwright setup. Reviewed primary JWT and authentication guidance referenced in the gap registry. No runtime checks were performed.

## Document

- Added the [gap registry](../../../specs/US-002-citizen-login-and-jwt-authentication/gap-registry.md) with 12 material decisions and updated the [story tracker](../../../specs/story-index.md) to Clarify in progress. All owner decisions remain pending and the supplied API contracts are unchanged.
- Recorded the owner's decisions for all 12 gaps and reconciled the specification, contracts, acceptance criteria, dependent gap notes, and tracker. Bearer-only transport, stateless security, frontend recovery rules, and verification are now specified. Clarify is complete.
