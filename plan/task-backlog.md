# Task Backlog

| Task ID | Epic | Modules | Dependencies | Estimate | Acceptance Criteria | Evidence Link |
|---|---|---|---|---|---|---|
| TASK-001 | EPIC-01 | Technician Scheduling | none | NEEDS-EVIDENCE | Existing FR-1 to FR-3 behavior remains unchanged; regression probes pass. | `.claude/reverse-engineering/functional-requirements.md` |
| TASK-002 | EPIC-02 | Support Ticket Guardrails | TASK-001 | NEEDS-EVIDENCE | Tenant identity, critic, sanitizer, and human routing remain compliant. | `pipeline/features/feature-3-support-ticket-refunds.md` |
| TASK-003 | EPIC-03 | Usage Accounting | TASK-002 | NEEDS-EVIDENCE | COPILOT_REPORTED actual usage drives budgets; estimates remain fallback. | `pipeline/features/feature-4-copilot-actual-usage.md` |
| TASK-004 | EPIC-04 | Agent Pipeline / Review | TASK-003 | NEEDS-EVIDENCE | QA -> review -> PR handoff remains explicit and fail-closed. | `pipeline/orchestration.md` |
| TASK-005 | EPIC-05 | Dispatch MCP | TASK-001 | NEEDS-EVIDENCE | MCP contract and dispatch tests pass. | `serviceforge-dispatch-mcp/test-report.md` |

## Dependencies

TASK-002 depends on baseline scheduling behavior. TASK-003 depends on support attempt persistence. TASK-004 depends on usage/reporting. TASK-005 depends on scheduling contract stability.
