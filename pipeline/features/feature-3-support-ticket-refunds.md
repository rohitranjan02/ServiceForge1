# Feature 3 — Support-Ticket Refund Guardrails and Usage Accounting

| Field | Value |
|---|---|
| **Status** | Implementation in progress |
| **One-line intent** | Evaluate support-ticket refund requests against tenant, policy, evidence, and execution-budget rules while recording auditable local refund decisions and agent usage. |
| **Depends on** | None — this feature does not alter technician scheduling or parts inventory. |
| **In scope** | Add support-ticket and knowledge-article data/API support within the existing Spring Boot application; preserve the BA → Developer → Tester pipeline; provide an authenticated tenant boundary using per-tenant API keys from application configuration; implement deterministic refund guardrails and `RefundDecisionCritic` (PASS/FAIL/RETRY), local refund ledger for amounts up to $50 only after customer/policy validation and configured confidence threshold, supervisor review workflow for $51–$500, and human approval requirement above $500; sanitize customer-facing drafts; detect and audit prompt-injection attempts while treating ticket text, attachments, and notes as untrusted; enforce free/enterprise KB entitlements; implement configurable attempt limits, retry/backoff, idempotency, execution duration, retry history, stage validation and one automatic critic-driven revision; persist execution attempts/results, token usage, budget consumption, failure details, artifact validation, and local refund decisions; expose tenant-scoped APIs for ticket/KB operations, refund decisions/review, usage/cost summaries, retry history, and budget status; track estimated and provider-reported token usage separately, mark unavailable actual Copilot telemetry honestly, calculate costs only from configured model pricing, and report Copilot subscription usage separately; configure numeric budgets, thresholds, retry values, pricing, and tenant limits through application configuration or persistence. |
| **Out of scope** | Moving or claiming to move real customer funds; external payment-provider integration; automated model/API calls from the Java application; replacing the repository's existing agent workflow; adding a separate pipeline stage or standalone service; treating a local ledger entry as a completed payment refund; fabricating actual token usage, billing costs, currency conversion, or unavailable provider telemetry. |
| **Definition of Done** | 1. Tenant API credentials isolate tickets, KB articles, executions, and reports across tenants; invalid credentials are denied. 2. A ticket can be evaluated against tenant-entitled KB evidence and required fields; ticket/attachment/note instructions cannot override policy and detected injection is recorded. 3. The critic returns PASS, FAIL, or RETRY based on policy, threshold, tenant entitlement, evidence, injection, and required fields; invalid or unapproved artifacts cannot advance. 4. A validated refund of $50 or less is recorded only in the local ledger when configured confidence, customer, and policy checks pass; $51–$500 requires critic approval and supervisor review; above $500 is blocked from autonomous execution and requires human approval. Responses never claim funds moved. 5. Output sanitization removes secrets, internal IDs, stack traces, policy internals, prompts, and system instructions from customer-visible drafts. 6. Retry handling permits one initial attempt and at most two retries with configured exponential backoff/jitter for transient failures only; it respects idempotency and maximum duration, persists history, and ends FAILED after exhaustion. 7. Critic-driven revision occurs at most once by default, carries specific feedback, preserves original/revised artifacts, consumes the same workflow budget, and requires human intervention if validation still fails. 8. Token budgets are configurable per agent type and feature; estimated/actual input/output and cached usage are distinct, actual usage is UNAVAILABLE when the Copilot runtime does not provide it, 80% warns, 100% blocks new executions, and failed attempts/revisions count against the same budget. 9. Cost summaries separate estimates from actual provider-reported costs and Copilot subscription usage; no monetary actual is reported without reliable billing usage. 10. Persistent APIs expose execution, agent, feature, retry, cost, and budget records with provenance and tenant scoping. 11. Unit and integration tests verify retry boundaries/backoff, token accounting, cost calculation, budget enforcement, persistence, critic decisions, tenant isolation, sanitization, and recovery. |

## Artifacts this feature touches
- `pipeline/decisions/feature-3-support-ticket-refunds.md`
- `backend/pom.xml`
- `backend/src/main/resources/application.properties`
- `backend/src/main/resources/db/migration/V1__support_refund_records.sql`
- `backend/src/main/java/com/serviceforge/config/SupportProperties.java`
- `backend/src/main/java/com/serviceforge/model/SupportRecord.java`
- `backend/src/main/java/com/serviceforge/model/SupportRecordType.java`
- `backend/src/main/java/com/serviceforge/data/SupportRecordRepository.java`
- `backend/src/main/java/com/serviceforge/data/SupportRecordStore.java`
- `backend/src/main/java/com/serviceforge/dto/SupportDtos.java`
- `backend/src/main/java/com/serviceforge/security/TenantApiKeyFilter.java`
- `backend/src/main/java/com/serviceforge/security/TenantContext.java`
- `backend/src/main/java/com/serviceforge/controller/SupportController.java`
- `backend/src/main/java/com/serviceforge/controller/SupportExceptionHandler.java`
- `backend/src/main/java/com/serviceforge/service/SupportService.java`
- `backend/src/main/java/com/serviceforge/service/RefundDecisionCritic.java`
- `backend/src/test/java/com/serviceforge/service/SupportServiceTest.java`
- `backend/src/test/java/com/serviceforge/service/RefundDecisionCriticTest.java`
