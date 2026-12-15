# Feature 4 Decision — Copilot Actual Usage and Pipeline Report

## Decision

Actual Copilot token usage is captured by a host-side Node.js runner using `copilot --usage-output-file`. The Java application remains a deterministic guardrail/persistence service and does not call Copilot or read private host telemetry.

The runner executes configured pipeline phases, extracts actual token metrics from `modelMetrics` and `agentMetrics`, and posts each phase to the existing tenant-scoped support execution/attempt API. The Java service accepts `COPILOT_REPORTED`, persists actual input/output/cached counts, and uses actual tokens for feature and agent budget calculations when available. Estimates remain visible and are used only for unavailable or estimate-only attempts.

Each phase creates a separate Java execution so the existing three-attempt retry ceiling is not confused with the pipeline's multiple agent phases. The runner uses attempt number 1 for each phase execution. Tester and code-review phases consume the complete feature budget because they have no separate per-agent allocation.

The runner writes `output/copilot-agent-usage-report.md` after all configured phases finish. The report includes phase status, wall time, Copilot API duration, model, actual token counts, Java API status, and failure details. Runtime usage files and reports are ignored by Git.

## Why

- The existing Feature 3 ADR explicitly says the Java application cannot observe Copilot telemetry unless the host supplies it.
- Copilot CLI exposes reliable usage metrics through `--usage-output-file`.
- A host-side bridge preserves the existing Java application boundary and avoids an external model/API dependency.
- Actual usage must be used for guardrail decisions, while estimates remain honest fallbacks.

## Consequences

- The runner requires `SERVICEFORGE_SUPPORT_TENANT_API_KEY` and optional `SERVICEFORGE_SUPPORT_API_BASE_URL`.
- The runner does not commit credentials or generated usage/report files.
- A phase failure is reported and does not stop the final report from being created.
- Provider-reported actual cost remains unavailable unless model pricing and reliable billing usage are configured.
