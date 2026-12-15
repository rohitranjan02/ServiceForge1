# Risk Register

| Risk | Severity | Category | Owner | Action |
|---|---|---|---|---|
| E1 package has missing Feature Catalog and approved corpus | High | Governance | Human approver | Supply exact artifacts and approve package before planning proceeds. |
| Target NFR values are unavailable | High | NFR | Architecture owner | Obtain evidence-backed latency, availability, RTO, RPO, and scale targets. |
| Scheduling authorization is unresolved | High | Security | Security owner | Define server-side authorization and test it. |
| PII residency/retention/encryption policy is absent | High | Compliance | Compliance owner | Define policy and data handling controls. |
| Copilot actual usage is host-dependent | Medium | Telemetry | Pipeline owner | Keep host bridge, fail closed, and never fabricate actual usage. |
| File-backed H2 is single-process | Medium | Architecture | Platform owner | Document scale limits and migration trigger. |
| Frontend audit blocked by missing lockfile | Medium | Dependency | Frontend owner | Generate and commit a lockfile, then rerun npm audit. |
| Lint commands are missing | Medium | Actionability | Engineering owner | Add repository-native lint commands or mark architecture failure. |
