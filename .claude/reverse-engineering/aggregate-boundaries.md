# Aggregate Boundaries

## Confirmed transaction boundaries

| Boundary | Evidence |
|---|---|
| SupportService.createExecution | @Transactional; execution/idempotency record persisted atomically |
| SupportService.recordAttempt | @Transactional; validates usage/budget/retry, then persists attempt and terminal status |
| SupportRecordStore.saveWithId/update | @Transactional; repository write atomic |

## Consistency boundaries

- Agent execution aggregate: execution plus attempt history, usage, retry state, terminal status.
- Tenant support aggregate: ticket, KB, refund decision, execution, attempt records are tenant-scoped.
- Technician calendar aggregate: technician/jobs are held in one in-memory MockDataStore; no transaction/rollback.

## Unknowns

- Distributed transaction boundaries: UNKNOWN; single Spring process only.
- Cross-aggregate consistency: INFERRED from service methods, not explicit aggregate declarations.
