# ServiceForge Dispatcher MCP Server

A stdio-only MCP server that gives an IDE-hosted agent a narrow way to check live technician availability, inspect part stock, and create a confirmed reservation for a ServiceForge job.

The server exposes exactly three tools (`get_technician_availability`, `get_part_stock`, `reserve_part_for_job`), two resources (`serviceforge://catalog/parts`, `serviceforge://session/dispatch-brief`), and one prompt (`prep-job-dispatch`). It does not expose a generic REST tool.

## Backend prerequisite

The MCP package calls ServiceForge at `http://localhost:8080` by default. **The current repository backend does not yet implement all required routes or supplied domain data.** See [`requirements.md`](requirements.md) for missing read/reservation routes and [`design.md`](design.md) for the API contract. This package does not modify or redesign the backend. A successful build or mock-backed test does not establish compatibility with routes absent from the live backend.

## Install, build, and run

Requires Node.js 20 or later.

```powershell
npm install
npm run build
npm start
```

Configure `SERVICEFORGE_API_BASE_URL` to override the default endpoint. The afternoon resource uses the MCP process's local timezone and includes jobs starting from 12:00 on the current local date.

An MCP host must spawn `dist/index.js` as a child process and communicate over stdio. Do not expose a listener. See [`mcp.json`](mcp.json) and the Claude Desktop/Copilot examples in [`design.md`](design.md).

## Human confirmation

`reserve_part_for_job` is the only write operation. The agent must check stock and obtain explicit confirmation for the exact job, SKU, and quantity before invoking it. Configure the MCP host to require user confirmation for this tool. ServiceForge remains authoritative if stock changes between the read and reservation.

## Resources and live checks

The parts catalogue helps resolve names to SKUs; its quantity is a snapshot. Call `get_part_stock` for current stock. The dispatch brief is a compact session context containing open afternoon jobs, assignments, and matching reservations; it is strictly below 2 KB and does not contain customer names. It is not a live availability guarantee; use `get_technician_availability` for current assignments and the 45-minute travel buffer.

## Validation and errors

Tool inputs are validated before API calls: IDs and SKU must be non-empty, and quantity must be an integer of at least one. Errors are structured and actionable, with no stack traces. ServiceForge connection failures instruct the operator to start the backend with `mvn spring-boot:run`.

## Security and logging

Trust flows from host to MCP client to MCP server to ServiceForge. The host owns user approval; the server validates and limits operations; ServiceForge owns operational truth and reservation outcomes. The server does not log customer names, full request bodies, or secrets. MCP protocol output uses stdout; diagnostics, if added, must use stderr only.

## Tests

Run `npm test`. Tests use stubbed ServiceForge calls and validate availability, stock, reservations, validation, and dispatch-brief generation. They do not prove compatibility with currently absent backend routes.

## Delivery workflow

Requirements Agent -> `requirements.md`; Design Agent -> `design.md`; **human approval is required before Build Agent starts**; Build Agent implements the package; Test Agent produces `test-report.md`; **human approval is required before delivery**. A failed test returns to Build; a change in scope returns to requirements/design review.
