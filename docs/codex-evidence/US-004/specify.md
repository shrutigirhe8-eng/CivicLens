# US-004 — Specify evidence

## Understand

- Reviewed approved governance, story tracker, owner requirements and existing US-002/US-003 contracts. Checked Git status and used `rg` to inspect the route shell, auth hook and timers, shared header, API transport, and frontend test inventory.
- Confirmed a Fetch-based shared API client and a route-owned authentication hook. Identified five decisions for Clarify, including the architecture terminology discrepancy and pending-response behavior. No runtime checks ran.

## Document

- Created the [working specification](../../../specs/US-004-citizen-logout/spec.md) and updated the [story tracker](../../../specs/story-index.md) to Specify complete. Application code and later story stages were outside this work.
