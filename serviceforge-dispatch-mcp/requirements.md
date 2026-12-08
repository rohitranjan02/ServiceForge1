# Requirements — ServiceForge Dispatcher MCP Server

## Objective

Provide an IDE-hosted AI agent a minimal MCP interface to check technician availability, inspect part stock, and create a confirmed part reservation for an existing job without inventing operational facts.

## Scope

- Implement a standalone TypeScript MCP server using `@modelcontextprotocol/sdk`.
- Use `stdio` transport only; the host starts the process.
- Register exactly three tools:
  - `get_technician_availability`
  - `get_part_stock`
  - `reserve_part_for_job`
- Register exactly two resources:
  - `serviceforge://catalog/parts`
  - `serviceforge://session/dispatch-brief`
- Register exactly one prompt:
  - `prep-job-dispatch`, with required `jobId`.
- Call ServiceForge at `http://localhost:8080` by default.
- Validate identifiers, SKU, and quantity at the MCP boundary. A quantity must be an integer of at least one.
- Preserve the existing 45-minute Feature 1 travel buffer; do not introduce a scheduling rule or alter ServiceForge.
- Expose actionable API errors without stack traces.
- Keep dispatch brief JSON below 2 KB and omit customer names and unrelated store data.
- Do not log customer names, full request bodies, or secrets.

## Out of scope

No additional MCP tools, resources, prompts, transports, ServiceForge redesign, database, authentication layer, reservation lifecycle features, scheduling changes, or unrelated integrations.

## Data contracts

- The target job provides `id`, `customerName`, `requiredSkill`, `windowStart`, `windowEnd`, `assignedTechnicianId`, and `status`.
- Technicians provide `id`, `name`, and `skills`.
- Parts provide `sku`, `name`, and `quantityOnHand`.
- A reservation is created with `POST /api/parts/{sku}/reservations` and `{ "jobId": "...", "quantity": 1 }`.
- Unknown SKU/job, insufficient stock, and validation responses are handled as 404, 409, and 400 respectively.

## Repository/API verification and build prerequisite

The current repository backend does not implement the complete stated contract. It has technician listing and technician-job listing routes, but seeded technician records do not expose the requested skills; jobs cannot be fetched/listed through REST; and no parts catalogue, stock, or reservation routes/data exist.

The MCP package will target the API contract above and the following additional read routes, which are required by the requested behavior but are not present in the current backend:

- `GET /api/jobs/{jobId}` — fetch the target job and its scheduling window.
- `GET /api/jobs` — fetch jobs for the session dispatch brief.
- `GET /api/parts` — fetch the catalogue.
- `GET /api/parts/{sku}` — fetch current stock.
- `GET /api/parts/reservations` — fetch reservations for the dispatch brief.

Existing useful routes are `GET /api/technicians` and `GET /api/technicians/{id}/jobs`. Their response fields must match the stated technician/job contracts or be handled by the documented adapter normalization. Implementing the missing backend routes is explicitly outside this package's scope.

## Acceptance criteria

1. The server registers exactly the specified three tools, two resources, and one prompt over stdio.
2. Availability is derived from the target job, technician skills, and live assigned jobs; overlapping work and the existing 45-minute buffer block a technician.
3. Stock answers come from ServiceForge; reservations are created only by the reservation tool after the user confirms.
4. The catalogue resource supports name-to-SKU resolution; the dispatch brief includes only open afternoon jobs, assignments, and their reservations and stays below 2 KB.
5. Boundary validation and ServiceForge errors are actionable, structured, and contain no stack trace.
6. Backend unavailability produces the prescribed recovery instruction.
7. Tests cover availability, part lookup, reservation, validation, API failures, resource generation, and prompt workflow.

## Workflow gates

- Requirements Agent produces this file and verifies scope.
- Design Agent produces `design.md`.
- Human explicitly approves requirements and design before any implementation begins.
- Build Agent produces the working package only after that approval.
- Test Agent produces `test-report.md`.
- Human explicitly approves the test report and delivery before delivery is declared complete.
