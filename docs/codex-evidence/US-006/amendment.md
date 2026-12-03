# US-006 — Amendment clarification evidence

Recorded the owner-approved changes to form order, mandatory evidence and coordinates, image and request limits, and reverse geocoding. Reviewed the existing form, Leaflet integration, streaming decoder, complaint persistence, Flyway constraints and regression suites. V3 limits image display order to 0–2, so support for five images needs a new migration that preserves existing records.

Updated the [specification](../../../specs/US-006-complaint-image-upload-and-location/spec.md), [gap registry](../../../specs/US-006-complaint-image-upload-and-location/gap-registry.md), preliminary [reuse assessment](../../../specs/US-006-complaint-image-upload-and-location/plan.md), [task checkpoint](../../../specs/US-006-complaint-image-upload-and-location/tasks.md) and [story tracker](../../../specs/story-index.md). Reviewed current provider documentation. GAP-012–014 await owner decisions. Application code and applied migrations were untouched. Tests and builds were outside this clarification checkpoint.
## Clarify completed

Recorded the owner's GAP-012 A, GAP-013 B and GAP-014 A approvals in the registry and specification. Verified fourteen resolved gaps and documented the exact JSON replay and error behavior, Geoapify data and credential boundaries, and both tile-outage confirmation paths. The tracker now awaits an explicit Plan request. The earlier planning and task checkpoints describe the state when they were written. No application or environment files changed. No tests or builds ran during this documentation stage.
