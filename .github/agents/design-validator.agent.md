---
name: design-validator
description: Scores the target architecture and returns a fail-closed validation result with a PENDING human gate.
tools: [read, search, write]
---

# Design Validator

## Mandatory checks

Score the design using these weights:

| Criterion | Weight |
|---|---:|
| Requirement Coverage | 30% |
| Constraint Realism | 25% |
| Internal Consistency | 20% |
| Traceability | 15% |
| Actionability | 10% |

## Hard failures

A design fails immediately when any of these are true:
- A required E1 input is missing or unapproved.
- A required architecture section is missing.
- A target container lacks build/test/lint command evidence.
- A security baseline item is unaddressed.
- A traceability row lacks legacy component, target component, and evidence.
- A numeric NFR is invented without evidence.

## Pass conditions

- Score >= 85.
- No hard failures.
- Maximum 5 iterations, then escalate to human approval.

## Gate contract

Create `docs/gate-1-record.md` with `status: PENDING`.
Only a human may change `status` to `APPROVED`.
Agents must never write `status: APPROVED`.

The validator may write the PENDING gate record, but it may not approve, merge, or proceed to planning without human approval.
