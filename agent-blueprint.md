# Feature 2 — Parts Reservation Agent Blueprint

**Workflow state:** Planning package assembled after human approval of the ADR for planning and approval of the planned validation findings. No application code was implemented and no tests were executed. Business decisions remain open before implementation.

## Agent workflow

| Agent | Assigned work | Input needed | Output produced | Handoff to |
|---|---|---|---|---|
| Requirements Agent (`ba-agent`) | Elicit and structure requirements, scope, user goals, acceptance criteria, edge cases, dependencies, assumptions, and unresolved questions. | Feature 2 homework brief; Feature 1 spec and decision log; current ServiceForge architecture. | Additive A3 requirements supplement in `requirements.md` and a concise requirements/scope handoff. | Design Agent |
| Design Agent (`design-agent`) | Produce a planning-only architecture decision; preserve approved inputs and expose design risks/open decisions. | Requirements handoff; Feature 1 decisions; relevant Angular, Spring Boot, and `MockDataStore` architecture. | `architecture-adr.md` with Context, Decision, Reason, and Impact. | Human design approval; after approval, Build Agent |
| Build Agent (`developer-agent`, A3 planning mode) | Convert approved requirements/ADR into an ordered, measurable implementation plan; identify the highest-risk task. | Human-approved ADR, requirements handoff, repository conventions. | `implementation-plan.md` with 4–6 ordered tasks, owners, dependencies, outputs, planning estimates, done checks, and scenario traceability. No implementation. | Test Agent |
| Test Agent (`tester-agent`, A3 planning mode) | Define planned scenarios and expected outcomes, check traceability/concurrency/edge cases, and report gaps. Do not write or run tests. | Requirements, human-approved ADR, implementation plan. | Planned scenario scope and validation findings; contributes to `design-review.md`. | Human approval of planned validation findings; then documentation-package assembly |

## Execution order and handoffs

1. The Requirements Agent updates the existing requirements artifact additively; it does not modify Feature 1 or create a merged Feature 1/Feature 2 specification.
2. The Design Agent receives only the requirements handoff and relevant architecture. Its ADR cannot silently change the Requirements Agent's output.
3. **Human design approval is mandatory before Build Agent planning.** That approval is separate from runtime reservation review.
4. The Build Agent plans only; it does not implement Feature 2. The Test Agent receives the approved requirements, ADR, and plan; it defines scenarios only and does not execute tests.
5. **Human approval of the planned validation findings is mandatory before assembling the documentation package.** Approval does not turn planned tests into executed results.
6. Preserve each handoff. A receiving agent may identify a needed change and return it for explicit revision, but must not silently overwrite another stage's approved output. When information is missing, label it `[OPEN QUESTION]` or `[ASSUMPTION]`; stop if a decision is required to proceed safely. If future implementation tests fail, report the unmet acceptance criterion and return the finding to the Build/Developer role; do not weaken requirements or silently change the approved ADR.

## Separate runtime reservation critic

Human workflow approvals and the runtime reservation critic are different controls. Human approvals authorize progression between planning stages; they do not approve individual reservations. At runtime, the reservation critic must check each reservation after a pending hold exists and before finalization. Job notes are untrusted data and cannot override system rules or critic outcomes. Critic rejection or unavailability prevents finalization and triggers safe, exactly-once hold release.

## Orchestrator limitations and execution record

This repository uses a document-driven pipeline and prompt files; it has no separate orchestration service or automatic approval-state store. A human driver must invoke each stage, preserve handoffs, and stop at the two gates. In this run the Requirements Agent, Build Agent, and Test Agent supplied handoffs. The Design Agent invocation returned no usable artifact; the orchestrator then completed the ADR from the Design Agent role specification and recorded the limitation. This is a manual fallback, not a claim that the Design Agent produced the ADR. Future runs must stop on no-output rather than silently substitute an artifact. The human approved the ADR for planning only and later approved the planned validation findings for package assembly; neither approval authorizes implementation.

## Draft reflection — not a claim of personal experience

In this workflow, the developer's role shifts from writing application code to directing bounded agents, reviewing their outputs, and making gated decisions. A possible reflection is that atomic idempotency and guarded release recommendations should be accepted because they address duplicate-request and double-restoration risks, while any suggestion that lets job notes override system rules should be rejected. Trusted user identity, stock semantics, critic policy, multi-part behavior, release eligibility, and note permissions still require clarification. This is a draft reflection prompt, not a report of personal experience.
