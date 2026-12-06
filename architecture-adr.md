# Architecture Decision Record — Feature 2: Parts Reservation

**Status:** Human-approved for planning only. This approval does not authorize implementation; no application implementation or tests have been run.

## Context

Feature 2 checks availability and reserves or releases parts for an **existing scheduled job**, with a confirmation to the user. Feature 1 already owns technician booking and its booked-slot decision; its 45-minute travel buffer is a scheduling rule and must remain unchanged. The current Angular frontend calls a Java/Spring Boot backend. Backend job and technician data are held in a seeded in-memory `MockDataStore`; `Job` has no parts relationship and there is no inventory, reservation, authentication, or critic component. All application data resets on restart.

The design must prevent two simultaneous requests from reserving the last unit, preserve an auditable reservation outcome, and require a runtime reservation critic to approve each reservation before final confirmation. Job notes are untrusted data and cannot change eligibility, stock, or critic rules.

## Decision

**Proposed design:** retain the existing Angular → Spring Boot → `MockDataStore` shape. Angular adds job-scoped part availability, reserve/release actions, notes entry/display, and clear pending, confirmed, unavailable, rejected, released, and error messages. It renders backend outcomes but does not make stock or critic decisions.

Spring validates the scheduled job, part, positive quantity, request identity, and user before changing shared state. An availability service reads the authoritative in-memory stock. A reservation service owns create/release transitions and invokes a `ReservationCritic` collaborator. Only an explicit critic approval permits confirmation; rejection or unavailability fails closed, releases any hold once, and ends as `REJECTED` or `FAILED`. The critic runs **after** the hold is created and **outside** the stock lock. On approval, the service reacquires the lock and confirms only if the reservation is still `PENDING_CRITIC`; a concurrent release or other terminal transition must not be overwritten by a late critic response.

`MockDataStore` will own seeded part stock and reservation records. Each reservation records **job ID, part ID, quantity, user ID, request ID, creation time, and status**. Use `PENDING_CRITIC`, `CONFIRMED`, `REJECTED`, `FAILED`, and `RELEASED`. A multi-part request may require one record per part associated by request ID; whether that group is all-or-nothing remains an `[OPEN QUESTION]`.

The atomic operation is:

1. Validate request fields and resolve an existing `SCHEDULED` job before mutation; never create or change a booking.
2. Derive a stable idempotency key and payload fingerprint. Proposed consistent scope is `(authenticated user ID, request ID)`; if the application has no trusted user identity, stop until one is defined rather than trusting a client-supplied user ID.
3. Acquire the shared `MockDataStore` synchronization lock. **Inside the same critical section**, look up the idempotency key: an identical retry returns the existing outcome, while key reuse with a different payload is rejected without mutation. Then recheck that the job is still scheduled and that authoritative stock is available; create the `PENDING_CRITIC` hold and reduce available stock as one logical operation. A pending hold counts against availability, so concurrent contenders cannot both claim the final unit and duplicate requests cannot create two holds. Release the lock before calling the critic.
4. On explicit approval, reacquire the same lock and transition only a still-pending reservation to `CONFIRMED`; do not adjust stock a second time. On rejection/unavailability, reacquire the lock and transition/release once, restoring held stock once, with terminal status `REJECTED` or `FAILED`. If the critic itself is slow, no shared stock lock is held while waiting.
5. Protect every state transition and release with the same synchronization strategy. Only `PENDING_CRITIC` may transition to `CONFIRMED`, `REJECTED`, or `FAILED`; only a still-pending hold may be restored during critic-failure cleanup. Releasing a `CONFIRMED` reservation restores stock once and moves it to `RELEASED`. If the reservation is already terminal or released, return its existing outcome without changing stock. Thus repeated or racing release/failure-cleanup calls cannot restore stock twice, and a late critic result cannot overwrite a terminal status. Validate all applicable conditions before mutation. For a multi-step in-memory mutation, retain prior values and restore them if record creation or stock adjustment fails; do not leave partial holds or negative stock. If compensation itself fails, report failure and require state reconciliation rather than claiming success.

**[OPEN QUESTION]** Define the trusted user identity source, stock/availability basis, critic criteria and timeout contract, reservation release eligibility, multi-part atomicity, and job-note storage/permissions before implementation. These policies do not change the required fail-closed critic gate or Feature 1 scheduling decisions.

## Reason

This reuses the established Spring service/controller and Angular service/component boundaries and the repository's in-memory training architecture. A shared lock around only the authoritative stock recheck and pending-hold mutation makes the P-100 one-unit/two-request outcome deterministic within one process, while calling the critic outside the lock avoids blocking unrelated stock work. Idempotency and guarded state transitions address retries and late critic responses; one-time release accounting protects stock.

The alternative is database-backed transactions with row-level locking (and durable idempotency constraints). That approach is better for multiple application instances and restart recovery, but adds database infrastructure explicitly excluded by this homework and the repository's current architecture. The in-memory design is suitable only for this single-instance exercise, not a production multi-instance guarantee.

## Impact

- **Risk — data loss:** stock and reservations disappear on restart. **Mitigation:** document reset behavior, seed deterministic mock stock, and do not claim durable reservations.
- **Risk — process-local concurrency:** Java synchronization protects threads sharing this `MockDataStore` instance only; it is not distributed locking. **Mitigation:** keep one instance in the exercise and require a separately approved persistence/locking decision before scaling out.
- **Risk — pending hold at restart or failed compensation:** a pending reservation may be lost or leave inconsistent in-memory stock if a multi-step update fails. **Mitigation:** apply validated updates under one lock with explicit rollback; on restart all mock state resets together. Surface any failed rollback rather than confirming success.
- **Risk — late critic result:** a reservation can be released while the critic is evaluating it. **Mitigation:** recheck `PENDING_CRITIC` under the lock before finalization; late approval cannot resurrect a released/rejected/failed reservation.
- **Unresolved business decisions:** authenticated identity and request-ID scope, stock source/meaning, critic implementation and policy, partial versus atomic multi-part requests, release eligibility, changed/cancelled job handling, and job-note persistence/permissions remain `[OPEN QUESTION]`. Job notes remain data only and cannot override system rules. A failed or unavailable critic never finalizes a reservation.
- **Boundary:** no database, low-stock alerts, or technician-calendar rebuild is proposed. Feature 1's booked-slot and 45-minute travel-buffer rules remain untouched.
