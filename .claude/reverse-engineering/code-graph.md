# Code Graph

## Entry points

| Entry | Edge | Label |
|---|---|---|
| TechnicianCalendarComponent | component -> TechnicianService -> HTTP /api/technicians, /api/jobs | EXTRACTED |
| GET /api/technicians | TechnicianController -> TechnicianAvailabilityService -> MockDataStore | EXTRACTED |
| GET /api/technicians/{id}/jobs | controller -> service -> store | EXTRACTED |
| POST /api/jobs | controller -> service -> conflict check -> store | EXTRACTED |
| POST /api/support/agent-executions | SupportController -> SupportService -> SupportRecordStore | EXTRACTED |
| POST /api/support/agent-executions/{id}/attempts | controller -> service -> usage validation -> store | EXTRACTED |
| GET /api/support/usage/... | controller -> service -> store aggregation | EXTRACTED |
| Copilot runner | copilot-pipeline-runner.cjs -> --usage-output-file -> support API | EXTRACTED |

## Event flows

### Book a job
TechnicianCalendarComponent.bookJob -> TechnicianService.bookJob -> POST /api/jobs -> JobController -> TechnicianAvailabilityService -> conflict check -> MockDataStore.save.

### Record agent usage
Copilot runner -> Copilot CLI usage JSON -> POST /agent-executions -> POST /agent-executions/{id}/attempts -> SupportService.recordAttempt -> SupportRecordStore.saveWithId.

## Ambiguities

- Exact external caller for support APIs: AMBIGUOUS; no UI caller found.
- Production topology: UNKNOWN.
- Dispatch MCP integration: PARTIAL; package exists but current application integration is not demonstrated.
