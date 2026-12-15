# C4 Target State

## Level 1 — System Context

```text
Technician/User -> [Angular SPA] -> [ServiceForge API]
Support Tenant -> [ServiceForge API]
Copilot Host -> [Copilot Usage Runner] -> [ServiceForge API]
GitHub/Jira -> [Review Pipeline] -> [Repository]
```

| Target Element | Legacy Counterpart | Evidence |
|---|---|---|
| Angular SPA | existing frontend | `frontend/` |
| ServiceForge API | Spring Boot controllers/services | `backend/src/main/java` |
| Copilot Usage Runner | existing host-side runner | `scripts/copilot-pipeline-runner.cjs` |
| Review Pipeline | `.github` and `pipeline` workflow | `.claude/reverse-engineering/code-graph.md` |

## Level 2 — Container Diagram

```text
Angular SPA -> Scheduling API
Angular SPA -> Support API
Dispatch MCP -> Scheduling API
Copilot Usage Runner -> Support API
Support API -> H2 Support Store
Scheduling API -> MockDataStore
Review Pipeline -> GitHub/Jira MCP
```

| Target Container | Legacy Counterpart | Evidence |
|---|---|---|
| Scheduling API | Technician controllers/service | `code-graph.md` |
| Support API | Support controllers/service | `code-graph.md` |
| H2 Support Store | SupportRecordStore/JPA | `data-architecture.md` |
| MockDataStore | existing in-memory store | `domain-model.md` |
| Dispatch MCP | serviceforge-dispatch-mcp | `context-map.md` |

## Level 3 — Component Diagram

```text
Scheduling API: TechnicianController -> TechnicianAvailabilityService -> MockDataStore
Support API: SupportController -> SupportService -> SupportRecordStore -> JPA Repository
Usage: Copilot Runner -> Usage JSON -> Attempt API -> SupportService -> SupportRecordStore
```

| Target Component | Legacy Counterpart | Evidence |
|---|---|---|
| TechnicianAvailabilityService | same | `code-graph.md` |
| SupportService | same | `code-graph.md` |
| SupportRecordStore | same | `data-architecture.md` |
| Copilot Usage Runner | new host-side bridge | `feature-4-copilot-actual-usage.md` |

## Traceability table

| Target Element | Legacy Counterpart | Evidence |
|---|---|---|
| Scheduling API | technician/job code | `functional-requirements.md` FR-1 to FR-3 |
| Support API | support code | `functional-requirements.md` FR-4 |
| Copilot Usage Runner | host telemetry bridge | `functional-requirements.md` FR-5 |
| Review Pipeline | repository agent workflow | `pipeline/orchestration.md` |
