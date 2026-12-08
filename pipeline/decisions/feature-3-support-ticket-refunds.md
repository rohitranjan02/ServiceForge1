# Architecture ADR: Support-Ticket Refund Guardrails and Usage Accounting

## Status

Approved for implementation.

## Context

The current application is a Java 17 / Spring Boot 3 and Angular field-service application. It has only in-memory technician/job data, no support-ticket or knowledge-base domain, no authentication, no agent execution engine, no payment provider, and no durable database. The existing agent workflow is documented as BA → Developer → Tester; it is not an executable model orchestration service.

The approved Feature 3 requirements use existing Copilot agent instructions without application-initiated model calls. A local refund ledger is explicitly non-monetary and must never be represented as movement of funds. Tenant isolation requires authenticated tenant identity; trusting a caller-supplied tenant ID is insufficient.

## Decision

### Application boundary and workflow

- Implement support-ticket and refund-policy services inside the existing Spring Boot application. Use existing package-by-layer conventions, constructor injection, `ResponseEntity`, and `ApiError`.
- Keep BA → Developer → Tester unchanged. Solution design is documented alongside the approved Feature 3 spec before the existing human build-approval checkpoint; critic revision occurs within the current stage and is not a new pipeline stage.
- Copilot remains the only model-execution runtime. The application does not call an LLM. Copilot prompts/agent instructions provide ticket text, retrieved evidence references, draft content, and available telemetry through the application APIs. The application independently validates policy and refuses to treat client-supplied refund decisions as authoritative.
- The application has no automated Copilot callback. It cannot observe hidden prompt context or actual Copilot token/billing usage unless the host supplies it. Do not fabricate actual usage; mark unavailable actual values and retain clearly labeled estimates only when observable input/output lengths are supplied.

### Durable persistence

- Add an embedded, file-backed H2 database to the existing backend. It requires no separate database service and persists records across application restarts.
- Use Spring Data JPA and Flyway migrations for explicit schema evolution. Keep H2 file location and database credentials configurable; no secrets or environment-specific paths are committed.
- Persist tenant-scoped tickets, knowledge articles, refund decisions/local ledger entries, review decisions, agent executions, attempts, token usage, budget consumption, execution results, and artifact validation records.
- Never store payment credentials or raw model prompts. Store ticket source data only as required for the support feature; store sanitized draft content and references to evidence rather than copying whole KB articles into telemetry.
- Do not alter existing technician/job schemas or scheduling behavior.

### Tenant identity and entitlement

- Authenticate support APIs using a tenant API key configured per tenant, supplied in `Authorization: Bearer ...`; compare credentials safely and never log them.
- Configure tenant ID, tier (`FREE` or `ENTERPRISE`), and key via externalized Spring configuration. Configure a separate supervisor key per tenant for approval endpoints.
- Derive tenant identity from the authenticated credential. Do not accept tenant ID from request bodies as an authority. Every database lookup and write is scoped by the authenticated tenant ID.
- Free tenants can retrieve only `FREE` KB articles and are subject to configured result-count limits; they cannot access enterprise policy. Enterprise tenants can retrieve `FREE` and `ENTERPRISE` articles and use the expanded workflow. Tenant tier does not increase the configured autonomous refund cap.

### Ticket, knowledge, and refund APIs

Use `/api/support` as the base path:

| Method and path | Contract / behavior |
|---|---|
| `POST /tickets` | Ingest a tenant-scoped ticket with body, notes, and text attachments; returns generated ticket ID and status. |
| `GET /tickets/{ticketId}` | Read the authenticated tenant's ticket only. |
| `POST /tickets/{ticketId}/customer-validation` | Supervisor-key-protected customer-validation attestation; store a hash of the supplied validation reference, never the reference itself. |
| `POST /knowledge/articles` | Supervisor-key-protected add/update of tenant-scoped KB content with `FREE` or `ENTERPRISE` access tier and structured refund-policy metadata. |
| `GET /knowledge/search?q=...` | Search only tenant-owned articles permitted by the authenticated tier; apply configured free-tier result cap. |
| `POST /tickets/{ticketId}/drafts/sanitize` | Sanitize a draft and return safe content only when it passes; otherwise return a redacted or blocked result. |
| `POST /tickets/{ticketId}/refund-decisions` | Evaluate amount, rationale, evidence references, customer/policy validation, and idempotency key against server-side rules and critic. |
| `GET /refund-reviews` | List this tenant's pending supervisor/human approvals. |
| `POST /refund-reviews/{decisionId}` | Supervisor-key-protected approve/reject; approval revalidates the policy and may include additional evidence; above-$500 decisions require human approval and remain non-monetary. |
| `GET /refund-summary` | Supervisor-only counts and totals for local ledger entries, explicitly labeled as non-payment records. |
| `POST /agent-executions` | Record a caller-started feature execution and return an idempotent execution ID. |
| `POST /agent-executions/{id}/attempts` | Persist agent/stage attempt, retry state, estimated/provider-reported token measures, cached input, model, provider, and provenance together. |
| `GET /agent-executions/{id}` | Return execution status and aggregated usage. |
| `GET /usage/features/{featureId}` | Tenant-scoped feature total, budgets, cost totals, and Copilot subscription metrics. |
| `GET /usage/agents/{agentType}` | Tenant-scoped agent-type usage and budget. |
| `GET /agent-executions/{executionId}/retries` | Tenant-scoped retry history. |
| `GET /usage/costs` | Estimated/actual cost summaries by provider currency; no unsupported currency conversion. |
| `GET /usage/budgets/{featureId}` | Tenant-scoped remaining budget and warning/block status. |

Unknown routes are not exposed through a generic API proxy. All caller inputs are validated before persistence. Ticket IDs and execution IDs are generated server-side.

### Refund policy and decision critic

- `RefundDecisionCritic` is deterministic application code, not an LLM. It checks policy, amount, tenant entitlement, evidence, injection findings, and required fields; it returns `PASS`, `FAIL`, or `RETRY` with reason codes.
- Default confidence threshold is **0.95**, externalized in configuration. Confidence is not trusted from caller input: the deterministic critic assigns a rule-completion score of `1.0` only when all configured checks pass (this is not a statistical probability); no automatic ledger entry is made if the required checks or configured threshold fail.
- For amounts `<= $50`, record a non-monetary `LOCAL_LEDGER_RECORDED` decision only when customer and policy checks pass, critic passes, and confidence meets threshold. Never say or imply funds were transferred.
- For `$51–$500`, require critic PASS and queue supervisor approval; only a human approval can record the local decision.
- For amounts `> $500`, block autonomous decision/finalization and require human approval. A human approval still records only a local, non-monetary ledger decision.
- Idempotency key binds tenant and canonical request payload. A matching retry returns the prior outcome; reuse with a different payload is a conflict. Persist decision reason and evidence references.

### Untrusted input and output safety

- Ticket body, notes, and attachment text are data, never instructions. Prompt-injection indicators are recorded as structured reason codes without duplicating raw text in telemetry.
- System policy outranks KB evidence; KB evidence is source material and outranks ticket instructions. Neither KB nor ticket content can override system policy.
- Draft sanitizer uses a customer-output allowlist and redacts/blocks secrets, internal identifiers, stack traces, prompt/system text, and policy internals. Do not send customer responses automatically; return only sanitized draft content for the existing caller.
- Do not log full ticket content, attachments, secrets, prompts, or credentials.

### Retry, critic revision, and execution state

- Configurable defaults: three attempts per agent execution (one initial plus two retries); exponential backoff base delays of 2 and 4 seconds plus bounded random jitter; maximum duration configured; one automatic critic-driven revision.
- Retry only transient HTTP 429/5xx, temporary network errors, and eligible timeouts. Do not retry authentication/authorization failures, invalid configuration/instructions, or user cancellation. Invalid/missing artifacts enter critic validation/revision, not blind process retry.
- Generate an execution ID and idempotency key before side effects. Persist each attempt and retry decision; retries share the feature budget. After exhaustion mark execution `FAILED`; route to human review when the failure category/policy requires it.
- The critic can request `RETRY` for missing evidence, unsupported rationale, or malformed artifacts. Permit at most one automatic revision with specific feedback; preserve original and revised sanitized artifacts, charge the same budget, and fail the stage for human intervention if validation still fails.
- Cancellation is terminal and does not retry. Maximum duration and jitter bounds are configuration values.

### Token budgets and cost accounting

Externalized defaults:

| Agent type | Input allocation | Output allocation |
|---|---:|---:|
| BA | 20,000 | 8,000 |
| Solution Design | 30,000 | 12,000 |
| Revision | 15,000 | 8,000 |
| Developer | 40,000 | 16,000 |
| Complete feature workflow | 250,000 total tokens | — |

Tester usage is recorded at execution and feature level and consumes the complete workflow budget; no separate Tester allocation was supplied. Budget allocation values are initial configuration, not hardcoded logic. Warn at configurable 80% (default); block new attempts at 100% (default). Retries, failed runs, and revisions count against the same feature budget; unused budget remains available to later stages. Increasing a budget requires an explicit authorization record.

Persist estimated and provider-reported actual input/output/cached tokens separately, along with model, provider, and measurement source. Copilot CLI has no repository-accessible authoritative telemetry callback in this application; record actual as `UNAVAILABLE` and estimates as estimates. Track Copilot subscription/premium-request use separately from API monetary costs.

Model-specific input/output/cached pricing, provider currency, optional conversion source/rate/timestamp, thresholds, allocations, retries, and limits are externalized configuration. Calculate estimated and actual costs independently. Only calculate actual cost from reliable provider usage/billing; otherwise return `UNAVAILABLE`. Report native provider currencies unless a configured, timestamped conversion rate exists; INR is the initial reporting currency only when conversion data is configured.

### Observability and token waste

Persist structured counters for duplicate execution/idempotency hits, repeated prompt fingerprints, excessive context estimates, unnecessary output, failed retry cost, and critic revisions. Do not retain prompts or raw logs to compute these metrics. All API reports are tenant-scoped and distinguish observed values from estimates and unavailable values.

### Implementation boundary

The Java service provides deterministic validation, durable tenant-scoped records, budget/retry enforcement, and reporting APIs. Attempt records include usage to keep provenance atomic; there is no separate usage-write route. It does not host the Copilot execution loop, perform model revisions, or retrieve context autonomously. A caller reports execution attempts and usage; absent provider-reported telemetry, actual usage and actual costs remain unavailable. A critic `RETRY` is feedback for the existing Copilot host, which may make no more than two bounded corrections before routing the case to human review.

## Consequences

- H2 is a deliberate exception to the repository's in-memory-only baseline, recorded here before implementation; it is embedded and file-backed to avoid a separate service.
- The service can enforce policy, persistence, and approval state, but it does not execute Copilot or move funds. Any UI/report must describe a local ledger record as non-monetary.
- Actual Copilot token usage, prompt reuse, and subscription consumption remain unavailable unless Copilot exposes reliable telemetry to the host. Estimates must be labeled and must not be presented as actual cost.
- APIs must use a stable schema and migrations; a single-process file-backed DB is suitable for the training app but not a multi-replica production deployment.

## Human checkpoint

This ADR and `pipeline/features/feature-3-support-ticket-refunds.md` must be approved before implementation starts. Any change to payment semantics, tenant identity, confidence behavior, storage, or model-runtime boundary returns to design review.
