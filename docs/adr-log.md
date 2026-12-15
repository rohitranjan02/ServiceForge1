# Architecture Decision Record Log

## ADR-001 Preserve Existing Domain Boundaries

### Context
E1 identifies scheduling, support guardrails, usage accounting, pipeline review, and dispatch MCP as separate contexts. No evidence supports merging them.

### Consequences
- Existing boundaries remain stable.
- Cross-context contracts must be explicit.
- A future merge requires a separate human-approved ADR.

### Rejected Alternatives
- Merge scheduling and support into one domain service — rejected because it would add unrelated coupling without evidence.
- Create a new standalone model service — rejected by the existing Feature 3 boundary.

## ADR-002 Keep Java as the Guardrail/Persistence Boundary

### Context
The Java application owns deterministic validation and tenant-scoped persistence. Feature 3 explicitly excludes Java-initiated model calls.

### Consequences
- Java remains the policy and persistence authority.
- Copilot telemetry must be supplied by a host-side bridge.
- Actual usage is unavailable unless the host reports it.

### Rejected Alternatives
- Java calls Copilot directly — rejected because no approved runtime/API contract exists.
- Java estimates actual usage — rejected because it fabricates authoritative telemetry.

## ADR-003 Use Host-Side Copilot Usage Bridge

### Context
Copilot CLI exposes `--usage-output-file`, but Java has no repository-accessible authoritative callback.

### Consequences
- Node runner captures usage for each phase.
- Java receives actual counts through the existing attempt API.
- Report generation is a host-side artifact.

### Rejected Alternatives
- Parse Copilot session files from Java — rejected due private/runtime coupling.
- Infer usage from prompt lengths — rejected as an estimate, not actual usage.

## ADR-004 Retain Tenant-Derived Identity

### Context
The support API derives tenant identity from configured API keys and must not trust request-supplied tenant IDs.

### Consequences
- Tenant identity remains server-derived.
- Support records stay tenant-scoped.
- Scheduling authentication remains a documented gap.

### Rejected Alternatives
- Trust tenant ID from request content — rejected by Feature 3 security rules.
- Add OAuth/provider integration — rejected as out of scope and unsupported by evidence.
