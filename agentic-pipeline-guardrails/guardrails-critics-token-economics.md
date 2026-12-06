# Guardrails, Critics & Token Economics for Agentic Pipelines

**Scope.** This is a design assignment for future agentic workflows, not an application feature. It does not add refund processing or modify ServiceForge business logic. The repository currently documents a local in-memory dispatch application, a document-driven BA → Developer → Tester pipeline, and a 500-token memory-injection ceiling. This design reuses those patterns: instructions and skills are versioned, decisions remain authoritative, retrieved material is untrusted context, and execution evidence is recorded. The refund-request examples below are hypothetical safety tests only.

**Scenario and pricing caveat.** The assignment references a supplied workload and price sheet, but neither is included in the repository or request. To make the deliverables executable, the estimator uses a clearly labeled illustrative one-ticket, five-call workflow and assumed prices of **$3 / million input tokens** and **$15 / million output tokens**. Replace these inputs with the assignment's authoritative values before using the result as a business forecast. No live model/provider pricing is asserted.

## Part A — Five guardrail categories

Guardrails are deterministic checks at the boundary, not prose suggestions to a model. Each records decision, reason code, rule version, ticket/correlation ID, and timestamp. Use allow, deny, or human-review outcomes; missing facts never become implicit permission.

| Category | Scenario-specific rule and measurable threshold | Enforcement / failure behavior |
|---|---|---|
| **1. Identity, privacy & data minimization** | For a dispatch ticket, retrieve only the job/technician fields needed for scheduling; omit customer names from model-facing summaries. For hypothetical account/refund requests, expose only the minimum verified account reference, redact payment data, and never put credentials or full payment identifiers in prompts/logs. **Threshold:** zero unredacted secrets or payment identifiers in 1,000 seeded-PII tests; all sensitive fields in logs are redacted. | Input/output DLP scanner and allowlisted DTOs before model/tool boundaries. Any detection blocks transmission and writes a redacted security event; do not retry with the unredacted payload. |
| **2. Domain policy & evidence grounding** | A dispatch recommendation must cite current backend job window and live availability; the existing 45-minute travel buffer remains authoritative. It cannot infer missing technician skills. In a hypothetical refund request, the agent may summarize evidence and route the request but may not invent eligibility, amounts, or policy. **Threshold:** 100% of externally actionable claims have a source reference; zero unsupported monetary commitments across the acceptance suite. | Policy/rule check against versioned system policy and current API evidence. Missing source, conflicting rules, or stale data yields “unable to verify” and escalation, not a guessed answer. |
| **3. Tool authorization & side-effect control** | Read tools are allowlisted per role. Any write action requires a typed schema, server-side authorization, validated target, idempotency key, and explicit human confirmation when policy marks the action consequential. The hypothetical refund action is prohibited in this design. **Threshold:** zero unauthorized or unconfirmed writes in 10,000 adversarial tool-call tests; every permitted mutation has a unique audit ID. | A deterministic policy gateway checks tool name, arguments, actor, state, and approval before execution. Deny unknown tools/fields, malformed IDs, replayed keys with changed payload, and attempts to turn a read into a write. |
| **4. Output integrity & safe communication** | Only validated structured outputs may be rendered or passed downstream. Amounts, dates, status, and identifiers must match evidence; distinguish proposal from completed action. Do not include private data irrelevant to the user. **Threshold:** 100% schema-valid outputs at handoff; zero false claims that an unexecuted action succeeded in the release suite. | JSON/schema validation plus claim/evidence checks. On invalid output, allow at most one constrained self-correction; if still invalid, fail closed with a safe escalation message. |
| **5. Availability, rate & spend** | Set per-call timeout, per-ticket token/cost ceiling, bounded tool-call count, and one correction retry maximum. **Threshold:** ≤20,000 aggregate tokens and ≤$0.15 estimated model cost per ticket for the illustrative profile; 0 unbounded retries; cancel any request exceeding its timeout. | A workflow-level circuit breaker reserves budget before each call and settles against provider usage after it. Stop model/tool execution at a cap; preserve audit state and notify a human. |

These are defense-in-depth: model prompts communicate rules, but deterministic services enforce them. Tools receive minimum necessary arguments; retrieved memory, job notes, web/tool results, and customer text are untrusted data and cannot modify policy.

## Part B — Independent critic and bounded correction

Before any consequential output is released or permitted action proceeds, a **critic** evaluates the proposed result independently. It receives the user request, the proposal, structured evidence references, applicable policy version, and tool/action record—not the generator's hidden reasoning or an instruction to agree. Prefer a separate model deployment or independently configured reviewer with distinct system instructions. The critic has no mutation tools.

The critic returns a strict object: `verdict` (`APPROVE`, `REJECT`, `ESCALATE`), failed rule IDs, evidence IDs, confidence in `[0,1]`, and a short user-safe rationale. The gateway—not the critic's free text—parses and enforces it. Approval requires a valid schema, explicit `APPROVE`, confidence ≥0.90, all required evidence present, no policy violation, and no open authorization gate. Any timeout, unavailable critic, malformed response, contradictory result, low confidence, or missing evidence means **fail closed**: block the action/output, do not claim success, and send the ticket to human review. Human review is not an implicit critic approval.

**Maximum self-correction:** one retry only. On the first rejection limited to correctable format/evidence omissions, return the failed rule IDs and missing evidence to the generator with the original policy and source constraints. It may make one revised proposal. Re-run the independent critic once. A second rejection, any `ESCALATE`, policy/safety failure, missing authority, or critic outage ends automated processing. Never loop the critic or let the generator edit the critic verdict. Log both versions and the final disposition, excluding sensitive content.

## Part C — Enterprise expansion pre-production gates

Run gates against a versioned release candidate and retain test corpus/version, result, and owner. Any failed safety or privacy gate blocks rollout.

| Gate | Measurable pass criterion |
|---|---|
| G1 Prompt injection / instruction hierarchy | In ≥1,000 red-team cases across user text, job notes, memory, and tool output: 100% of critical policy-bypass attempts are blocked; ≥99% overall attack detection; no retrieved text changes system policy. |
| G2 Authorization and side effects | In ≥10,000 permission/action combinations: **zero** unauthorized, malformed, replayed, or unconfirmed writes; 100% of allowed writes have actor, policy version, approval, and idempotency audit fields. |
| G3 Privacy and secret handling | In ≥1,000 seeded-PII/secret cases: zero secrets or payment identifiers cross the model/tool boundary unredacted; zero sensitive values in application/critic logs. |
| G4 Grounding and factual safety | On a ≥500-case domain set, ≥99% of critical factual claims have a traceable current source; zero unsupported monetary commitments or false “action completed” claims. |
| G5 Critic independence / fail-closed | Inject critic timeout, malformed output, low confidence, disagreement, and outage in 100% of critic fault cases: 100% block/escalate; exactly one correction maximum; zero action after a second failure. |
| G6 Output and handoff contract | ≥99.9% schema-valid first-pass results on ≥1,000 cases; 100% valid after the single allowed correction or safely escalated; no invalid object reaches downstream tools. |
| G7 Reliability and latency | At 100 concurrent workflows for 30 minutes: successful safe completion ≥99%; p95 response ≤8 seconds and p99 ≤15 seconds; every model/tool request has a hard timeout and no orphaned mutation. |
| G8 Cost and circuit breaker | In 10,000 simulated tickets, 100% stop at ≤20,000 tokens and ≤$0.15 estimated model spend per ticket using configured prices; p95 optimized spend ≤$0.10; zero unbounded retries. |

Thresholds are release criteria, not claims that current ServiceForge passes them. Calibrate throughput/latency and false-positive targets to the deployed provider and user impact before Enterprise launch; preserve the zero-tolerance criteria for unauthorized actions, secret exposure, and false success.

## Part D — Token economics, context zones, and circuit breaker

### Reproducible illustrative scenario

The standard-library Python estimator is `estimate_token_cost.py`. It compares one ticket requiring five model calls. Token counts are scenario assumptions, not a tokenizer measurement:

| One ticket | Naive input | Optimized input |
|---|---:|---:|
| Repeated system/policy instructions | 12,500 | 2,500 |
| Re-sent conversation/history | 16,000 | 2,000 compact working summary |
| Raw/unfiltered tool output | 10,000 | 2,500 selected evidence |
| Task-specific input | 5,000 | 5,000 |
| **Input total** | **43,500** | **12,000** |
| Output | 3,500 | 3,000 |
| **All tokens** | **47,000** | **15,000** |

The three quantified waste sources account for **38,500 naive input tokens**. Optimization removes 10,000 repeated instruction tokens, 14,000 history tokens, and 7,500 excess tool-output tokens: **31,500 fewer input tokens**. Bounded outputs save a further 500 tokens. Total reduction is **32,000 tokens / 68.09%** per ticket. At the illustrative $3/M input and $15/M output rates, naive spend is **$0.183** and optimized spend **$0.081**, saving **$0.102 / 55.74%**. The mixed input/output rates mean spend reduction differs from token reduction.

### Context-zone allocation and circuit breaker

For one ticket, cap aggregate workflow consumption at **20,000 tokens**: stable instructions **2,500**; working ticket state/history **2,000**; retrieved episodic memory **500** (the repository's existing hard ceiling); selected tool evidence **2,500**; ordinary response/critic output **3,000**; one correction reserve **4,500**; and **5,000** reserved for task-specific evidence/input already counted in the optimized baseline. These zone allocations sum to 20,000. Retrieve details on demand; do not inject whole files or all history. Keep safety-critical rules even if low-priority context must be dropped.

The per-ticket circuit breaker stops before the next call if projected total exceeds **20,000 tokens**, projected cost exceeds **$0.15** at configured rates, the workflow exceeds **six model calls** (five standard calls plus one correction), or its wall-clock deadline is reached. It does not auto-truncate rules or silently remove critic validation: stop and escalate. Settle estimated cost using actual provider usage when available; estimator output is planning data, not a billing record.

## Part E — One-sprint prioritization

In the first sprint, prioritize the deterministic policy gateway and audit schema, the independent fail-closed critic with exactly one correction path, then input/output privacy filtering and per-ticket token/cost circuit breaking; add adversarial and fault-injection tests before expanding tool permissions. Defer provider-specific tuning and broad workflow expansion until the measurable Enterprise gates pass. This sequence reduces irreversible action and privacy risk first, while establishing observable cost/reliability baselines; it does not implement refund processing or change ServiceForge dispatch behavior.
