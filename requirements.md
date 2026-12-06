# [BA GENERATED] Feature 2 — Check Stock and Reserve Parts for a Scheduled Job

## [BA GENERATED] Feature overview

- [BA GENERATED] **Purpose:** Let an authorized user check whether the parts needed for an already scheduled job are available and initiate a reservation against that job's booked slot.
- [BA GENERATED] **Business problem:** The existing repository supports technician job scheduling, but provides no inventory or reservation capability. Users therefore cannot use the current application to establish whether a scheduled job's required parts are available or reserved.
- [BA GENERATED] **Scope:** Explore and specify the user flow for checking stock and requesting a reservation for a job that is already booked. Any reservation supported by the feature must remain attached to that booked slot. This feature must not redefine, modify, bypass, or weaken Feature 1's booking decision.
- [BA GENERATED] **Bounded out of scope:** Creating, booking, or rescheduling jobs; changing technician availability, overlap handling, or booking rules; purchasing or replenishing stock; supplier, warehouse, or procurement workflows; picking, delivery, installation, or consumption of parts; notifications, low-stock alerts, and inventory analytics. Any expansion beyond checking and reserving parts for an existing scheduled job requires separate scope approval.
- [BA GENERATED] **Scope boundary:** The repository does not establish a stock model, reservation lifecycle, or stock source of truth. This requirements document does not select one; the behavior and implementation choices that depend on them remain open for human review.

## [BA GENERATED] User stories

- [BA GENERATED] [ASSUMPTION] As a dispatcher or service coordinator, I want to check parts availability for a scheduled job so that I can understand whether the job's parts can be reserved before service.
- [BA GENERATED] [ASSUMPTION] As a dispatcher or service coordinator, I want to request reservation of required parts against the booked slot so that the reservation is associated with the job it supports.
- [BA GENERATED] [ASSUMPTION] As a technician or parts handler, I want to see the availability or reservation outcome for a scheduled job so that I can plan parts handling. The responsible user role and its permissions are not established in the repository.

## [BA GENERATED] Acceptance criteria

- [BA GENERATED] **AC-1 — Scheduled-job context:** Given an existing job with `SCHEDULED` status and a booked time slot, a stock-check or reservation request identifies that job and its slot. The result can be associated with the same job; it does not create or alter a booking.
- [BA GENERATED] **AC-2 — Stock-check success:** Given a valid scheduled job and part request, when stock can be checked using the business-approved stock basis, the system returns an observable availability result for each requested part. Part identifiers, quantities, units, and the stock basis must be defined before this criterion can be finalized.
- [BA GENERATED] [OPEN QUESTION] **AC-3 — Reservation success:** Given a valid scheduled job and a part request meeting the approved reservation eligibility rules, a successful operation reports an observable reservation outcome linked to that job's booked slot. The business must define what constitutes a successful reservation and which details identify it.
- [BA GENERATED] **AC-4 — No eligible booking:** Given a job identifier that does not resolve to an existing scheduled/booked job, the request must not report a successful reservation or create a reservation detached from a booked slot. The caller receives an observable failure result. The exact response format is not established.
- [BA GENERATED] [OPEN QUESTION] **AC-5 — Insufficient or unavailable stock:** When the approved stock basis does not meet the requested quantity, or the stock source cannot be checked, the system must not report a successful reservation unless an approved business rule explicitly permits it. The response, partial-reservation behavior, and distinction between unavailable stock and unavailable stock data require business decisions.
- [BA GENERATED] [OPEN QUESTION] **AC-6 — Duplicate request:** Repeating a reservation request for the same job and parts yields the behavior selected by the business-approved duplicate/idempotency policy; tests must verify the selected behavior and whether repeated requests create additional reservation records or reduce available stock more than once.
- [BA GENERATED] [OPEN QUESTION] **AC-7 — Job state changes:** If a job is cancelled or changed after a stock check or reservation, the system's resulting reservation state and user-visible outcome follow a business-approved policy. Tests must verify the approved behavior without altering Feature 1 booking rules.
- [BA GENERATED] [OPEN QUESTION] **AC-8 — Concurrent requests:** For overlapping requests competing for the same stock, tests must verify the business-approved concurrency and stock-integrity policy. The number of allowed reservations, conflict outcome, and whether all-or-nothing behavior is required have not been decided.
- [BA GENERATED] **AC-9 — Scheduling decision preserved:** Reservation behavior does not alter whether a job is booked, its technician, its start/end times, or Feature 1's booking-conflict outcome. The Feature 1 45-minute travel buffer remains a scheduling rule and is not used as an inventory, stock, or reservation quantity rule.

## [BA GENERATED] Edge cases to analyze

- [BA GENERATED] **Insufficient stock:** Analyze whether a request for more units than the approved availability basis supports is rejected, partially handled, queued, or treated another way. Determine the response and whether any stock or reservation state changes. No behavior is selected here.
- [BA GENERATED] **Multiple parts for one job:** Analyze requests containing multiple distinct parts, including what happens if only some requested parts meet the approved availability conditions. Determine whether handling is atomic or partial and how per-part results are shown. No all-or-nothing policy is selected here.
- [BA GENERATED] **Availability changes:** Analyze stock changing between a check and a reservation attempt, and while requests are being processed. Determine which point in time and source of truth govern the result, and what feedback is given when availability has changed.
- [BA GENERATED] **Duplicate reservation attempts:** Analyze retries, repeated user submissions, and repeated requests for the same job/parts. Determine whether duplicate attempts are idempotent, create additional reservations, or follow another policy.
- [BA GENERATED] **Cancelled or changed scheduled jobs:** Analyze cancellation, rescheduling, technician reassignment, and changes to the job's parts after a check or reservation. Determine how the existing reservation is reconciled, if at all, without changing Feature 1 scheduling decisions.
- [BA GENERATED] **Concurrent reservation requests:** Analyze simultaneous requests that could compete for the same stock, including requests from different jobs and repeated requests for one job. Determine required stock-integrity guarantees, conflict handling, and user feedback.
- [BA GENERATED] **Invalid or missing request data:** Analyze unknown job/part identifiers, missing quantities, and invalid quantity formats. Validation requirements depend on the stock and part model that business review selects.
- [BA GENERATED] **Stock source unavailable or stale:** Analyze an unavailable or out-of-date stock source. Determine how the application distinguishes unavailable data from zero availability and prevents an unverified check from appearing as a confirmed reservation.

## [BA GENERATED] Dependencies

- [BA GENERATED] **Feature 1 booked-slot constraint:** Feature 2 depends on the instruction for this feature that parts reservations attach to an already booked slot. The feature must not redefine, modify, bypass, or weaken that booking decision. The Feature 1 decision log at `pipeline/decisions/feature-1-decisions.md` says subsequent parts-reservations are tied to booked jobs in its explanation of why scheduling capacity matters; Feature 1's spec at `pipeline/features/feature-1-technician-availability.md` establishes booking jobs into technician slots and explicitly excludes parts/inventory. The decision log does not contain a separately titled reservation-attachment decision, so the exact policy reference should be confirmed during human review rather than silently expanded.
- [BA GENERATED] **45-minute travel buffer:** `pipeline/decisions/feature-1-decisions.md` names the decision “standard travel buffer per job is 45 minutes.” Preserve this existing scheduling decision as-is. It governs technician calendar capacity only; it is not an inventory, stock availability, or parts-reservation rule.
- [BA GENERATED] **Existing scheduling workflow — repository-supported:** Feature 1 supports listing technicians and their jobs and booking a technician/job time slot. `backend/src/main/java/com/serviceforge/service/TechnicianAvailabilityService.java`, `Job.java`, and `JobStatus.java` implement the booking and `SCHEDULED` status; `JobController.java` exposes booking. The existing job includes technician, start/end time, and status, but no parts relationship.
- [BA GENERATED] **In-memory architecture — repository-supported:** `AGENTS.md` and `backend/src/main/java/com/serviceforge/data/MockDataStore.java` establish seeded in-memory mock data and no real database. Any design assuming durable persistence or external integrations is not supported by the current repository evidence.
- [BA GENERATED] [ASSUMPTION] **Inventory/stock dependency:** A part catalogue, unit of measure, stock quantities, stock location, availability calculation, and source of truth must be defined or provided before stock can be checked. The repository has no established inventory model or stock functionality; `README.md` describes parts inventory as a larger platform area, not as an implemented capability.
- [BA GENERATED] [ASSUMPTION] **Reservation capability dependency:** A reservation record/lifecycle, quantity semantics, relationship to a job/slot, and mechanism for preventing conflicting allocation must be defined before reservation behavior can be implemented. No reservation functionality or inventory subsystem is present in the repository.
- [BA GENERATED] [OPEN QUESTION] **System/integration dependency:** Will Feature 2 use in-memory mock stock consistent with the current training architecture, or must it integrate with an inventory system? No inventory service, external system, or durable data store is established. Select the dependency and its availability/failure behavior before implementation.
- [BA GENERATED] [OPEN QUESTION] **Operational ownership:** Identify which users or systems may check stock and reserve parts, and the access/authorization constraints that apply.

## [BA GENERATED] Metrics

- [BA GENERATED] **Proposed metric — stock-check completion:** Count stock-check requests that return a result divided by total valid stock-check requests, reported over an agreed period. No target is established.
- [BA GENERATED] **Proposed metric — reservation outcome rate:** Count successful reservation outcomes divided by valid reservation attempts, with failure reasons reported separately. Define “successful” after reservation policy is decided. No target is established.
- [BA GENERATED] **Proposed metric — stock mismatch rate:** Count reservations later found inconsistent with the approved stock source divided by total reservations, over an agreed period. The source and measurement method are open. No target is established.
- [BA GENERATED] **Proposed metric — duplicate/concurrency integrity:** Count duplicate or concurrent attempts that produce outcomes inconsistent with the approved idempotency and stock-integrity policies. Define those policies before interpreting the metric. No target is established.
- [BA GENERATED] **Established business targets:** None are evidenced in the repository. The metrics above are proposals only, not committed targets or acceptance thresholds.

## [BA GENERATED] Assumptions and unresolved questions

- [BA GENERATED] [ASSUMPTION] The user asking to check stock or reserve parts is an operational actor such as a dispatcher/service coordinator; roles and permissions need confirmation.
- [BA GENERATED] [ASSUMPTION] A scheduled job has one or more requested parts and quantities. The repository's `Job` model currently has no parts or quantity fields.
- [BA GENERATED] [ASSUMPTION] The phrase “reserve parts” means recording an allocation/hold against the job's booked slot; whether this changes available stock, has an expiry, or can be partially fulfilled is unknown.
- [BA GENERATED] [ASSUMPTION] The existing in-memory mock-data architecture is the intended implementation environment unless an approved decision establishes otherwise; this does not imply any particular stock or reservation data model.
- [BA GENERATED] [OPEN QUESTION] What is the authoritative stock source, what does “available” mean, and are stock quantities tracked by location, warehouse, vehicle, or another dimension?
- [BA GENERATED] [OPEN QUESTION] Which part identifiers, units, and quantity validations are required? Can one job request multiple parts or substitutions?
- [BA GENERATED] [OPEN QUESTION] What does “reserve” mean operationally, when does it begin/end, and what transitions or release actions exist?
- [BA GENERATED] [OPEN QUESTION] Is a reservation allowed only when all requested parts are available, or can it be partial or otherwise deferred? What happens when stock is insufficient?
- [BA GENERATED] [OPEN QUESTION] How should duplicate attempts be identified and handled? What response should the user see?
- [BA GENERATED] [OPEN QUESTION] What should happen to reservations when a booked job is cancelled, rescheduled, reassigned, or has its parts changed?
- [BA GENERATED] [OPEN QUESTION] What consistency guarantees and user-visible outcomes are required for concurrent requests or availability changing between check and reservation?
- [BA GENERATED] [OPEN QUESTION] Does Feature 2 use only in-memory mock stock, or depend on an external/durable inventory system? If external, which system and what are its availability and failure expectations?
- [BA GENERATED] [OPEN QUESTION] What response format, interaction surface, and error language are expected for successful checks, successful reservations, and failures?
- [BA GENERATED] [OPEN QUESTION] What measurable business targets, if any, should be set for the proposed metrics?
- [BA GENERATED] [OPEN QUESTION] Confirm the precise Feature 1 source of the booked-slot attachment constraint: the request states it as a committed dependency and the Feature 1 decision log refers to later reservations tied to booked jobs, but the log has no separately titled reservation-attachment decision.

## [BA GENERATED] Human review

- [BA GENERATED] This document is BA-generated and awaiting human review. Business decisions and assumptions remain unresolved as labeled above; no human review or approval is claimed.

## A3 Homework Supplement — Feature 2 Parts Reservation

### User-provided requirements

- [USER-PROVIDED REQUIREMENT] Check availability, and reserve or release parts only for existing scheduled jobs. Provide a reservation outcome confirmation.
- [USER-PROVIDED REQUIREMENT] Add job notes, but notes must not override system rules, including Feature 1 booking and travel-buffer decisions.
- [USER-PROVIDED REQUIREMENT] A runtime critic must check every reservation before finalization. If the critic rejects or is unavailable, do not finalize; safely release any pending hold.
- [USER-PROVIDED REQUIREMENT] Pending holds count against stock. Repeating the same request ID is idempotent and handled consistently within its defined scope. Repeated release restores stock only once.
- [USER-PROVIDED REQUIREMENT] With one available P-100 unit and two concurrent valid requests for different scheduled jobs, exactly one request succeeds and stock never becomes negative.
- [USER-PROVIDED REQUIREMENT] Stock state resets on application restart. Do not add a database, low-stock alerts, or rebuild the calendar.
- [USER-PROVIDED REQUIREMENT] Preserve Feature 1's booked-slot constraint and the “standard travel buffer per job is 45 minutes” decision. Feature 2 must not change either.

### Repository facts

- [REPOSITORY FACT] Feature 1 establishes the technician/job scheduling workflow, booked slots, and the 45-minute travel buffer (`pipeline/features/feature-1-technician-availability.md`; `pipeline/decisions/feature-1-decisions.md`). Reservations must remain attached to existing booked jobs and must not alter scheduling.
- [REPOSITORY FACT] The repository uses seeded in-memory mock data and has no established inventory model or reservation functionality (`AGENTS.md`; `backend/src/main/java/com/serviceforge/data/MockDataStore.java`). Restart-reset stock is consistent with this architecture; no durable persistence is established.

### Supplementary acceptance criteria

- [USER-PROVIDED REQUIREMENT] Availability checks and reservation/release requests are limited to existing scheduled jobs; a reservation outcome is confirmed to the requester.
- [USER-PROVIDED REQUIREMENT] Every reservation is checked by the runtime critic before finalization. Rejection or unavailability prevents finalization, and any pending hold is safely released. Job notes cannot bypass this check or other system rules.
- [USER-PROVIDED REQUIREMENT] Pending holds reduce stock available to other requests. Releasing the same reservation more than once restores its stock at most once.
- [USER-PROVIDED REQUIREMENT] For one available P-100 unit and two concurrent valid scheduled-job requests, exactly one reservation succeeds and stock is never negative.
- [USER-PROVIDED REQUIREMENT] Repeating a request ID within its defined scope does not create duplicate effects. Stock state resets on application restart.
- [USER-PROVIDED REQUIREMENT] No database, low-stock alert, or calendar rebuild is introduced; Feature 1's booked-slot and 45-minute travel-buffer decisions remain unchanged.

### Open questions for human review

- [OPEN QUESTION] What identity and authorization apply, and what is the consistent scope of a request ID?
- [OPEN QUESTION] What is the authoritative stock basis and availability calculation?
- [OPEN QUESTION] What critic policy determines acceptance, and how is timeout or unavailability detected?
- [OPEN QUESTION] For jobs requesting multiple parts, must reservation be atomic or may it be partial?
- [OPEN QUESTION] When is release eligible, and what happens to holds when a job changes state or is cancelled?
- [OPEN QUESTION] Where are job notes stored, who may add or view them, and what permissions apply?
- [OPEN QUESTION] Which operational roles may check stock, reserve parts, release reservations, and manage notes?

### Review status

- [BA GENERATED] This additive supplement records user-provided requirements separately from repository facts and remains awaiting human review. No human annotation or approval is claimed.
