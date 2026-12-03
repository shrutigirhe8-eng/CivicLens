# Submit a civic complaint

Sign in and choose **Report a complaint** from your dashboard or **Report Issue** on the landing page. Enter the complaint details, select a category and type the location. On success, CivicLens displays your complaint reference and the `SUBMITTED` status. Keep the reference for your records. Use **Report Another Issue** for a fresh form or **Back to Dashboard** to finish.

If CivicLens cannot confirm the outcome, use **Retry original submission** while the form is open. This keeps the same request key and can return the original reference if the complaint already committed. Continuing with edited details requires acknowledgement that the first complaint may already exist.

Leaving, refreshing or signing out discards the form and its in-memory retry key. A complaint already sent can still be recorded after you leave. Without the original key, a later submission can create a separate complaint.

The submission API accepts authenticated citizen `POST /api/v1/complaints` with a UUID `Idempotency-Key` and a JSON body of up to 32 KiB. Flyway V2 adds the canonical complaint record and its replay key, linked to the existing user. See the [story specification](../specs/US-005-civic-complaint-submission/spec.md#api-contract) for the full contract.
