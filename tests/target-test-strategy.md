# Target Test Strategy

## Functional tests

- Technician discovery, job listing, booking, 404, and 409 behavior.
- Tenant authentication and support API behavior.
- Refund critic PASS/FAIL/RETRY behavior.
- Copilot usage parsing and Java actual-token budget enforcement.
- Review gate and PR handoff behavior.

## NFR tests

- Numeric latency, availability, RTO, RPO, and scale targets remain NEEDS-EVIDENCE.
- Test only evidence-backed budgets; do not invent thresholds.
- Add load, resilience, and recovery tests after targets are approved.

## Compliance tests

- Tenant isolation.
- Secret and PII redaction.
- Local-ledger-only refund wording.
- Actual usage honesty.
- Human gate cannot be approved by an agent.

## Equivalence harness

| Target Scenario | Legacy Baseline | Legacy Probe | Expected Parity |
|---|---|---|---|
| Technician booking | `regression-baseline.md` | existing `TechnicianAvailabilityControllerTest` | same success/error behavior |
| Support usage | `regression-baseline.md` | existing `SupportServiceTest` | same API and usage semantics |
| Actual Copilot usage | `feature-4-copilot-actual-usage.md` | existing `SupportServiceActualUsageTest` | actual usage drives budget; estimates remain fallback |
| Review gate | `regression-baseline.md` | `scripts/review-stage.test.cjs` | same fail-closed behavior |

The harness references E1 baselines only; it never rewrites them.
