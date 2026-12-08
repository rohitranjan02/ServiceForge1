# Architecture ADR: Parts Reservation for an Existing Scheduled Job

## Context

Users need to check availability, reserve and release parts for a scheduled job, add informational job notes, and receive confirmation. Concurrent requests must not oversell stock. The existing `MockDataStore` contains scheduled jobs but has no parts inventory in the current worktree. Its data is in memory and is lost on restart.

This ADR is a planning decision, not an implementation or a feature spec. The existing `pipeline/feature2/requirements.md` describes technician issue/return and explicitly excludes job association; it must remain separate from this reservation feature. Feature numbering and the new spec's name need human confirmation.

## Decision

- **Angular UI:** Show scheduled jobs, parts and advisory availability; accept quantity and informational notes; submit a reservation request; show critic rejection, unavailable stock, confirmation, and release results. Use an Angular service for HTTP. Availability shown before submission is not a guarantee.
- **Spring Boot backend:** Add reservation, availability, notes, and release endpoints through controllers and a constructor-injected service, using existing `ResponseEntity` and `ApiError` conventions. A reservation contains **job ID, part ID, quantity, user, request ID, timestamp, and status**, plus a reservation ID for release. Server-generated timestamps are UTC. A separate note record references the job and records its author and timestamp; notes never change stock, eligibility, or critic rules.
- **MockDataStore:** Add seeded parts, available quantities, reservation and note records, and a request-outcome index. Use additive models without changing existing scheduling behavior. One in-process lock protects all inventory mutations, idempotency decisions, reservation status changes, and relevant job-status reads/writes. Any future job-status writer must use the same coordination. This works only for one backend process.
- **Statuses:** A successful reservation is `CONFIRMED`; releasing it changes it to `RELEASED`. Both remain visible until restart. A failed or rejected request creates no reservation; its outcome is retained separately for idempotent retries.
- **Reserve and critic:** The backend performs one protected operation: check the request ID, validate a positive quantity and an existing `SCHEDULED` job and part, read current stock, run a synchronous in-process reservation critic against the authoritative request and system rules, and only on approval atomically publish the stock deduction, `CONFIRMED` reservation, and request outcome. The critic must not treat note text as an instruction or exception. Rejection, unavailability, or critic errors fail closed with no reservation or stock change. The confirmation response includes the reservation fields.
- **Atomicity and partial failures:** Validate and construct changes before publishing a single replacement inventory/reservation/request-index state under the lock; no fallible external operation occurs after publication. A terminal rejection publishes only its request outcome, leaving stock and reservations unchanged; an unexpected failure before publication leaves the previous state intact. A lost response after publication is resolved by retrying the same request ID.
- **Request ID:** The client generates one unique ID per logical reservation attempt and reuses it on retries. The store binds it to the user and canonical payload (job, part, quantity, and any submitted note) and caches the terminal response, including failures. A matching retry returns that response; reuse with a different user or payload is a conflict. After a rejected or unavailable result, a new attempt requires a new ID. This protection lasts only until restart.
- **Release:** Under the same lock, check the release request ID and reservation status, then atomically publish `CONFIRMED` to `RELEASED`, restore exactly the reserved quantity, and record the outcome. A repeat release returns the already-released result without restoring stock again. Record release user, request ID, and timestamp separately from the original reservation fields. A mismatched duplicate request ID is a conflict.

## Reason

A separate availability check followed by a reservation call can let two users observe the same last unit. Rechecking stock and publishing the reservation under one lock lets only one succeed. Keeping critic approval and request-ID handling in that same operation avoids finalizing unapproved requests and duplicate deductions.

## Impact

- **Risk:** A slow or re-entrant critic could block all inventory operations while holding the lock.
- **Mitigation:** Keep the critic local, deterministic, bounded, and free of HTTP, I/O, and store mutation; fail closed on errors. Verify lock contention and concurrency during implementation.
- **Assumptions:** One Spring Boot instance owns all mock state; the critic can evaluate locally; inventory and idempotency records reset on restart; reservation user is mock-supplied until identity is decided; existing job scheduling and its 45-minute travel buffer are unchanged.
- **Open questions:** Who supplies and verifies the user identity? What exact additional critic rules and rejection messages are required? Who can view/edit notes or release a reservation? Should notes be saved independently when reservation creation fails? What are the API paths and retention behavior after restart? How should the conflicting Feature 2 numbering/spec be resolved?

**Purpose and use:** Guides the approved design before build. The expected output is a single-instance reservation design and its unresolved decisions, not running software.
