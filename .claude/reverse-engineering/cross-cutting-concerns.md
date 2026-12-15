# Cross-Cutting Concerns

| Concern | Current approach |
|---|---|
| Logging | Spring logging; no centralized platform |
| Errors | ApiError and controller exception mapping |
| Validation | Jakarta Bean Validation and service checks |
| Security | API-key filter and secret scanner |
| Configuration | application.properties and environment placeholders |
| Time | LocalDateTime for jobs; Instant for support records |
| Idempotency | execution/refund idempotency keys |
| Tenant isolation | authenticated tenant ID in support store calls |
| Testing | JUnit/Mockito and Node tests |
| Reporting | Markdown reports and JSON usage output |
