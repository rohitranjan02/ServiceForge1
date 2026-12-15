"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const ROOT = path.resolve(__dirname, "..");
const DEFAULT_CONFIG = path.join(ROOT, "pipeline", "copilot-agent-phases.json");
const DEFAULT_OUTPUT = path.join(ROOT, "output", "copilot-agent-usage-report.md");

function parseArgs(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (!arg.startsWith("--")) continue;
    const key = arg.slice(2);
    const value = argv[index + 1];
    if (value && !value.startsWith("--")) {
      options[key] = value;
      index += 1;
    } else {
      options[key] = true;
    }
  }
  return options;
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function parseCopilotUsage(usage) {
  if (!usage || typeof usage !== "object") throw new Error("Copilot usage JSON is missing.");
  if (!usage.modelMetrics || !usage.agentMetrics) {
    throw new Error("Copilot usage JSON must contain modelMetrics and agentMetrics.");
  }

  const currentModel = usage.currentModel;
  const modelNames = Object.keys(usage.modelMetrics);
  if (!currentModel && modelNames.length !== 1) {
    throw new Error("Copilot usage JSON has no unambiguous currentModel.");
  }
  const model = currentModel || modelNames[0];
  const modelUsage = usage.modelMetrics[model]?.usage;
  if (!modelUsage) throw new Error(`Copilot usage JSON has no usage for model ${model}.`);

  const providerMetric = Array.isArray(usage.providerModelMetrics)
    ? usage.providerModelMetrics.find((item) => item.modelId === model)
    : null;
  const provider = providerMetric?.provider?.id || "copilot";

  const inputTokens = Number(modelUsage.inputTokens);
  const outputTokens = Number(modelUsage.outputTokens);
  const cacheReadTokens = Number(modelUsage.cacheReadTokens ?? 0);
  const cacheWriteTokens = Number(modelUsage.cacheWriteTokens ?? 0);
  const reasoningTokens = Number(modelUsage.reasoningTokens ?? 0);
  if (![inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens, reasoningTokens]
    .every(Number.isFinite)) {
    throw new Error("Copilot usage JSON contains non-numeric token values.");
  }

  let agentUsageFound = false;
  let agentInput = 0;
  let agentOutput = 0;
  let agentCacheRead = 0;
  let agentCacheWrite = 0;
  let agentReasoning = 0;
  for (const agent of Object.values(usage.agentMetrics)) {
    const metric = agent?.modelMetrics?.[model]?.usage;
    if (!metric) continue;
    agentUsageFound = true;
    agentInput += Number(metric.inputTokens ?? 0);
    agentOutput += Number(metric.outputTokens ?? 0);
    agentCacheRead += Number(metric.cacheReadTokens ?? 0);
    agentCacheWrite += Number(metric.cacheWriteTokens ?? 0);
    agentReasoning += Number(metric.reasoningTokens ?? 0);
  }
  if (!agentUsageFound) throw new Error("Copilot usage JSON has no agentMetrics usage.");

  return {
    provider,
    model,
    inputTokens,
    outputTokens,
    cacheReadTokens,
    cacheWriteTokens,
    reasoningTokens,
    agentInputTokens: agentInput,
    agentOutputTokens: agentOutput,
    agentCacheReadTokens: agentCacheRead,
    agentCacheWriteTokens: agentCacheWrite,
    agentReasoningTokens: agentReasoning,
    apiDurationMs: Number(usage.totalApiDurationMs ?? 0),
    totalNanoAiu: Number(usage.totalNanoAiu ?? 0),
  };
}

function phaseSlug(value) {
  return String(value).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "phase";
}

function validateConfig(config) {
  if (!config || !Array.isArray(config.phases) || config.phases.length === 0) {
    throw new Error("Pipeline config must contain a non-empty phases array.");
  }
  for (const phase of config.phases) {
    if (!phase.phase || !phase.agentType || !phase.prompt) {
      throw new Error("Every phase requires phase, agentType, and prompt.");
    }
  }
}

function copilotArguments(phase, usageFile) {
  const args = ["-p", phase.prompt, "--usage-output-file", usageFile,
    "--silent", "--no-color", "--trust-folder"];
  if (phase.copilotAgent) args.push("--agent", phase.copilotAgent);
  if (phase.allowAllTools) args.push("--allow-all-tools");
  if (phase.allowAllPaths) args.push("--allow-all-paths");
  return args;
}

function runCopilotPhase(phase, usageFile, options) {
  const startedAt = new Date();
  const wallStart = process.hrtime.bigint();
  const configuredExecutable = process.env.COPILOT_CLI === "1" ? "" : process.env.COPILOT_CLI;
  const result = spawnSync(options.copilotExecutable || configuredExecutable || "copilot",
    copilotArguments(phase, usageFile), {
      cwd: ROOT,
      encoding: "utf8",
      timeout: Number(phase.timeoutMs || 600000),
      shell: false,
    });
  const wallMs = Number(process.hrtime.bigint() - wallStart) / 1_000_000;
  const completedAt = new Date();

  let usage = null;
  let usageError = "";
  try {
    usage = parseCopilotUsage(readJson(usageFile));
  } catch (error) {
    usageError = error instanceof Error ? error.message : String(error);
  }

  const exitCode = typeof result.status === "number" ? result.status : -1;
  const exitFailure = result.error
    ? result.error.message
    : exitCode !== 0
      ? `Copilot CLI exited with code ${exitCode}.`
      : "";
  const failureDetails = [exitFailure, usageError].filter(Boolean).join(" ");
  const status = exitCode === 0 && usage && !usageError ? "COMPLETED" : "FAILED";

  return {
    phase: phase.phase,
    agent: phase.agentType,
    status,
    startedAt: startedAt.toISOString(),
    completedAt: completedAt.toISOString(),
    wallMs: Math.round(wallMs),
    apiDurationMs: usage?.apiDurationMs ?? 0,
    provider: usage?.provider ?? "copilot",
    model: usage?.model ?? "",
    inputTokens: usage?.inputTokens ?? 0,
    outputTokens: usage?.outputTokens ?? 0,
    cacheReadTokens: usage?.cacheReadTokens ?? 0,
    cacheWriteTokens: usage?.cacheWriteTokens ?? 0,
    reasoningTokens: usage?.reasoningTokens ?? 0,
    failureDetails,
    usage,
  };
}

async function apiRequest(url, method, headers, body) {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  let data = null;
  if (text) {
    try { data = JSON.parse(text); } catch { data = text; }
  }
  if (!response.ok) {
    const message = typeof data === "object" && data?.message ? data.message : text;
    throw new Error(`HTTP ${response.status}: ${message || response.statusText}`);
  }
  return data;
}

async function createExecution(options, phase, runId) {
  const headers = { Authorization: `Bearer ${options.tenantCredential}` };
  const idempotencyKey = `${runId}:${phaseSlug(phase.phase)}`;
  return apiRequest(`${options.apiBase}/api/support/agent-executions`, "POST", {
    ...headers,
    "Idempotency-Key": idempotencyKey,
  }, {
    featureId: options.featureId,
    source: "copilot-pipeline",
  });
}

async function recordAttempt(options, executionId, phase, attemptNumber) {
  const usage = phase.usage;
  if (!usage) throw new Error("No parsed Copilot usage is available for this phase.");
  return apiRequest(`${options.apiBase}/api/support/agent-executions/${executionId}/attempts`,
    "POST", { Authorization: `Bearer ${options.tenantCredential}` }, {
      agentType: phase.agent,
      attemptNumber,
      status: phase.status,
      failureCategory: phase.failureDetails ? phase.failureDetails.slice(0, 120) : null,
      retryAt: null,
      estimatedInputTokens: 0,
      estimatedOutputTokens: 0,
      estimatedCachedInputTokens: 0,
      actualInputTokens: usage.inputTokens,
      actualOutputTokens: usage.outputTokens,
      actualCachedInputTokens: usage.cacheReadTokens,
      provider: usage.provider,
      model: usage.model,
      usageSource: "COPILOT_REPORTED",
    });
}

function buildMarkdownReport(run) {
  const totalInput = run.phases.reduce((sum, phase) => sum + phase.inputTokens, 0);
  const totalOutput = run.phases.reduce((sum, phase) => sum + phase.outputTokens, 0);
  const totalCacheRead = run.phases.reduce((sum, phase) => sum + phase.cacheReadTokens, 0);
  const totalCacheWrite = run.phases.reduce((sum, phase) => sum + phase.cacheWriteTokens, 0);
  const totalReasoning = run.phases.reduce((sum, phase) => sum + phase.reasoningTokens, 0);
  const totalWallMs = run.phases.reduce((sum, phase) => sum + phase.wallMs, 0);
  const totalApiMs = run.phases.reduce((sum, phase) => sum + phase.apiDurationMs, 0);
  const rows = run.phases.map((phase) =>
    `| ${phase.phase} | ${phase.agent} | ${phase.status} | ${phase.wallMs} ms | ${phase.apiDurationMs} ms | ${phase.model || "-"} | ${phase.inputTokens} | ${phase.outputTokens} | ${phase.cacheReadTokens} | ${phase.cacheWriteTokens} | ${phase.reasoningTokens} | ${phase.apiStatus} | ${phase.failureDetails || "-"} |`);

  return [
    "# Copilot Agent Usage Report",
    "",
    `- Run ID: ${run.runId}`,
    `- Feature ID: ${run.featureId}`,
    `- Started: ${run.startedAt}`,
    `- Completed: ${run.completedAt}`,
    `- Overall status: ${run.overallStatus}`,
    `- Overall wall time: ${totalWallMs} ms`,
    `- Overall API duration: ${totalApiMs} ms`,
    `- Total input tokens: ${totalInput}`,
    `- Total output tokens: ${totalOutput}`,
    `- Total cache-read tokens: ${totalCacheRead}`,
    `- Total cache-write tokens: ${totalCacheWrite}`,
    `- Total reasoning tokens: ${totalReasoning}`,
    "",
    "| Phase | Agent | Status | Wall time | API duration | Model | Input | Output | Cache read | Cache write | Reasoning | Java API | Failure details |",
    "|---|---|---|---:|---:|---|---:|---:|---:|---:|---:|---|---|",
    ...rows,
    "",
  ].join("\n");
}

function writeReport(outputPath, run) {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, buildMarkdownReport(run), "utf8");
  return outputPath;
}

async function runPipeline(config, options = {}) {
  validateConfig(config);
  const runId = options.runId || `${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
  const featureId = options.featureId || config.featureId || "feature-4";
  const apiBase = (options.apiBase || process.env.SERVICEFORGE_SUPPORT_API_BASE_URL || "http://localhost:8080")
    .replace(/\/$/, "");
  const tenantCredential = options.tenantCredential || process.env.SERVICEFORGE_SUPPORT_TENANT_API_KEY || "";
  const tempDir = options.tempDir || path.join(ROOT, "output", ".copilot-usage");
  fs.mkdirSync(tempDir, { recursive: true });

  const run = {
    runId,
    featureId,
    startedAt: new Date().toISOString(),
    completedAt: "",
    overallStatus: "FAILED",
    phases: [],
  };

  for (let index = 0; index < config.phases.length; index += 1) {
    const phase = config.phases[index];
    const usageFile = path.join(tempDir, `${String(index + 1).padStart(2, "0")}-${phaseSlug(phase.phase)}.json`);
    const phaseResult = runCopilotPhase(phase, usageFile, options);
    phaseResult.apiStatus = "SKIPPED";
    phaseResult.apiFailure = "";

    if (!tenantCredential) {
      phaseResult.apiStatus = "FAILED";
      phaseResult.apiFailure = "SERVICEFORGE_SUPPORT_TENANT_API_KEY is missing.";
    } else if (phaseResult.usage) {
      try {
        const execution = await createExecution({ apiBase, tenantCredential, featureId }, phase, runId);
        await recordAttempt({ apiBase, tenantCredential }, execution.id, phaseResult, 1);
        phaseResult.apiStatus = "RECORDED";
      } catch (error) {
        phaseResult.apiStatus = "FAILED";
        phaseResult.apiFailure = error instanceof Error ? error.message : String(error);
        phaseResult.failureDetails = [phaseResult.failureDetails, phaseResult.apiFailure]
          .filter(Boolean).join(" ");
      }
    }

    run.phases.push(phaseResult);
  }

  run.completedAt = new Date().toISOString();
  const allCompleted = run.phases.every((phase) => phase.status === "COMPLETED");
  const allRecorded = run.phases.every((phase) => phase.apiStatus === "RECORDED");
  run.overallStatus = allCompleted && allRecorded ? "COMPLETED" : "PARTIAL_FAILURE";
  return run;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const configPath = path.resolve(args.config || DEFAULT_CONFIG);
  const outputPath = path.resolve(args.output || DEFAULT_OUTPUT);
  const config = readJson(configPath);
  const run = await runPipeline(config, {
    featureId: args["feature-id"],
    apiBase: args["api-base"],
    copilotExecutable: args["copilot-cli"],
    runId: args["run-id"],
    tempDir: args["temp-dir"],
  });
  writeReport(outputPath, run);
  console.log(outputPath);
  process.exitCode = run.overallStatus === "COMPLETED" ? 0 : 1;
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 2;
  });
}

module.exports = {
  buildMarkdownReport,
  createExecution,
  parseCopilotUsage,
  recordAttempt,
  runPipeline,
  validateConfig,
  writeReport,};
