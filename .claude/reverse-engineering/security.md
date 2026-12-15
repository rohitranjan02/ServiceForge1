# Security Architecture

## Current controls

- Tenant API-key filter uses Authorization: Bearer.
- Tenant identity is derived from configured credential.
- Support records are tenant-scoped.
- Secret scanner blocks proposed secret-bearing writes.
- Customer drafts are sanitized.
- Ticket/notes/attachments are treated as untrusted.
- CORS allows only http://localhost:4200.

## Gaps

- Scheduling APIs have no authentication/authorization evidence.
- .mcp.json may contain resolved credentials and must be reviewed.
- No repository-wide dependency vulnerability scan.
- No complete PII retention classification.
- Native hook and MCP execution evidence is environment-dependent.
