# ServiceForge Dispatcher MCP

`serviceforge-dispatch-mcp` is a separate TypeScript MCP server that gives an IDE-hosted agent a small, read-only view of ServiceForge technician dispatch data. It calls the existing Spring Boot REST API at `http://localhost:8080`; it does not read or copy `MockDataStore` directly.

> **Scope limitation:** this repository currently implements technician and job scheduling only. It has no parts catalogue, stock, reservations, technician skills, or open/unassigned job model. Accordingly, this server does not expose parts tools/resources or a reservation action, and it does not recommend skill eligibility. The only new backend surface is a read-only availability endpoint that reuses the established 45-minute conflict rule.

## Architecture

```text
IDE / MCP host
      | MCP over stdio
      v
serviceforge-dispatch-mcp (Node.js + TypeScript)
      | HTTP GET, localhost:8080
      v
ServiceForge Spring Boot REST API
      | existing services
      v
MockDataStore (seeded, in-memory)
```

The MCP surface is intentionally narrower than a REST proxy: it exposes three dispatch-specific reads rather than arbitrary HTTP requests. **Tools** are model-invoked actions; the three tools here are read-only. **Resources** are application-provided context snapshots. **Prompts** are user-invoked workflow templates. There is no write operation in this scope.

## Tools

| Tool | Purpose |
|---|---|
| `get_technician_availability` | Checks a technician against an existing scheduled job's exact window. Uses the backend's 45-minute travel buffer; excludes the job being evaluated from its own conflicts. It never assigns or modifies a job. |
| `list_technicians` | Lists current technician IDs, names, and regions from `GET /api/technicians`. |
| `get_technician_jobs` | Lists a technician's job IDs, windows, and statuses from `GET /api/technicians/{id}/jobs`; customer names are removed before returning data to the model. |

Availability inputs are `jobId`, `technicianId`, `windowStart`, and `windowEnd`. IDs must be positive numeric ServiceForge IDs. Datetimes use ServiceForge's local `YYYY-MM-DDTHH:mm[:ss]` format, must be valid, and the end must be after the start. The job must exist, be `SCHEDULED`, and match the supplied time window.

## Resources

| URI | Purpose |
|---|---|
| `serviceforge://catalog/technicians` | Current technician IDs, names, and regions. There are no skill fields in the current backend. |
| `serviceforge://session/dispatch-brief` | A compact current-afternoon snapshot of scheduled jobs and technicians. It omits customer names and is under 2 KB. It is not a permanent source of live availability. |

The dispatch brief is built by reading the current technician list and each technician's jobs from ServiceForge. The availability tool always makes a fresh backend request.

## Prompt

`prep-job-dispatch` accepts a `jobId`. It directs the agent to read the dispatch brief, use actual job windows, load the technician catalogue, and check live availability. Because no skills data exists, it explicitly prohibits claiming skill eligibility. Because there is no parts or reservation backend, it also prohibits inventing stock or claiming a reservation.

## Backend API

Existing API:

- `GET /api/technicians`
- `GET /api/technicians/{id}`
- `GET /api/technicians/{id}/jobs`
- `POST /api/jobs` (not exposed by this read-only MCP server)

Added read adapter:

- `GET /api/technicians/{id}/availability?jobId={jobId}&windowStart={localDateTime}&windowEnd={localDateTime}`

The adapter delegates the conflict decision to `TechnicianAvailabilityService`; the 45-minute constant and the same buffered overlap expression also govern booking. When unavailable, the response includes the conflicting job's time range, not its customer.

The repository's actual seeded technicians are Jordan Reyes (1, North), Priya Nair (2, South), and Sam Okafor (3, East). Their model has no skills. Seeded jobs use numeric IDs and are created relative to startup time; the current afternoon schedule can be read from the dispatch brief. No names or records from the task's illustrative examples are substituted.

There is no parts stock to inspect, so no compressor-clutch SKU or scarcest HVAC part can be identified from this repository. No catalogue or stock values have been fabricated.

## Technology

- Node.js 20+
- TypeScript, strict mode
- Official `@modelcontextprotocol/sdk` (stdio transport)
- Zod 4 input validation
- Native Node `fetch` with a 5-second timeout

## Install, build, and test

From `serviceforge-dispatch-mcp`:

```powershell
npm install
npm run build
npm test
```

The tests use mocked HTTP responses, cover API errors and prompt/resource behavior, and start the compiled MCP server over stdio to verify tool/resource/prompt discovery. They do not prove connectivity to a running real backend.

## Run ServiceForge and the MCP server

Start the backend in one terminal:

```powershell
cd ..\backend
mvn spring-boot:run
```

Then build and start the MCP server in another terminal:

```powershell
cd ..\serviceforge-dispatch-mcp
npm run build
node .\dist\index.js
```

Configure `SERVICEFORGE_BASE_URL` to change the backend origin; it defaults to `http://localhost:8080`. Copy `.env.example` to `.env` for local reference, or set the variable in the MCP host configuration. The server does not load `.env` files itself.

## MCP host configuration

For an MCP-compatible host that supports local stdio servers, use a configuration entry such as:

```json
{
  "mcpServers": {
    "serviceforge-dispatch": {
      "command": "node",
      "args": [
        "C:/Users/RohitRanjan1/Desktop/Java Project/ServiceForge/serviceforge-dispatch-mcp/dist/index.js"
      ],
      "env": {
        "SERVICEFORGE_BASE_URL": "http://localhost:8080"
      }
    }
  }
}
```

The example path reflects this checkout and must be adjusted if the repository is elsewhere. The server implements MCP stdio; no claim is made here about a specific IDE host's configuration UI or feature support.

## Example interaction

1. A dispatcher invokes `prep-job-dispatch` for a job ID.
2. The agent reads the dispatch brief and checks whether that job is included.
3. The agent lists technicians and calls `get_technician_availability` for the actual job window.
4. The agent reports backend results and discloses that skills and parts are not represented in ServiceForge.
5. No job assignment, inventory change, or reservation occurs.

## Error handling and security

- HTTP 400 returns an actionable invalid-request message.
- HTTP 404 identifies unknown technicians or jobs where the API supplies enough context.
- HTTP 409 returns the backend conflict message.
- HTTP 500 is replaced with a safe generic message; server diagnostics and stack traces are not sent to the model.
- Connection failures/timeouts return: `ServiceForge at localhost:8080 did not respond; is mvn spring-boot:run up?`
- Diagnostics go to stderr. Request bodies and customer names are not logged. The MCP job-list tool and dispatch brief omit customer names.
- The backend currently has no authentication; this server adds no credentials or security boundary. Keep it on a trusted local machine and do not expose the backend or stdio process to untrusted users.

## Known limitations

- The backend has no inventory, parts catalogue, reservations, authorization, technician skills, or unassigned/open jobs. Those capabilities require separate approved backend work and authoritative business data.
- The dispatch brief can only show scheduled afternoon jobs already assigned to technicians.
- Job IDs are numeric and the availability adapter requires the requested window to match the job's current scheduled window.
- The backend uses seeded in-memory data, which resets on restart.
- The new backend endpoint and its Java tests could not be run in this environment because Java and Maven are not installed. MCP tests use a mocked backend and must not be interpreted as live integration-test results.
