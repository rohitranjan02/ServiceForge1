# Token Spend Forecast

| Phase | Estimated Token Usage | Batch Grouping | Cache Strategy |
|---|---:|---|---|
| Architecture | NEEDS-EVIDENCE | E1 artifacts grouped by domain | Cache approved E1 package and ADR inputs |
| Planning | NEEDS-EVIDENCE | modules grouped by routing mode | Cache routing table and module scores |
| Stories/LLD | NEEDS-EVIDENCE | one batch per routed module | Cache feature catalog and acceptance IDs |
| Test Design | NEEDS-EVIDENCE | one batch per capability | Cache E1 baseline scenarios |

## Forecast constraints

- No numeric token estimate is invented.
- The existing Feature 3 250,000-token workflow ceiling applies when the actual usage bridge is enabled.
- Cache strategy is descriptive only; cache-hit savings remain NEEDS-EVIDENCE.
