# Compliance Map

| Requirement | Evidence | Status |
|---|---|---|
| Tenant isolation | API-key filter and tenant-scoped repository queries | Confirmed |
| Secret protection | secret scanner and sanitized output | Partial |
| PII handling | support ticket data exists; no retention policy | Unknown |
| Auditability | support records and usage attempt provenance | Partial |
| Payment claims | local ledger explicitly non-monetary | Confirmed |
| Actual usage honesty | actual usage unavailable unless host reports it | Confirmed |
| Dependency vulnerability | no authenticated CVE scan | Unknown |
| License compliance | plugin LICENSE exists; repository-wide licenses not inventoried | Partial |
| Data retention | H2 persistence; no documented retention/deletion policy | Unknown |
