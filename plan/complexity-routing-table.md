# Complexity Routing Table

| Module | Coupling | Test Gap | Behavioral | Compliance | Framework | NFR | Total | Route | Evidence |
|---|---:|---:|---:|---:|---:|---:|---:|---|---|
| Technician Scheduling | 3 | 2 | 3 | 2 | 2 | 3 | 15 | Rewrite | `functional-requirements.md`, `code-graph.md` |
| Support Ticket Guardrails | 4 | 3 | 4 | 5 | 3 | 4 | 23 | Rewrite with Compliance Review | `feature-3-support-ticket-refunds.md` |
| Usage Accounting | 4 | 3 | 4 | 5 | 3 | 5 | 24 | Rewrite with Compliance Review | `feature-4-copilot-actual-usage.md` |
| Agent Pipeline / Review | 3 | 3 | 3 | 4 | 3 | 4 | 20 | Strangler | `pipeline/orchestration.md` |
| Dispatch MCP | 4 | 3 | 3 | 3 | 3 | 3 | 19 | Automated Transform | `serviceforge-dispatch-mcp/` |

## Routing rules applied

- Dead code routes to Exclude: no dead-code candidate is routed in this table.
- Compliance sensitivity 5 routes to Rewrite with Compliance Review.
- Otherwise the least disruptive evidence-supported route was selected.

## Coverage

Every module is routed exactly once. Every feature is mapped in `stories/feature-stories.md`.
