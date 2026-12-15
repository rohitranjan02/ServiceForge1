# System Context

## External actors

- Technician/user: views technicians/jobs and creates bookings.
- Support tenant: submits tickets and usage records through authenticated APIs.
- Supervisor: approves/refuses support decisions.
- Copilot host: executes agent phases and supplies usage telemetry.
- GitHub/Jira systems: review and requirement integrations, where configured.

## System boundary

ServiceForge contains a Spring Boot backend, Angular frontend, Node automation, and MCP/plugin assets. It does not call an LLM from Java and does not move real funds.
