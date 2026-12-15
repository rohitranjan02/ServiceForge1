# Target Architecture

## 1. Executive Overview

The target state preserves the existing ServiceForge domain boundaries while separating the scheduling, support guardrail, usage accounting, pipeline review, and dispatch MCP contexts. The design is evidence-based and remains at target-design level; no application source is changed.

## 2. Scope & Constraints

- **Graph Tier:** E1 code graph from `.claude/reverse-engineering/code-graph.md`.
- **Skill/Source Files:** `.claude/reverse-engineering/`, `.github/project-rules.md`, and `.github/enterprise-architecture-guidelines.md`.
- **Enterprise Guidelines:** `.github/enterprise-architecture-guidelines.md`.
- **Constraint:** the E1 Feature Catalog exists but is `PENDING_APPROVAL`; the approved documentation corpus is also `PENDING_APPROVAL`. The architecture remains `PENDING`.
- **Constraint:** no numeric NFR, residency, retention, encryption, or deployment value may be invented.

## 3. Architecture Principles

- Layering: controllers -> services -> data/repositories; Angular components -> services -> HTTP.
- Dependency directions: UI depends on API contracts; support service depends on tenant-aware store; no Java LLM call.
- Security: derive tenant identity from API key; treat ticket text/notes/attachments as untrusted.
- Versioning: preserve API schemas; introduce versions only when an evidence-backed migration requires them.
- Observability: structured usage records and phase status; metrics/tracing platform remains `NEEDS-EVIDENCE`.

## 4. Target Containers

| Service | Owned Data | Tech Stack | Reason | Build Command | Test Command | Lint Command |
|---|---|---|---|---|---|---|
| Scheduling API | in-memory technician/job state | Java 17, Spring Boot 3 | existing scheduling boundary | `mvn -f backend/pom.xml package` | `mvn -f backend/pom.xml test` | NEEDS-EVIDENCE |
| Support API | tenant-scoped support records | Java 17, Spring Boot 3, JPA/H2 | existing support guardrail boundary | `mvn -f backend/pom.xml package` | `mvn -f backend/pom.xml test` | NEEDS-EVIDENCE |
| Angular SPA | UI state only | Angular 16, TypeScript | existing technician calendar UI | `npm run build --prefix frontend` | NEEDS-EVIDENCE | NEEDS-EVIDENCE |
| Dispatch MCP | MCP resources/tools | Node.js, TypeScript | existing MCP dispatch package | `npm run build --prefix serviceforge-dispatch-mcp` | `npm test --prefix serviceforge-dispatch-mcp` | NEEDS-EVIDENCE |
| Copilot Usage Runner | runtime usage JSON/report | Node.js CommonJS | host-side telemetry bridge | `node --check scripts/copilot-pipeline-runner.cjs` | `node --test scripts/copilot-pipeline-runner.test.cjs` | NEEDS-EVIDENCE |

Missing lint commands are architecture failures requiring human decision.

## 5. Cross-Cutting Concerns

| Concern | Target treatment | E1 evidence |
|---|---|---|
| Authentication | Tenant API key is authenticated server-side; scheduling auth remains NEEDS-EVIDENCE. | `TenantApiKeyFilter`, `security.md` |
| Authorization | Support tenant isolation is server-derived; scheduling authorization gap is unresolved. | `security.md` |
| Logging | Never log credentials, raw prompts, ticket text, or secrets. | Feature 3 ADR |
| Monitoring | Usage/status records exist; metrics/tracing platform is NEEDS-EVIDENCE. | `nfr-baseline.md` |
| Security findings | Rotate resolved credential, run CVE/SAST, define PII policy, add frontend lockfile. | `cve-sast-secrets-report.md` |

Every E1 security baseline item is addressed by a target action or explicit NEEDS-EVIDENCE.

## 6. NFR Budgets

| Component | Latency | Availability | RTO | RPO | Scalability |
|---|---|---|---|---|---|
| Scheduling API | NEEDS-EVIDENCE | NEEDS-EVIDENCE | NEEDS-EVIDENCE | NEEDS-EVIDENCE | NEEDS-EVIDENCE |
| Support API | NEEDS-EVIDENCE | NEEDS-EVIDENCE | NEEDS-EVIDENCE | NEEDS-EVIDENCE | NEEDS-EVIDENCE |
| Angular SPA | NEEDS-EVIDENCE | NEEDS-EVIDENCE | NEEDS-EVIDENCE | NEEDS-EVIDENCE | NEEDS-EVIDENCE |
| Dispatch MCP | NEEDS-EVIDENCE | NEEDS-EVIDENCE | NEEDS-EVIDENCE | NEEDS-EVIDENCE | NEEDS-EVIDENCE |
| Copilot Usage Runner | NEEDS-EVIDENCE | NEEDS-EVIDENCE | NEEDS-EVIDENCE | NEEDS-EVIDENCE | NEEDS-EVIDENCE |

## 7. Compliance & Data

| Component | Data Residency | PII Handling | Isolation Strategy | Retention | Encryption |
|---|---|---|---|---|---|
| Scheduling API | NEEDS-EVIDENCE | customerName is PII candidate; policy NEEDS-EVIDENCE | in-memory process state | NEEDS-EVIDENCE | NEEDS-EVIDENCE |
| Support API | NEEDS-EVIDENCE | ticket/body/notes/attachments are untrusted and require policy | tenant ID derived from API key | NEEDS-EVIDENCE | NEEDS-EVIDENCE |
| Angular SPA | NEEDS-EVIDENCE | UI holds API responses; policy NEEDS-EVIDENCE | browser session boundary | NEEDS-EVIDENCE | NEEDS-EVIDENCE |
| Dispatch MCP | NEEDS-EVIDENCE | MCP payloads may carry domain data; policy NEEDS-EVIDENCE | current caller boundary is PARTIAL | NEEDS-EVIDENCE | NEEDS-EVIDENCE |
| Copilot Usage Runner | NEEDS-EVIDENCE | usage JSON contains token metrics, no raw prompt retention | runtime file, ignored by Git | NEEDS-EVIDENCE | NEEDS-EVIDENCE |

## 8. ADR References

- `docs/adr-log.md` — target boundaries, persistence, security, and telemetry bridge.

## 9. Traceability Matrix

| Legacy Component | Target Component | Evidence |
|---|---|---|
| `TechnicianAvailabilityService` | Scheduling API | `.claude/reverse-engineering/code-graph.md` |
| `MockDataStore` | Scheduling in-memory state | `.claude/reverse-engineering/domain-model.md` |
| `SupportController`/`SupportService` | Support API | `.claude/reverse-engineering/code-graph.md` |
| `SupportRecordStore` | Tenant-scoped support persistence | `.claude/reverse-engineering/data-architecture.md` |
| `copilot-pipeline-runner.cjs` | Copilot Usage Runner | `.claude/reverse-engineering/code-graph.md` |
| `serviceforge-dispatch-mcp` | Dispatch MCP | `.claude/reverse-engineering/context-map.md` |
