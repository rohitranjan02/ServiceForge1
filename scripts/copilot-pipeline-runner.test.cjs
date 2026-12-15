"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const {
  buildMarkdownReport,
  createExecution,
  parseCopilotUsage,
  recordAttempt,
  validateConfig,
  writeReport,
} = require("./copilot-pipeline-runner.cjs");

function syntheticUsage() {
  return {
    currentModel: "mai-code-2-flash",
    totalApiDurationMs: 1234,
    totalNanoAiu: 456,
    modelMetrics: {
      "mai-code-2-flash": {
        usage: {
          inputTokens: 100,
          outputTokens: 20,
          cacheReadTokens: 10,
          cacheWriteTokens: 5,
          reasoningTokens: 2,
        },
      },
    },
    agentMetrics: {
      main: {
        modelMetrics: {
          "mai-code-2-flash": {
            usage: {
              inputTokens: 100,
              outputTokens: 20,
              cacheReadTokens: 10,
              cacheWriteTokens: 5,
              reasoningTokens: 2,
            },
          },
        },
      },
    },
    providerModelMetrics: [{
      provider: { id: "copilot", label: "GitHub Copilot", kind: "copilot" },
      modelId: "mai-code-2-flash",
    }],
  };
}

test("parseCopilotUsage extracts actual model and agent token metrics", () => {
  const parsed = parseCopilotUsage(syntheticUsage());
  assert.equal(parsed.provider, "copilot");
  assert.equal(parsed.model, "mai-code-2-flash");
  assert.equal(parsed.inputTokens, 100);
  assert.equal(parsed.outputTokens, 20);
  assert.equal(parsed.cacheReadTokens, 10);
  assert.equal(parsed.cacheWriteTokens, 5);
  assert.equal(parsed.reasoningTokens, 2);
  assert.equal(parsed.apiDurationMs, 1234);
});

test("parseCopilotUsage rejects malformed usage JSON", () => {
  assert.throws(() => parseCopilotUsage({ modelMetrics: {}, agentMetrics: {} }),
    /unambiguous currentModel/);
  assert.throws(() => parseCopilotUsage({ currentModel: "x", modelMetrics: { x: {} }, agentMetrics: {} }),
    /no usage/);
});

test("config validation requires phase, agent type, and prompt", () => {
  assert.doesNotThrow(() => validateConfig({ phases: [{ phase: "BA", agentType: "ba", prompt: "read" }] }));
  assert.throws(() => validateConfig({ phases: [{ phase: "BA", agentType: "ba" }] }),
    /requires phase/);
});

test("report includes failed phase status and all token/time fields", () => {
  const run = {
    runId: "run-1",
    featureId: "feature-4",
    startedAt: "2026-12-15T00:00:00Z",
    completedAt: "2026-12-15T00:00:01Z",
    overallStatus: "PARTIAL_FAILURE",
    phases: [{
      phase: "Developer",
      agent: "developer",
      status: "FAILED",
      wallMs: 1000,
      apiDurationMs: 900,
      model: "mai-code-2-flash",
      inputTokens: 100,
      outputTokens: 20,
      cacheReadTokens: 10,
      cacheWriteTokens: 5,
      reasoningTokens: 2,
      apiStatus: "RECORDED",
      failureDetails: "Copilot CLI exited with code 1.",
    }],
  };
  const report = buildMarkdownReport(run);
  assert.match(report, /Overall status: PARTIAL_FAILURE/);
  assert.match(report, /\| Developer \| developer \| FAILED \| 1000 ms \| 900 ms \| mai-code-2-flash \| 100 \| 20 \| 10 \| 5 \| 2 \| RECORDED \| Copilot CLI exited with code 1\. \|/);
  assert.match(report, /Total input tokens: 100/);
});

test("writeReport creates the output directory and detailed report", () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), `copilot-report-${process.pid}-`));
  try {
    const output = path.join(directory, "nested", "report.md");
    const run = {
      runId: "run-2",
      featureId: "feature-4",
      startedAt: "2026-12-15T00:00:00Z",
      completedAt: "2026-12-15T00:00:01Z",
      overallStatus: "COMPLETED",
      phases: [],
    };
    writeReport(output, run);
    assert.equal(fs.existsSync(output), true);
    assert.match(fs.readFileSync(output, "utf8"), /# Copilot Agent Usage Report/);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test("runner submits Copilot-reported actual usage to the Java API", async () => {
  let attemptBody = null;
  const server = http.createServer((request, response) => {
    let body = "";
    request.on("data", (chunk) => { body += chunk; });
    request.on("end", () => {
      if (request.method === "POST" && request.url === "/api/support/agent-executions") {
        response.writeHead(201, { "Content-Type": "application/json" });
        response.end(JSON.stringify({ id: "execution-1" }));
        return;
      }
      if (request.method === "POST" && request.url === "/api/support/agent-executions/execution-1/attempts") {
        attemptBody = JSON.parse(body);
        response.writeHead(201, { "Content-Type": "application/json" });
        response.end(JSON.stringify(attemptBody));
        return;
      }
      response.writeHead(404);
      response.end();
    });
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  try {
    const address = server.address();
    const apiBase = `http://127.0.0.1:${address.port}`;
    const options = { apiBase, tenantCredential: "test-value", featureId: "feature-4" };
    const execution = await createExecution(options, { phase: "BA" }, "run-3");
    await recordAttempt(options, execution.id, {
      agent: "ba",
      status: "COMPLETED",
      failureDetails: "",
      usage: {
        inputTokens: 100,
        outputTokens: 20,
        cacheReadTokens: 10,
        provider: "copilot",
        model: "mai-code-2-flash",
      },
    }, 1);

    assert.equal(attemptBody.usageSource, "COPILOT_REPORTED");
    assert.equal(attemptBody.actualInputTokens, 100);
    assert.equal(attemptBody.actualOutputTokens, 20);
    assert.equal(attemptBody.actualCachedInputTokens, 10);
    assert.equal(attemptBody.provider, "copilot");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
