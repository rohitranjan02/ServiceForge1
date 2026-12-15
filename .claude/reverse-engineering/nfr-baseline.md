# NFR Baseline

| Attribute | Current baseline |
|---|---|
| Availability | Local development only; no SLO |
| Performance | No load/performance targets |
| Scalability | Single Spring process; in-memory Feature 1 and file H2 Feature 3 |
| Security | Tenant API-key filter; scheduling authorization not evidenced |
| Reliability | Spring exception mapping; local H2 persistence |
| Maintainability | package-by-layer backend; Angular service/component split |
| Observability | Spring logs and usage records; no metrics/tracing platform |
| Portability | Windows/Linux hook differences exist |
| Recoverability | H2 file persistence; no backup/restore procedure |
| Testability | JUnit/Mockito and Node node:test |
