---
mode: agent
description: "Run the gated A3 planning workflow for ServiceForge Feature 2 Parts Reservation"
---

# A3 Feature 2 Planning Workflow

Read `AGENTS.md`, `pipeline/orchestration.md`, the Feature 2 homework brief supplied by the user, `requirements.md` if present, Feature 1 specification/decision log, and relevant architecture before proceeding. This is a planning exercise only: do not modify Angular or Spring Boot business logic, do not implement Feature 2, do not execute application tests, and do not add database infrastructure.

Run the logical roles in the exact order defined in `pipeline/orchestration.md`, passing only relevant input and preserving each output. Use the existing BA as Requirements Agent, the Design Agent, the existing Developer as planning-only Build Agent, and the existing Tester as planning-only Test Agent. Do not invent approvals, business decisions, test results, or personal reflections.

1. Requirements Agent: provide a requirements/scope handoff including actors, user goals, functional requirements, measurable acceptance criteria, edge cases, Feature 1 dependency, assumptions, and open questions; persist it additively in the existing root `requirements.md`, preserving earlier content.
2. Design Agent: produce `architecture-adr.md` with exactly four main sections: Context, Decision, Reason, Impact. Obtain explicit human design approval before continuing.
3. Build Agent: only after design approval, produce the four-to-six-task `implementation-plan.md`; planning only.
4. Test Agent: produce planned scenarios and expected outcomes. Do not run tests. Document the scenarios and review findings in `design-review.md`.
5. Before claiming final package delivery, stop for explicit human review/approval of planned test findings. Assemble `agent-blueprint.md` and the four root-level deliverables only after this gate. Until approval is provided, mark deliverables pending and do not claim final acceptance.

In all stages preserve Feature 1's booked-slot and 45-minute travel-buffer decisions. The runtime reservation critic is separate from human workflow approvals: it must check each reservation before confirmation, notes cannot override it, and rejection/unavailability prevents finalization. Pending holds count against stock; concurrent reservations cannot claim the same final unit; duplicate requests are idempotent; releasing restores stock at most once. If any agent returns no usable output, mark the stage blocked and stop; never silently replace the missing agent output or claim the agent completed it.
