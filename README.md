# ServiceForge

A Field Service Management platform boilerplate: work orders, technician scheduling, parts inventory, a customer portal, SLA tracking, and mobile dispatch — deliberately bigger and messier than a toy app, with features built one after another over time.

**This boilerplate ships with Feature 1 — Technician Availability Calendar — already built**, as the worked reference for the agentic-engineering program built on top of it. Everything else (the parts-reservation feature, memory, tools, guardrails, testing, review, packaging) is built by the program on top of this starting point.

## Quick start

### Backend (Java 17 + Spring Boot 3)
```bash
cd backend
mvn spring-boot:run
```
Runs on `http://localhost:8080`. Key endpoints:
- `GET /api/technicians` — list technicians
- `GET /api/technicians/{id}/jobs` — a technician's scheduled jobs
- `POST /api/jobs` — book a new job (`{ "technicianId": 1, "customerName": "...", "startTime": "2026-07-10T09:00:00", "endTime": "2026-07-10T11:00:00" }`)

### Support-ticket refund API (Feature 3)

The support API is tenant-scoped and requires `Authorization: Bearer <tenant-api-key>`. Configure `SERVICEFORGE_SUPPORT_TENANT_API_KEY` and `SERVICEFORGE_SUPPORT_SUPERVISOR_KEY` outside source control. The local tenant tier is configured with `SERVICEFORGE_SUPPORT_TENANT_TIER` (`FREE` or `ENTERPRISE`).

Available routes under `/api/support` include ticket ingestion/read, entitled knowledge search and article management, customer draft sanitization, refund decision and supervisor review, execution attempt/usage recording, and tenant-scoped usage, cost, and budget reports. Customer validation and refund review require the supervisor key. See `pipeline/decisions/feature-3-support-ticket-refunds.md` for request contracts and guardrails.

Support records use the approved embedded, file-backed H2 store. Refund decisions are local ledger records only; no payment is executed. The application does not call an LLM. Actual Copilot token and subscription telemetry remains unavailable unless reliably supplied by its host; estimates and actuals are kept distinct.

### Frontend (Angular)
```bash
cd frontend
npm install
npm start
```
Runs on `http://localhost:4200` and calls the backend above.

## For anyone directing an AI coding agent in this repo

Start at **[`AGENTS.md`](AGENTS.md)**. It's the entry point for Claude Code, GitHub Copilot, Codex, or any equivalent tool, and it points to everything else: the orchestration pipeline, the agent role definitions, the skills, and the feature specs.

## What's deliberately here

- A real, working technician-booking flow (list technicians → view their jobs → book a new one).
- A real bug in that flow (see `pipeline/features/feature-1-technician-availability.md` and `pipeline/decisions/feature-1-decisions.md` — no spoilers here).
- Pre-baked agent, skill, and pipeline artifacts, ready to extend — nothing about the *next* feature exists yet. That starts with you.
