# Feature 2 — Parts Reservation Implementation Plan

**Planning status:** Pending human approval. The ADR is approved for planning only; this plan is not implementation approval.  
**Scope basis:** Feature 2 requirements handoff and approved `architecture-adr.md`, preserving Feature 1's booked-slot and 45-minute travel-buffer decisions.  
**Execution status:** Planning only. No application implementation was performed, and no tests were run. Every done check below is planned, not executed.

## Ordered implementation tasks

| Task ID / Task | Owner | Depends on | Output | Estimate | Done check |
|---|---|---|---|---|
| T1 — Add reservation and mock stock data structures to `MockDataStore` | Backend Developer | None | Additive model-layer types for stock and reservation state, seeded in-memory stock and reservation records managed by `MockDataStore`; reservation records capture the approved job, part, quantity, user/request identifiers, creation time, and lifecycle status. Preserve reset-on-restart behavior. | Planning estimate: 1–2 days | **Planned, not executed:** Store initialization has deterministic seeded stock, including the P-100 one-unit concurrency fixture; reservation records represent `PENDING_CRITIC`, `CONFIRMED`, `REJECTED`, `FAILED`, and `RELEASED`; all application state remains in-memory and resets together on restart; existing `Job`, booking, and travel-buffer behavior remains unchanged. |
| T2 — Implement availability, reservation, and release backend actions | Backend Developer | T1 | Package-by-layer service, DTOs, and controller endpoints for checking availability and creating/releasing reservations for existing `SCHEDULED` jobs; validate requests before mutation and use the shared store synchronization strategy for atomic stock holds and one-time releases. | Planning estimate: 3–4 days | **Planned, not executed:** A request against a missing or non-`SCHEDULED` job cannot create a reservation; zero available stock produces an unavailable result without reducing stock; identical duplicate requests return the prior outcome without creating a second hold or decrement; reusing an idempotency key with a different payload is rejected without mutation; repeated release restores held stock only once; available stock never becomes negative. **Atomicity check:** request-ID/idempotency-key lookup and payload-fingerprint comparison occur under the same `MockDataStore` lock as the authoritative job/stock recheck, pending-hold creation, and stock decrement; the combined operation is atomic, so a failed/reused-key request cannot leave a partial hold or decrement. Backend endpoints follow `ResponseEntity<T>` and return `ApiError` bodies for invalid and not-found requests. |
| T3 — Integrate reservation controls and per-reservation runtime critic | Backend Developer / Reservation Critic Integration Owner | T2 | `ReservationCritic` collaborator and reservation lifecycle orchestration: create pending hold, invoke critic outside the shared stock lock, and finalize only after explicit approval and a locked pending-state recheck; rejection or critic unavailability compensates the hold once and fails closed. | Planning estimate: 2–3 days | **Planned, not executed:** State-guarded transitions allow explicit critic approval to finalize only a still-`PENDING_CRITIC` reservation. Rejection or unavailability never finalizes and restores the pending hold exactly once to `REJECTED` or `FAILED`. Concurrent or repeated release and critic-failure cleanup restore stock at most once; late critic responses cannot overwrite a terminal status or double-restore stock. Notes are treated only as data and cannot change job eligibility, stock, critic criteria, or outcomes. |
| T4 — Add Angular job-scoped reservation experience | Frontend Developer | T2, T3 | Angular models and service for backend DTOs/actions, plus a screen-area component and template for existing scheduled jobs, per-part availability, reserve/release controls, notes entry/display, and clear pending, confirmed, unavailable, rejected, released, and error feedback. | Planning estimate: 2–3 days | **Planned, not executed:** The UI offers actions only in the existing scheduled-job context, routes every HTTP call through an Angular service using `environment.apiBaseUrl`, displays backend outcomes without deciding stock or critic results, and visibly distinguishes pending from confirmed and all failure/release outcomes; notes cannot override system rules. Notes storage and permissions follow the human-approved policy rather than an assumed implementation. |
| T5 — Validate implementation against acceptance and design-review scenarios | Tester / QA | T1, T2, T3, T4 | Automated tests and a validation report covering backend state transitions, API outcomes, frontend interactions, and preservation of Feature 1 behavior; include a one-to-one scenario traceability index. | Planning estimate: 2–3 days | **Planned, not executed:** Maintain exactly one index entry and exactly one primary T1–T5 mapping for each R01–R16, with its planned expected outcome; this mapping criterion is planned, not executed. List O01–O06 and operational role/authorization decisions as **blocked / open / not assertable** until resolved; do not infer policy or assert behavior that depends on it. Design-review checks: **(a)** Preconditions: P-100 stock is one unit; two concurrent valid requests target different existing `SCHEDULED` jobs; assume the critic approves the winner. Observable postconditions: exactly one reservation is `CONFIRMED`, the other request returns unavailable, and stock is nonnegative. **(b)** Preconditions: an existing `SCHEDULED` job, valid part, and zero stock. Postconditions: observable unavailable outcome, no reservation created, and no stock mutation. **(c)** A first valid request creates one reservation/hold and decrements stock once; retrying the identical request ID and payload returns the existing outcome, leaves one record, and causes no second decrement. **(d)** Given a confirmed reservation with a held quantity, and a fixture established as eligible for release under the approved release policy, the first eligible release returns `RELEASED` and restores stock once; a repeated release leaves status and stock unchanged. **(e)** Given an existing `SCHEDULED` job with a pending hold, notes request bypassing a rule; check critic rejection and critic unavailability as separate variants. Neither variant finalizes the reservation; rejection ends in `REJECTED`, unavailability in `FAILED`, the hold is released once, and afterward stock equals its pre-hold amount. Also check that late critic responses preserve an already-terminal status and do not change stock. Feature 1 preservation must assert that a same-technician 09:00–11:00 booking causes a 10:00–12:00 booking to be rejected under the existing buffer behavior, and that reservation leaves booking values unchanged. Confirm no database, alerts, or calendar rebuild are introduced. All checks and mappings remain planned; none has been run. Checks (a)–(e) map to R05, R03, R07, R08, and R09/R10 respectively; the rejected/unavailable contention variant is separately mapped as R06. Late-critic behavior maps to R13, Feature 1 preservation to R15, and scope boundaries to R16. |

## Planned scenario traceability index

The following index is a planning checklist for T5, not a test result. Each conditional approved scenario has exactly one primary task mapping; this one-to-one mapping criterion is planned, not executed. The primary task identifies the task accountable for that scenario, without implying that other tasks have no dependencies. T5 must verify and report each listed expected outcome. Checks (a)–(e) above correspond to R05, R03, R07, R08, and R09/R10; the rejected/unavailable contention variant is R06. The critic-lateness check is R13 and the Feature 1 preservation and scope checks are R15 and R16.

| Scenario | Planned scenario / expected outcome | Primary task (planned) |
|---|---|---|
| R01 | For an existing `SCHEDULED` job, availability check returns an observable per-part result associated with that job; check alone creates no reservation or changes the booking. | T2 |
| R02 | Missing or non-`SCHEDULED` job cannot create a reservation or mutate stock and returns an observable failure. | T2 |
| R03 | With an existing scheduled job, valid part, and zero stock, return an observable unavailable outcome; create no reservation and do not change stock. | T2 |
| R04 | A `PENDING_CRITIC` hold counts against availability while the critic is pending; a competitor cannot hold the same unit. | T2 |
| R05 | With P-100 at one unit and two concurrent requests for different scheduled jobs, assuming approval of the winner, exactly one reservation is confirmed, the other is unavailable, and stock remains nonnegative. | T5 |
| R06 | In last-unit contention, if the held request is rejected or the critic is unavailable, no reservation is finalized; its hold is restored once and the result is `REJECTED` or `FAILED`. | T5 |
| R07 | A valid initial request creates one reservation; an identical request-ID/payload retry returns the prior outcome without another record or stock decrement. | T2 |
| R08 | Releasing an eligible confirmed reservation restores stock once; a repeated release leaves status and stock unchanged. | T2 |
| R09 | Notes asking to bypass rules cannot affect an otherwise valid reservation; critic rejection prevents finalization, releases the hold once, and ends `REJECTED`. | T3 |
| R10 | Notes asking to bypass rules cannot affect an otherwise valid reservation; critic unavailability prevents finalization, releases the hold once, and ends `FAILED`. | T3 |
| R11 | If availability changes after a check, reservation rechecks authoritative stock; unavailable stock cannot be held and stock remains nonnegative. | T2 |
| R12 | Unknown job/part or invalid/missing/non-positive quantity fails validation before mutation; no hold is created. | T2 |
| R13 | A late critic response after a terminal transition cannot overwrite status, finalize the reservation, or adjust stock again. | T3 |
| R14 | Application restart resets mock stock and reservation state together; the plan makes no durability claim. | T1 |
| R15 | Feature 1's same-technician 09:00–11:00 versus 10:00–12:00 booking conflict remains rejected under its existing 45-minute buffer; reservation does not alter the job's booked values. | T5 |
| R16 | Scope review confirms no database, low-stock alerts, or technician-calendar rebuild are added. | T5 |

The following open-policy scenarios are explicitly blocked and not assertable until the corresponding human decision is made; T5 must list each as blocked rather than infer a behavior:

| Scenario | Blocking human decision | Status | Related plan task(s) |
|---|---|---|---|
| O01 | Trusted user identity source and request-ID/idempotency scope. | Blocked / not assertable | T2 |
| O02 | Authoritative stock basis, availability meaning, and required part/quantity semantics. | Blocked / not assertable | T1, T2, T4 |
| O03 | Reservation critic criteria and timeout/unavailability contract. | Blocked / not assertable | T3 |
| O04 | Reservation release eligibility. | Blocked / not assertable | T2, T3, T4 |
| O05 | Whether multi-part requests are all-or-nothing or may partially succeed. | Blocked / not assertable | T2, T4 |
| O06 | Job-notes persistence, visibility, and permissions. | Blocked / not assertable | T4 |

Operational ownership and authorization are also **blocked / open / not assertable**: human direction must specify which roles/users may check availability, reserve parts, release reservations, and view/edit notes, together with the permissions for each action. These role and permission outcomes must not be assumed or asserted until resolved. The policy for reservations when a job changes or is cancelled also remains unresolved and must not be inferred; scenarios requiring that policy remain blocked pending human direction.

## Highest-risk task

**T3 — Reservation controls and critic integration** is the highest-risk task. It combines stock accounting with an asynchronous critic decision and possible concurrent release or late responses. A defect could confirm a rejected reservation, restore stock twice, or leave stock held after critic failure. The implementation must therefore hold the store lock only for guarded state/stock transitions, invoke the critic outside that lock, recheck `PENDING_CRITIC` before finalization, and restore stock at most once.

## Human business decisions blocking coding

Resolve these decisions before implementation; this plan does not choose answers for them:

- Trusted user identity source and request-ID/idempotency scope.
- Operational ownership and authorization: who may check availability, reserve, release, and view/edit notes, and what permissions govern each action.
- Authoritative stock basis and the precise meaning of availability.
- Reservation critic criteria and timeout/unavailability contract.
- Whether a multi-part request is atomic or may partially succeed.
- Reservation release eligibility.
- Policy for reservations when a job changes or is cancelled.
- Job-notes persistence, visibility, and permissions.

Until these are decided, implementation must not infer policy or rely on client-supplied identity as trusted. The runtime critic remains a required per-reservation finalization gate, notes cannot override system rules, and Feature 1's scheduled-job and 45-minute buffer decisions remain unchanged.

## Approval gate

This artifact is an implementation plan only. No code was changed and no tests were run. Human approval of this plan and its planned validation scenarios remains **Pending human approval**; no test results or final A3 package approval are claimed.
