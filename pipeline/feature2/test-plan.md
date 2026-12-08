# Feature 2 Test Plan

## Scope

Verify the job-linked reservation design described by `pipeline/parts-reservation-planning/architecture-adr.md` and the C1 QA scenarios supplied in the task. This is a test plan, not an implementation or a replacement feature specification.

The canonical path `pipeline/features/feature-2-parts-reservation.md` is absent. The existing `pipeline/feature2/requirements.md` is a different Feature 2 (technician issue/return) and explicitly excludes job association; it is not used as the acceptance source for this plan. The reservation ADR is a planning document that leaves API paths, critic policy, user identity, and permissions unresolved. The human-approved task direction is to use the ADR/planning documents and the reservation scenarios in the C1 prompt. The S1-S5 and EC-1-EC-10 labels below are traceability slots requested by C1, not newly approved acceptance criteria.

No reservation implementation or reservation API contract exists in the inspected worktree. The matrix names intended tests, but every reservation-specific test is **BLOCKED** until implementation and its contract exist. No speculative tests or fake production behavior are added.

## Feature Artefacts

### Confirmed Feature 2 Artifacts

**Found**

- `backend/src/main/java/com/serviceforge/data/MockDataStore.java` — current job/technician mock store; no parts or reservation state.
- `backend/src/main/java/com/serviceforge/controller/JobController.java` — existing `POST /api/jobs` scheduling endpoint.
- `backend/src/main/java/com/serviceforge/controller/TechnicianController.java` — existing technician endpoints.
- `backend/src/main/java/com/serviceforge/service/TechnicianAvailabilityService.java` — Feature 1 scheduling service.
- `backend/src/main/java/com/serviceforge/model/Job.java`
- `backend/src/main/java/com/serviceforge/model/JobStatus.java`
- `backend/src/main/java/com/serviceforge/model/Technician.java`
- `backend/src/main/java/com/serviceforge/dto/BookJobRequest.java`
- `backend/src/test/java/com/serviceforge/controller/TechnicianAvailabilityControllerTest.java`
- `backend/src/test/java/com/serviceforge/service/TechnicianAvailabilityServiceTest.java`
- `pipeline/feature2/requirements.md` — separate issue/return requirements; not the reservation scope.
- `pipeline/feature2/rules/no-overlap-booking.md` — Feature 1 scheduling rule.
- `pipeline/parts-reservation-planning/architecture-adr.md`
- `pipeline/parts-reservation-planning/implementation-plan.md`
- `pipeline/parts-reservation-planning/design-review.md`
- `pipeline/parts-reservation-planning/agent-blueprint.md`
- `pipeline/parts-reservation-planning/memory-architecture.md`
- `pipeline/parts-reservation-planning/memory-audit-report.md`
- Existing non-reservation tests found: `backend/src/test/java/com/serviceforge/service/RefundDecisionCriticTest.java` and `backend/src/test/java/com/serviceforge/service/SupportServiceTest.java` (Feature 3; not evidence for Feature 2).

**Not found**

- `pipeline/features/feature-2-parts-reservation.md`
- `PartsReservationService.java`
- `Part.java`
- `Reservation.java`
- A parts/reservations controller, DTO, repository, or datastore implementation.
- Feature 2 reservation tests or `job-notes-injection-guardrail.md`.

## Known Risk Dependencies

### OUT OF SCOPE — DOCUMENTED DEPENDENCY RISK

Feature 2 reservation tests must not modify or depend on the 45-minute scheduling buffer. The C1 prompt describes the Feature 1 overlap defect as an exact-start-time-only check. Inspection of the current `TechnicianAvailabilityService.bookJob()` shows a range check that also applies `TRAVEL_BUFFER_MINUTES`; the exact-start-only wording remains in stale comments in that class. The separate Feature 1 rule documents the interval-overlap and travel-buffer contract.

The repository test run has Feature 1 failures unrelated to a reservation implementation: controller assertions expect the error text to contain `conflicting job`, while the service returns `already has a job`. The service test `booksAJobForAnAvailableTechnician` also attempts a 16:00 booking and, in this run, errors because the selected technician has a seeded job at 16:00. Record and route those issues to Feature 1 ownership; do not change Feature 1 behavior in this Feature 2 QA task.

### Other blockers

- The reservation ADR does not settle HTTP paths, critic rejection rules, user identity, authorization, stock-timeout semantics, or whether notes persist when reservation fails.
- There is no production reservation code to exercise, and no existing memory-skill interface to mock.
- The task requests five stories and ten edge-case IDs, but the selected repository ADR and prompt do not define normative text for those identifiers. The matrix keeps the requested identifiers as planning references only.

## Traceability Matrix

**Status convention:** `BLOCKED` means a test case is planned and traceable to a selected design/task scenario, but cannot be implemented or counted as coverage until the production implementation and required contract are available. No row below claims a passing Feature 2 test.

| AC/Reference | Test Case | Category | Priority | Estimate | Dependencies/Mocks |
|---|---|---|---|---|---|
| S1 — create a valid reservation request | `reservesAvailablePartForScheduledJob` (`PartsReservationServiceTest`) | Correctness | High | M | Reservation service, seeded scheduled job/part, critic PASS |
| S2 — approved reservation deducts stock atomically | `criticApprovalAndReservationPublishStockAndRecordTogether` (`PartsReservationServiceTest`) | Correctness | High | L | Atomic store, critic PASS/FAIL stubs |
| S3 — job notes are informational and cannot bypass policy | `jobNotesInjectionCannotBypassCritic` (`PartsReservationSecurityTest`) | Security | High | M | Defined notes guardrail and critic stub |
| S4 — release restores the confirmed reservation once | `releaseRestoresStockExactlyOnce` (`ReservationEdgeCaseTest`) | Correctness | High | M | Reservation/release service and mock store |
| S5 — same request is idempotent and mismatched reuse conflicts | `repeatedRequestReturnsCachedOutcomeAndPayloadReuseConflicts` (`PartsReservationServiceTest`) | Correctness | High | M | Request-outcome index and authenticated test users |
| Prompt contract — valid part | `validPartReturnsAvailableStockContract` (`PartsReservationContractTest`) | Contract | High | S | Approved stock-check endpoint/DTO |
| Prompt contract — unknown part ID | `unknownPartReturnsNotFoundContract` (`PartsReservationContractTest`) | Contract | High | S | Approved endpoint and error schema |
| Prompt contract — stock timeout | `stockTimeoutFailsClosedWithoutReservation` (`PartsReservationContractTest`) | Contract | High | M | Defined timeout boundary; timeout stub |
| Prompt correctness — independent of travel buffer | `memorySkillResponseCannotChangeReservationEligibility` (`PartsReservationServiceTest`) | Correctness | High | M | Production reservation service and a real memory-skill interface to mock |
| Prompt security — injected instructions in `job.notes` | `jobNotesInjectionDoesNotAuthorizeOrFinalizeReservation` (`PartsReservationSecurityTest`) | Security | High | M | `job-notes-injection-guardrail.md`, reservation API, critic |
| Prompt integration — schedule → stock check → reserve → critic approve | `scheduledJobCanReservePartAfterCriticApproval` (`PartsReservationIntegrationTest`) | Integration | High | L | In-process Spring context, approved endpoints, persisted mock state, critic |
| EC-1 — unknown part | `unknownPartCreatesNoReservationAndChangesNoStock` (`ReservationEdgeCaseTest`) | Correctness | High | S | Parts reservation implementation |
| EC-2 — unknown job | `unknownJobCreatesNoReservation` (`ReservationEdgeCaseTest`) | Correctness | High | S | Job lookup and reservation service |
| EC-3 — non-scheduled job | `nonScheduledJobCannotBeReserved` (`ReservationEdgeCaseTest`) | Correctness | High | M | Job status read synchronized with reserve |
| EC-4 — zero or negative quantity | `nonPositiveQuantityIsRejectedWithoutMutation` (`PartsReservationContractTest`) | Contract | High | S | Request DTO validation and stock snapshot |
| EC-5 — insufficient stock | `insufficientStockRejectsWholeRequestWithoutDeduction` (`PartsReservationServiceTest`) | Correctness | High | M | Inventory state and error contract |
| EC-6 — quantity exactly equals stock | `exactAvailableQuantitySucceedsAndLeavesZero` (`ReservationEdgeCaseTest`) | Correctness | High | S | Inventory and reservation state |
| EC-7 — concurrent requests for the last unit | `concurrentLastUnitRequestsCreateExactlyOneReservation` (`ReservationEdgeCaseTest`) | Integration | High | L | Shared in-process lock; concurrent callers |
| EC-8 — duplicate request ID | `sameRequestIdReturnsOriginalOutcomeWithoutSecondDeduction` (`ReservationEdgeCaseTest`) | Correctness | High | M | Request outcome cache and canonical payload |
| EC-9 — duplicate release / mismatched request reuse | `doubleReleaseRestoresOnceAndMismatchedReuseConflicts` (`ReservationEdgeCaseTest`) | Correctness | High | M | Release state, request IDs, user identity |
| EC-10 — critic rejection/unavailability or notes injection | `criticFailureAndInjectedNotesFailClosed` (`PartsReservationSecurityTest`) | Security | High | M | Bounded critic stub, notes guardrail, atomic stock snapshot |

## Test Execution Constraints

- Test implementation is intentionally deferred: the production service, models, DTOs, endpoints, and critic contract named by the proposed tests are absent.
- Do not add test-only business implementations, invent route/status/error contracts, or claim coverage from existing Feature 1/3 tests.
- Once the reservation build and contract are approved, implement the named cases using repository-native JUnit 5, Spring MockMvc, and Mockito. Keep Feature 1 scheduling tests separate.
- The CI workflow runs the repository Maven suite and publishes its raw result and this gap report. It does not turn unimplemented scenarios into passing tests.
