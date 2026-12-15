# Regression Baseline

## Existing tests

- Backend JUnit tests cover scheduling, refund critic, support service, and actual Copilot usage.
- Frontend has no dedicated test suite in the inspected manifest.
- Node tests cover review gates/hooks and Copilot usage runner.
- Dispatch MCP has TypeScript tests.

## Commands

```bash
mvn -f backend/pom.xml test
node --test scripts/copilot-pipeline-runner.test.cjs
node --test scripts/review-stage.test.cjs
npm test --prefix frontend
npm test --prefix serviceforge-dispatch-mcp
```

## Limitations

- frontend package.json has no test script.
- Full Maven suite can fail if file-backed H2 is already in use; use isolated SERVICEFORGE_DB_URL.
- No single repository-wide regression command exists.
