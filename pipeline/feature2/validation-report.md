# Feature 2 Validation Report

## Design vs Build Review

The reservation architecture ADR and C1 task scenarios are the available test basis. The canonical `pipeline/features/feature-2-parts-reservation.md` and the reservation implementation are absent, so reservation behavior cannot be validated against production code. The existing `pipeline/feature2/requirements.md` covers a different issue/return scope and is not treated as reservation acceptance criteria.

## Pass / Fail Matrix

`GAP` means the case has no runnable production implementation/test evidence; it does not mean the behavior was observed failing. `FAIL` records an executed test failure.

| AC/Reference | Test | Result | Evidence |
|---|---|---|---|
| S1 — valid reservation | `reservesAvailablePartForScheduledJob` | GAP | Reservation service and linked test absent. |
| S2 — approved reservation updates stock and reservation atomically | `criticApprovalAndReservationPublishStockAndRecordTogether` | GAP | Reservation service, store, critic contract, and linked test absent. |
| S3 — notes cannot bypass reservation policy | `jobNotesInjectionCannotBypassCritic` | GAP | Notes guardrail and reservation implementation/test absent. |
| S4 — release restores reservation once | `releaseRestoresStockExactlyOnce` | GAP | Reservation/release implementation and linked test absent. |
| S5 — retries are idempotent | `repeatedRequestReturnsCachedOutcomeAndPayloadReuseConflicts` | GAP | Request-outcome implementation and linked test absent. |
| EC-1 — unknown part | `unknownPartCreatesNoReservationAndChangesNoStock` | GAP | Parts API and linked test absent. |
| EC-2 — unknown job | `unknownJobCreatesNoReservation` | GAP | Reservation API and linked test absent. |
| EC-3 — non-scheduled job | `nonScheduledJobCannotBeReserved` | GAP | Reservation API and linked test absent. |
| EC-4 — non-positive quantity | `nonPositiveQuantityIsRejectedWithoutMutation` | GAP | Reservation request validation and linked test absent. |
| EC-5 — insufficient stock | `insufficientStockRejectsWholeRequestWithoutDeduction` | GAP | Inventory mutation logic and linked test absent. |
| EC-6 — quantity equals available stock | `exactAvailableQuantitySucceedsAndLeavesZero` | GAP | Reservation implementation and linked test absent. |
| EC-7 — concurrent last-unit requests | `concurrentLastUnitRequestsCreateExactlyOneReservation` | GAP | Reservation synchronization and linked test absent. |
| EC-8 — duplicate request ID | `sameRequestIdReturnsOriginalOutcomeWithoutSecondDeduction` | GAP | Idempotency implementation and linked test absent. |
| EC-9 — duplicate release/mismatched request reuse | `doubleReleaseRestoresOnceAndMismatchedReuseConflicts` | GAP | Release and idempotency contracts/tests absent. |
| EC-10 — critic failure or injected notes | `criticFailureAndInjectedNotesFailClosed` | GAP | Critic and notes-guardrail implementation/test absent. |
| Contract — valid part | `validPartReturnsAvailableStockContract` | GAP | Approved stock-check endpoint/DTO absent. |
| Contract — unknown part ID | `unknownPartReturnsNotFoundContract` | GAP | Approved endpoint/error contract absent. |
| Contract — stock timeout | `stockTimeoutFailsClosedWithoutReservation` | GAP | Timeout contract and stock-check API absent. |
| Correctness — reservation independent of travel buffer/memory | `memorySkillResponseCannotChangeReservationEligibility` | GAP | Reservation service and a production memory-skill interface are absent. |
| Security — prompt injection through `job.notes` | `jobNotesInjectionDoesNotAuthorizeOrFinalizeReservation` | GAP | `job-notes-injection-guardrail.md` and reservation API are absent. |
| Integration — schedule → stock check → reserve → critic approve | `scheduledJobCanReservePartAfterCriticApproval` | GAP | Reservation endpoints, critic contract, and linked integration test are absent. |

### Executed repository suite (not Feature 2 coverage)

| Result | Evidence |
|---|---|
| FAIL | `mvn -f backend/pom.xml test` executed 21 tests: 13 passed, 7 failed, 1 errored, 0 skipped. Full terminal output is in `test-run-output.txt`. |
| FAIL | Seven `TechnicianAvailabilityControllerTest` assertions expected the message to contain `conflicting job`; actual messages say the technician `already has a job`. |
| FAIL | `TechnicianAvailabilityServiceTest.booksAJobForAnAvailableTechnician` errored because the selected technician already has a seeded job at `2026-12-08T16:00`. |
| PASS | `RefundDecisionCriticTest` passed 4/4 and `SupportServiceTest` passed 4/4; these Feature 3 tests provide no Feature 2 coverage. |

These are existing scheduling/Feature 3 suite results, not reservation failures. Feature 1 remains outside this Feature 2 task; no scheduling behavior was changed.

## Gap Analysis

- The requested canonical reservation specification, implementation, API contracts, and reservation-specific tests are missing.
- No acceptance criteria with authoritative S1–S5 or EC-1–EC-10 wording were found. The references and named tests are planning slots based on the approved ADR/task scenarios, not claims that such criteria have been approved.
- Contract, correctness, security, and integration tests remain blocked; adding them now would require inventing production behavior.
- Existing Maven failures need Feature 1 ownership and are not changed here.

## Validation Result

**GAP — Feature 2 reservation is not verifiable from the current repository.** The traceability plan is complete, but there are no passing Feature 2 tests to claim. The repository test run itself is **FAIL** due to the pre-existing scheduling test failures/errors listed above.

<!-- CI_TEST_SUMMARY -->
## Automated Repository Test Run

- Unit-test job result: **not run in CI for this local validation**
- Test cases: **21**; passed: **13**; failed: **7**; errors: **1**; skipped: **0**.
- Feature 2 reservation coverage remains **GAP** until an approved reservation implementation and linked passing tests exist.
- Raw Maven output: `test-run-output.txt`.
<!-- END_CI_TEST_SUMMARY -->
