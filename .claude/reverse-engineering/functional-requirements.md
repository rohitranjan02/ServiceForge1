# Functional Requirements

## FR-1 Technician discovery
- Input: none.
- Output: technician list.
- Validation: HTTP only.
- Error: none defined.
- Data impact: read-only in-memory.

## FR-2 Technician jobs
- Input: technician ID.
- Output: jobs for technician.
- Validation: technician exists.
- Error: 404 with ApiError.
- Data impact: read-only.

## FR-3 Book job
- Input: technician ID, customer name, start/end time.
- Output: created job.
- Validation: request fields, technician exists, travel-buffer conflict.
- Error: 404 unknown technician; 409 conflict.
- Data impact: append job to in-memory store.

## FR-4 Support execution/usage
- Input: feature ID, source, idempotency key, attempt usage.
- Output: execution/attempt records and usage summaries.
- Validation: tenant auth, usage source, token counts, sequential attempts, retry state.
- Error: 400 invalid input; 409 conflict/budget; 404 missing record.
- Data impact: tenant-scoped H2 records.

## FR-5 Copilot actual usage
- Input: configured phase prompt/runtime environment.
- Output: phase usage and Markdown report.
- Validation: usage JSON contains modelMetrics/agentMetrics and numeric tokens.
- Error: phase failure captured; report still written.
- Data impact: runtime usage files ignored by Git.
