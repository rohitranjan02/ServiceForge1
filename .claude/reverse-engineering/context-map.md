# Context Map

| Context | Modules | Dependencies |
|---|---|---|
| Technician Scheduling | Technician, Job, TechnicianAvailabilityService, controllers | MockDataStore |
| Support Ticket Guardrails | support DTOs/controllers/service, tenant security | support record store/H2 |
| Usage Accounting | execution/attempt DTOs, support service, Copilot runner | support H2 store and Copilot CLI |
| Agent Pipeline / Review | .claude, .github, pipeline, scripts | repository files and MCP tools |
| Dispatch MCP | serviceforge-dispatch-mcp | ServiceForge REST APIs |

## Context dependencies

- Scheduling is independent of support and usage contexts.
- Support and usage share SupportService/SupportRecordStore.
- Copilot runner depends on support API and Copilot CLI.
- Review plugins depend on repository checklist and GitHub MCP.
- Dispatch MCP consumes scheduling/parts APIs; exact current backend integration is PARTIAL.
