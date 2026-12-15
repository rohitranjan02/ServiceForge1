# Domain Model

| Entity | Fields / constraints | Evidence |
|---|---|---|
| Technician | id, name, region | model/Technician.java |
| Job | id, technicianId, customerName, startTime, endTime, status | model/Job.java |
| SupportRecord | id, tenantId, recordType, idempotencyKey, payload, createdAt | model/SupportRecord.java, migration |
| SupportRecordType | ticket, knowledge article, refund decision, execution, attempt, etc. | model/SupportRecordType.java |
| Execution | id, featureId, source, status, createdAt, completedAt | SupportDtos.Execution |
| Attempt | id, executionId, agentType, attemptNumber, status, token counts, provider/model/source | SupportDtos.Attempt |
| RefundDecision | amount, status, critic outcome, evidence, failure count, route-to-human | SupportDtos |

## Constraints

- Tenant-scoped support records: repository queries include tenant ID.
- Attempt number is positive and sequential.
- Estimated/actual cached input cannot exceed total input.
- usageSource is constrained to recognized values.
- Technician/job data is in-memory, not ORM mapped.

## Database evidence

The H2 schema is in backend/src/main/resources/db/migration/V1__support_refund_records.sql. No DDL for technician/job data was found.
