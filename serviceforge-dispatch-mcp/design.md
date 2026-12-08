# Design — ServiceForge Dispatcher MCP Server

## Architecture

The MCP server is a standalone TypeScript process and a client of ServiceForge. The host launches the process and connects over stdio. The server makes outbound REST calls to the existing backend at `http://localhost:8080`; it does not access `MockDataStore`, change backend code, or expose a general-purpose REST wrapper.

The server has three narrow boundaries:

1. MCP registration exposes precisely the named tools, resources, and prompt.
2. Validation and response mapping enforce input constraints and turn backend failures into actionable MCP results.
3. A ServiceForge adapter performs only the specific read and reservation calls required by those MCP primitives.

Availability reads the target job, technician roster, and each eligible technician's assigned jobs. It applies the existing 45-minute Feature 1 buffer and overlap rule; it does not mutate scheduling. Reservation is the sole write, and ServiceForge remains the authority for stock and reservation creation.

### Data flow

```text
IDE host
  -> MCP client (stdio)
  -> MCP server
     -> validation
     -> ServiceForge adapter
        -> ServiceForge REST API at localhost:8080
     -> bounded MCP response
```

### External API contract/prerequisites

| Method and path | Use | Availability in current repository |
|---|---|---|
| `GET /api/jobs/{jobId}` | Target job window and skill context | Missing |
| `GET /api/jobs` | Open afternoon jobs for dispatch brief | Missing |
| `GET /api/technicians` | Technician identity, name, skills | Exists; current seed/shape differs |
| `GET /api/technicians/{id}/jobs` | Live technician commitments | Exists; current job field names differ |
| `GET /api/parts` | Current catalogue and SKU resolution | Missing |
| `GET /api/parts/{sku}` | Current stock lookup | Missing |
| `GET /api/parts/reservations` | Reservations against brief jobs | Missing |
| `POST /api/parts/{sku}/reservations` | Create reservation | Missing in current repository; required by supplied contract |

This package can be implemented and tested against that contract, but full live operation requires the missing backend routes and compatible domain data. No route is fabricated by the MCP server.

## Tool Definitions

Exactly three tools are registered. Tool results are JSON text in MCP `content`; validation and backend failures set `isError: true` and provide a structured `{ "error": { "code": "...", "field": "...", "message": "..." } }` body. Successful outputs retain the exact top-level fields below.

### 1. `get_technician_availability`

**Use when:** a dispatcher asks whether a technician with a required skill can take a particular job. It answers whether any qualified technician is free for that job's existing scheduled window, and identifies qualified technicians blocked by current commitments.

**Side effect:** none.

**Input JSON Schema**

```json
{
  "type": "object",
  "properties": {
    "jobId": { "type": "string", "minLength": 1 },
    "requiredSkill": { "type": "string", "minLength": 1 }
  },
  "required": ["jobId", "requiredSkill"],
  "additionalProperties": false
}
```

**Output**

```json
{
  "availableTechnicians": [
    { "id": "1", "name": "Alex Rivera" }
  ],
  "blockedTechnicians": [
    { "id": "2", "name": "Jordan Blake", "reason": "Conflicts with an existing job or its 45-minute travel buffer." }
  ],
  "reasoning": "Availability was checked against the live job window and current technician assignments using the existing 45-minute travel buffer."
}
```

When the target job has an `assignedTechnicianId`, check only that assigned technician; otherwise check all technicians with the required skill. Qualified people with conflicts are in `blockedTechnicians`. If the already-assigned technician lacks the required skill, return that technician as blocked with the reason. Non-qualified technicians are not presented as blocked for an unassigned job because they cannot perform it. Times and statuses come from ServiceForge, never model inference.

**Availability test:** using the same interval-boundary semantics as Feature 1, a technician is blocked when `requestedStart < existingEnd + 45 minutes` and `existingStart - 45 minutes < requestedEnd`. This blocks overlap and gaps shorter than 45 minutes, without replacing the existing rule.

### 2. `get_part_stock`

**Use when:** a dispatcher has resolved a part to a SKU and needs its current existence and on-hand quantity before deciding whether to reserve it. **Use after SKU resolution and before reservation decisions.**

**Side effect:** none.

**Input JSON Schema**

```json
{
  "type": "object",
  "properties": {
    "sku": { "type": "string", "minLength": 1 }
  },
  "required": ["sku"],
  "additionalProperties": false
}
```

**Output**

```json
{
  "sku": "CMP-CLUTCH",
  "name": "Compressor Clutch",
  "quantityOnHand": 1,
  "available": true
}
```

`available` is true when the live on-hand quantity is greater than zero; an unknown SKU returns an error. Because this tool has no requested-quantity input, report `quantityOnHand` and let the dispatcher compare it with the requested quantity. The MCP must not substitute a remembered or catalog snapshot quantity for this live check.

### 3. `reserve_part_for_job`

**Use only after** current stock has been checked and the dispatcher explicitly confirms the exact SKU, job, and quantity. This is the only write operation.

**Side effect:** creates a reservation through ServiceForge.

**Input JSON Schema**

```json
{
  "type": "object",
  "properties": {
    "sku": { "type": "string", "minLength": 1 },
    "jobId": { "type": "string", "minLength": 1 },
    "quantity": { "type": "integer", "minimum": 1 }
  },
  "required": ["sku", "jobId", "quantity"],
  "additionalProperties": false
}
```

**Output**

```json
{
  "reservationCreated": true,
  "reservationId": "R-123",
  "sku": "CMP-CLUTCH",
  "jobId": "J-104"
}
```

The server does not treat prompt instructions as proof of consent. The MCP host/user interaction must obtain explicit confirmation before invoking this tool. ServiceForge's reservation response is authoritative if stock changes between the read and write.

## Resource Definitions

Exactly two resources are registered. They are application-provided context, not model-controlled actions. Live tool calls remain authoritative where indicated.

### 1. `serviceforge://catalog/parts`

- **MIME type:** `application/json`
- **Purpose:** current parts catalogue, including the fields needed to resolve a natural-language part name to a SKU.
- **Payload schema:**

```json
[
  {
    "sku": "CMP-CLUTCH",
    "name": "Compressor Clutch",
    "quantityOnHand": 1
  }
]
```

The catalogue is read from ServiceForge when the resource is requested. Its quantity is a snapshot for context, not a reservation decision; call `get_part_stock` for live stock before considering a reservation.

### 2. `serviceforge://session/dispatch-brief`

- **MIME type:** `application/json`
- **Purpose:** compact session context containing open afternoon jobs, technician assignments, and reservations associated with those jobs.
- **Payload shape:**

```json
{
  "openAfternoonJobs": [
    {
      "jobId": "J-104",
      "requiredSkill": "HVAC",
      "windowStart": "2026-12-08T13:00:00",
      "windowEnd": "2026-12-08T14:00:00",
      "status": "SCHEDULED",
      "assignedTechnicianId": "1"
    }
  ],
  "reservations": [
    {
      "reservationId": "R-123",
      "sku": "CMP-CLUTCH",
      "jobId": "J-104",
      "quantity": 1,
      "status": "CONFIRMED"
    }
  ]
}
```

No customer names or raw store dumps are included. The resource uses only relevant fields and enforces a strict limit below 2,048 UTF-8 bytes. If the required unabridged subset reaches or exceeds that bound, return an explicit resource error rather than silently omit records. "Afternoon" is evaluated in the MCP process's local timezone for the current local date, from 12:00 onward; this timezone dependency must be documented for deployment.

This resource is a context bridge, not an availability guarantee. It may be stale by the time the model responds, and it does not replace `get_technician_availability`, which fetches live assignments and checks the travel buffer.

## Prompt Definition

Exactly one user-invoked prompt is registered.

### `prep-job-dispatch`

- **Required argument:** `jobId` (non-empty string).
- **Purpose:** guide the model through a dispatch preparation conversation without performing a write itself.

**Workflow instructions emitted by the prompt:**

1. Read `serviceforge://session/dispatch-brief`; locate `jobId` and use the job's explicit `requiredSkill` and window.
2. Call `get_technician_availability` with that `jobId` and skill. Report only returned availability; do not guess.
3. Determine a likely part only when the job context supports one. Read `serviceforge://catalog/parts` to resolve its exact SKU. If no supported match exists, ask the dispatcher to identify the part; never invent a SKU.
4. Call `get_part_stock` for the resolved SKU and report its live quantity.
5. Present the job, technician result, SKU, quantity, and any existing reservation; ask the dispatcher to explicitly confirm a specific reservation quantity.
6. Only after explicit confirmation call `reserve_part_for_job` with that exact SKU/job/quantity. Never reserve merely because the prompt was run. If confirmation is absent, do not call the write tool.

This is a **Prompt, not a Tool** because it is a user-invoked workflow that supplies instructions for a human/model conversation. It does not own execution or side effects. Individual data lookups and reservation remain distinct tools, preserving the MCP boundary between user-invoked workflows and model-controlled actions.

## Validation Strategy

Validate at the MCP boundary before any ServiceForge API request:

| Field | Rule | Structured message |
|---|---|---|
| `jobId` | String, trimmed value non-empty | `jobId must be non-empty.` |
| `requiredSkill` | String, trimmed value non-empty | `requiredSkill must be non-empty.` |
| `sku` | String, trimmed value non-empty | `SKU must be non-empty.` |
| `quantity` | Integer and `>= 1` | `Quantity must be greater than zero.` |

Reject malformed tool arguments as MCP tool errors with a JSON body containing an error code, field, and message. Do not send partially validated requests to the adapter. The prompt argument is validated similarly. `additionalProperties: false` is used in each tool input schema. Type and required-property checks are enforced at MCP registration; the handler-level checks provide stable, actionable messages.

## Transport And Security

### Transport

`stdio` only. The IDE host spawns the MCP server process directly, which avoids opening a network listener and matches the stated host model. Do not implement HTTP, SSE, or WebSocket transport. Protocol stdout is reserved for MCP; diagnostics must never be written to stdout.

### Trust boundary

```text
Host -> MCP Client -> MCP Server -> ServiceForge Backend
```

- **Host:** controls process launch, user interaction, and approval policy. Must require human confirmation for the reservation tool.
- **MCP client:** transports tool/resource/prompt messages and displays results. It must not interpret a successful lookup as consent to write.
- **MCP server:** validates all untrusted MCP inputs, limits calls to the documented ServiceForge API surface, maps errors, omits unnecessary data, and emits no stack traces.
- **ServiceForge backend:** source of truth for jobs, technicians, stock, and reservation outcomes. It performs the reservation and rejects stale/invalid/insufficient-stock writes.

The package has no authentication layer because none is in scope. `SERVICEFORGE_API_BASE_URL` is configuration, defaulting to `http://localhost:8080`; deployments must restrict the host and local backend network appropriately. No secrets are placed in example configuration.

### Logging policy

- Never log customer names, full request or response bodies, or secrets.
- Do not log tool arguments; if operational diagnostics are necessary, log only operation name, HTTP status, and a correlation-safe error code.
- Write diagnostics to stderr only; stdout is exclusively the MCP protocol stream.
- Never return stack traces to the MCP client. Preserve actionable service messages without including raw backend response bodies.

## Error Mapping

Errors are returned as `isError: true` tool results with structured JSON content. Do not expose stack traces, framework internals, or full HTTP bodies.

| Condition | MCP error code | User-facing message |
|---|---|---|
| Unknown SKU (404) | `UNKNOWN_SKU` | `unknown sku 'CMP-XX'; known HVAC skus are CMP-CLUTCH, FLT-16` |
| Unknown job (404) | `UNKNOWN_JOB` | `unknown job 'J-999'. Verify the job ID in ServiceForge.` |
| Insufficient stock (409) | `INSUFFICIENT_STOCK` | `insufficient stock for CMP-CLUTCH: requested 2, on hand 1` |
| Quantity invalid (boundary) | `VALIDATION_ERROR` | `Quantity must be greater than zero.` |
| Empty/invalid ID or SKU | `VALIDATION_ERROR` | `jobId must be non-empty.`, `SKU must be non-empty.`, or `requiredSkill must be non-empty.` |
| Backend connection/refusal/timeout | `SERVICE_UNAVAILABLE` | `ServiceForge at localhost:8080 did not respond. Verify mvn spring-boot:run is running.` |
| Other backend 400 | `VALIDATION_ERROR` | Use a safe, recognized validation message; otherwise `ServiceForge rejected the request. Check the job, SKU, and quantity.` |
| Unexpected backend response | `UPSTREAM_ERROR` | `ServiceForge returned an unexpected response. Retry or check the ServiceForge API.` |
| Dispatch brief over 2 KB | `RESOURCE_TOO_LARGE` | `The dispatch brief exceeds the 2 KB limit; reduce the open afternoon job/reservation set before reading it.` |

The unknown-SKU known-SKU list is drawn from the fetched catalogue when available, not hard-coded. The example message illustrates the required actionable format. Do not label every 404 as an unknown SKU: route/context identifies whether it is a SKU or job.

## Project Structure

```text
serviceforge-dispatch-mcp/
├── src/
│   ├── index.ts
│   ├── server.ts
│   ├── tools/
│   ├── resources/
│   ├── prompts/
│   ├── serviceforge/
│   ├── validation/
│   ├── models/
│   └── utils/
├── tests/
├── package.json
├── tsconfig.json
├── README.md
├── requirements.md
├── design.md
├── mcp.json
└── test-report.md
```

- `src/index.ts`: process entry point and stdio transport startup.
- `src/server.ts`: `McpServer` creation and exact primitive registration.
- `src/tools/`: three tool handlers only.
- `src/resources/`: two resource handlers and data minimization/size enforcement.
- `src/prompts/`: the single dispatch-preparation prompt.
- `src/serviceforge/`: typed REST client, endpoint methods, timeouts, and safe error mapping.
- `src/validation/`: boundary validation and stable structured validation issues.
- `src/models/`: API and MCP contract types.
- `src/utils/`: bounded JSON/response utilities and safe stderr logging.
- `tests/`: adapter, validation, tool/resource/prompt tests using a local mock HTTP server; never depend on a live ServiceForge backend for unit tests.
- `requirements.md`, `design.md`, `test-report.md`: Requirements Agent, Design Agent, and Test Agent artifacts.
- `mcp.json`: stdio launch example for an MCP-capable host.

## Agent Workflow

| Stage | Owner | Responsibilities | Artifact / gate |
|---|---|---|---|
| Requirements | Requirements Agent | Analyze assignment, verify scope against repository and stated API, identify missing backend contract, produce requirements summary. | `requirements.md` |
| Design | Design Agent | Define MCP architecture, exactly-three tool contracts, exactly-two resource schemas, one prompt workflow, validation, API adapter, and error mapping. | `design.md` |
| Human approval 1 | Human | Review requirements, API prerequisites, security boundary, and design before code is written. | Explicit approval required before Build Agent starts. |
| Build | Build Agent | Implement package, register tools/resources/prompt, boundary validation, ServiceForge adapters, configuration, and tests. Do not modify backend. | Working TypeScript implementation. |
| Test | Test Agent | Validate availability, part lookup, reservation, invalid inputs, API failure recovery, resources, prompt execution, primitive counts, and stdio startup. | `test-report.md` |
| Human approval 2 | Human | Review test evidence and approve delivery. | Explicit approval required before delivery is declared complete. |

Human approval 1 was granted after review of `requirements.md` and this design, before Build Agent began. A failed test returns to Build Agent; a scope change returns to Requirements/Design for review and approval. Delivery remains subject to Human approval 2 after review of `test-report.md`.

## MCP SDK Registration Examples

The following is illustrative TypeScript using `@modelcontextprotocol/sdk`'s stdio server pattern. The implementation uses named handler modules; it must register no other MCP primitives.

```ts
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const server = new McpServer({ name: "serviceforge-dispatch", version: "1.0.0" });

server.registerTool(
  "get_technician_availability",
  {
    description: "Use when a dispatcher asks whether a qualified technician can take a specific job; checks the live job window and current assignments using the 45-minute travel buffer.",
    inputSchema: { jobId: z.string(), requiredSkill: z.string() },
    annotations: { readOnlyHint: true }
  },
  availabilityHandler
);
server.registerTool(
  "get_part_stock",
  {
    description: "Use after SKU resolution and before reservation decisions to check whether the part exists and its current on-hand quantity.",
    inputSchema: { sku: z.string() },
    annotations: { readOnlyHint: true }
  },
  partStockHandler
);
server.registerTool(
  "reserve_part_for_job",
  {
    description: "Use only after current stock has been checked and the dispatcher explicitly confirms this exact SKU, job, and quantity. This creates a reservation.",
    inputSchema: { sku: z.string(), jobId: z.string(), quantity: z.number() },
    annotations: { readOnlyHint: false, destructiveHint: false }
  },
  reservePartHandler
);

server.resource("parts-catalog", "serviceforge://catalog/parts", catalogHandler);
server.resource("dispatch-brief", "serviceforge://session/dispatch-brief", dispatchBriefHandler);
server.registerPrompt(
  "prep-job-dispatch",
  {
    description: "Prepare a job dispatch by checking live technician availability and parts, then obtaining confirmation before any reservation.",
    argsSchema: { jobId: z.string() }
  },
  prepJobDispatchHandler
);

await server.connect(new StdioServerTransport());
```

Concrete SDK overloads may vary by pinned SDK release; the Build Agent must pin a compatible version and verify registration and launch tests. Validation must occur in handlers before API calls even when the SDK validates primitive types.

## ServiceForge API Adapter

Use one typed adapter configured with `SERVICEFORGE_API_BASE_URL` (default `http://localhost:8080`). It is not an MCP primitive and does not expose arbitrary paths.

```ts
interface ServiceForgeApi {
  getJob(jobId: string): Promise<Job>;
  listJobs(): Promise<Job[]>;
  listTechnicians(): Promise<Technician[]>;
  listTechnicianJobs(technicianId: string): Promise<Job[]>;
  listParts(): Promise<Part[]>;
  getPart(sku: string): Promise<Part>;
  listReservations(): Promise<Reservation[]>;
  reservePart(sku: string, jobId: string, quantity: number): Promise<Reservation>;
}
```

`reservePart` sends exactly:

```http
POST /api/parts/{sku}/reservations
Content-Type: application/json

{"jobId":"J-104","quantity":1}
```

Adapter invariants:

- Validate IDs/SKU/quantity before calling it.
- Encode path parameters; use JSON only for the reservation body.
- Never log or echo the complete request/response body.
- Apply the explicit status/error map; do not leak thrown exceptions.
- Treat stock returned by `getPart` as a current read and the POST response as authoritative; handle a race through the backend's 409.
- Normalize only documented legacy field aliases where required (`technicianId` to `assignedTechnicianId`; `startTime`/`endTime` to `windowStart`/`windowEnd`). Do not invent missing skills or job windows. Missing required data is an actionable upstream contract error.
- Read endpoints for the dispatch brief are prerequisites identified in `requirements.md`; no direct mock-store access or hidden fallback.

## README

The package README should include:

1. What the MCP server does and the strict three-tool/two-resource/one-prompt surface.
2. Prerequisite that the ServiceForge backend is running and implements the routes/contracts listed above; explicitly note missing routes in the current repository.
3. Node/runtime installation, build, and stdio launch commands.
4. `SERVICEFORGE_API_BASE_URL`, default endpoint, and local-time timezone behavior for afternoon filtering.
5. The host -> MCP client -> MCP server -> backend trust boundary and stdio-only transport.
6. Tool descriptions and the explicit confirmation requirement for reservation.
7. Resource payloads, the dispatch brief 2 KB cap, and why the brief is not live availability.
8. Validation/error behavior and the error mapping table.
9. Logging policy: no customer names, full bodies, or secrets; stderr-only diagnostics.
10. Tests and their mocked backend; clarify they do not prove compatibility with absent live backend routes.
11. Agent workflow with both human approval gates and the `requirements.md`, `design.md`, and `test-report.md` handoffs.

## Configuration Samples

### `mcp.json`

```json
{
  "mcpServers": {
    "serviceforge-dispatch": {
      "command": "node",
      "args": ["C:\\path\\to\\serviceforge-dispatch-mcp\\dist\\index.js"],
      "env": {
        "SERVICEFORGE_API_BASE_URL": "http://localhost:8080"
      }
    }
  }
}
```

This file is an example host launch configuration; it does not select a network transport. The host spawns the Node process and communicates over stdio.

### Claude Desktop

Add the following entry to the user's Claude Desktop MCP configuration:

```json
{
  "mcpServers": {
    "serviceforge-dispatch": {
      "command": "node",
      "args": ["C:\\path\\to\\serviceforge-dispatch-mcp\\dist\\index.js"],
      "env": {
        "SERVICEFORGE_API_BASE_URL": "http://localhost:8080"
      }
    }
  }
}
```

Enable the host's human approval/confirmation for `reserve_part_for_job`.

### GitHub Copilot MCP configuration

Example VS Code workspace `.vscode/mcp.json` entry:

```json
{
  "servers": {
    "serviceforge-dispatch": {
      "type": "stdio",
      "command": "node",
      "args": ["${workspaceFolder}\\serviceforge-dispatch-mcp\\dist\\index.js"],
      "env": {
        "SERVICEFORGE_API_BASE_URL": "http://localhost:8080"
      }
    }
  }
}
```

Configure the host to require user confirmation before invoking the reservation tool. Do not make the server listen on a network port.
