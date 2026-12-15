# Modernization Plan

## Migration strategy

Use a phased, least-disruptive approach:
1. Preserve scheduling behavior and add explicit regression probes.
2. Strangle pipeline review automation behind existing orchestration.
3. Rewrite support and usage accounting with compliance review.
4. Transform dispatch MCP interfaces only after contract tests exist.

## Sprint plan

| Sprint | EPIC | Modules | Exit criteria |
|---|---|---|---|
| 1 | Baseline and contract lock | Scheduling, Support, Usage | E1 baselines referenced; no behavior change |
| 2 | Compliance-safe rewrite | Support, Usage | tenant isolation and actual usage tests pass |
| 3 | Pipeline strangler | Agent Pipeline / Review | review gate and report handoff pass |
| 4 | MCP transform | Dispatch MCP | contract and MCP-surface tests pass |

## EPICs

- EPIC-01 Scheduling regression protection.
- EPIC-02 Support guardrail compliance rewrite.
- EPIC-03 Actual usage and budget enforcement.
- EPIC-04 Pipeline review strangler.
- EPIC-05 Dispatch MCP contract transform.

## Known gaps

- Exact Feature Catalog and approved documentation corpus are missing.
- Target container lint commands are unknown.
- NFR numeric budgets are unknown.
- Scheduling authentication/authorization is unresolved.
- PII residency, retention, and encryption policy is unresolved.
