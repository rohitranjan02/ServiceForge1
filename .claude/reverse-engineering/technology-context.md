# Technology Context

| Discovery | Status | Evidence |
|---|---|---|
| Java 17 backend | Confirmed | backend/pom.xml |
| Spring Boot 3.2.5 | Confirmed | backend/pom.xml |
| Spring MVC / validation | Confirmed | controllers and @Valid DTOs |
| Spring Data JPA and H2 | Confirmed | pom, application.properties, migration |
| Angular frontend | Confirmed | frontend/package.json, angular.json |
| TypeScript | Confirmed | frontend/src/**/*.ts |
| Node.js scripts | Confirmed | scripts/*.cjs, plugin scripts |
| Maven build | Confirmed | backend/pom.xml |
| npm build | Confirmed | frontend/package.json |
| In-memory Feature 1 store | Confirmed | MockDataStore.java |
| File-backed H2 Feature 3 store | Confirmed | application.properties, Flyway migration |
| Local Angular-to-Spring REST | Confirmed | CORS and environment.apiBaseUrl |
| External deployment | Unknown | no Docker/Kubernetes/Terraform manifests |
| CI/CD | Partial | Feature 2 QA workflow exists; no deployment pipeline |
| MCP integration | Partial | project MCP config and dispatch MCP package exist |

## Repository structure

- backend/: Java/Spring Boot application and tests.
- frontend/: Angular application.
- pipeline/: specs, decisions, rules, planning, orchestration.
- .claude/ and .github/: agents, skills, prompts, hooks, instructions.
- scripts/: review and telemetry automation.
- serviceforge-dispatch-mcp/: TypeScript MCP dispatch package.
- review-tools*: reusable review plugins.
