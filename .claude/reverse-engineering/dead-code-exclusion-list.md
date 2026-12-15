# Dead Code Exclusion List

No legacy code was deleted during reverse engineering.

| Candidate | Classification | Reason / evidence |
|---|---|---|
| MockDataStore methods | Reachable | scheduling controllers/service and tests |
| SupportRecordStore generic methods | Reachable | support service uses find/list/update/save |
| SupportService.overallUsage | Reachable | exposed by /usage/costs |
| review-tools-* plugin copies | Excluded | reusable workflow assets, not application runtime |
| pipeline/parts-reservation-planning/* | Excluded | planning artifacts, not executable code |
| backend/target/* | Excluded | build output |
| frontend/node_modules/*, dist/* | Excluded | dependencies/build output |
| scripts/review-gate.cjs | Reachable | review workflow/tests |
| copilot-pipeline-runner.cjs | Reachable | explicit pipeline runner |

False-positive checks include DI/reflection, test-only execution, configuration-driven invocation, external MCP callers, and plugin discovery.
