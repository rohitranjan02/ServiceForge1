# Business Architecture

## Business capabilities

1. Technician availability and job booking.
2. Support-ticket ingestion and tenant-entitled knowledge retrieval.
3. Refund policy validation and local decision recording.
4. Agent execution usage accounting and budget enforcement.
5. Pipeline review/shipping and reusable plugin distribution.

## Value streams

- Schedule: select technician -> view jobs -> submit booking -> success/conflict.
- Evaluate support: authenticate -> ingest ticket -> retrieve evidence -> critic -> local decision/human review.
- Execute pipeline: run agent phase -> capture Copilot usage -> submit guardrail -> generate report.
