# Agent Blueprint: Parts Reservation

| Agent | Assigned Work | Input Needed | Output Produced | Handoff To |
|---|---|---|---|---|
| Requirements Agent | Clarify scope and create a separate reservation spec with testable acceptance criteria. | Business intent, existing specs and decisions | Committed reservation spec and open decisions | Design Agent |
| Design Agent | Review the ADR, define the API and critic contract, and resolve design risks. | Reservation spec, existing architecture, human decisions | Reviewed design and contract | Human for build approval |
| Build Agent | Implement approved backend, mock-state operations, critic and Angular UI without changing scheduling rules. | Approved spec and design, build approval | Code and updated artifact list | Test Agent |
| Test Agent | Verify the spec, including concurrency, idempotency, double release, critic failure and non-negative stock. | Approved spec, design and implementation | Test evidence and defects | Build Agent for fixes; Human for delivery approval |

## Workflow Rules

1. Requirements Agent runs first; Design Agent runs second.
2. Human approval is required before Build Agent starts.
3. Build Agent runs after approval; Test Agent runs after Build Agent.
4. Human approval is required before delivery.
5. Reservation critic validation is a separate runtime gate on every reservation finalization; neither human approval substitutes for it.

## Failure Handling

- **Unclear requirements:** Stop, document the ambiguity, and ask a human before completing the spec.
- **Critic rejects or is unavailable:** Fail closed; do not confirm or deduct stock. Return a clear outcome and retain it for request-ID retries.
- **Tests reveal defects:** Report the failing acceptance criteria and return to Build Agent for correction, then rerun the affected tests.
- **Request help:** Stop when a required decision remains unresolved, a contract conflicts with existing rules, or the prescribed checks cannot run; do not invent requirements or report unverified success.

## Journal

This planning exercise shifts the role from writing code to directing agents through explicit inputs, outputs, and approval gates. In the hypothetical review, I accepted atomic publication of stock, reservation status, and request outcome because it protects retries after a lost response. I rejected separating the stock check from reservation creation because concurrent users could claim the same last unit. Human clarification is still needed on critic rules, user identity, permissions, note failure behavior, and feature numbering.

**Purpose and use:** Defines agent handoffs and escalation for future execution. The expected output is an approved implementation and evidence-led delivery decision, not automatic execution of this document.
