# Data Architecture

## Scheduling data

- MockDataStore holds technicians/jobs in Java lists.
- State resets on process restart.
- No database schema or transaction boundary.

## Support data

- H2 file database at jdbc:h2:file:./serviceforge.
- Flyway migration creates support records.
- SupportRecordStore serializes DTOs to JSON payloads.
- Repository queries are tenant/type/id scoped.

## Usage data

- Execution and attempt records are support records.
- Actual and estimated tokens are separate.
- Actual usage is available only when host reports it.
