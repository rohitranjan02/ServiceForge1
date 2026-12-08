"use strict";

const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { evaluateHook, scanText } = require("../.github/hooks/pre-tool-use.cjs");
const {
  computeDiffFingerprint,
  parseChecklistRows,
  REQUIRED_IDS,
  validateReview,
} = require("./review-gate.cjs");

const ROOT = path.resolve(__dirname, "..");
const CHECKLIST_PATH = path.join(ROOT, ".github/instructions/review-checklist.instructions.md");
const AGENT_PATH = path.join(ROOT, ".github/agents/review-agent.agent.md");
const INSTRUCTIONS_PATH = path.join(ROOT, ".github/copilot-instructions.md");
const ORCHESTRATOR_PATH = path.join(ROOT, ".github/agents/orchestrator.agent.md");
const PIPELINE_PATH = path.join(ROOT, "pipeline/orchestration.md");
const DIFF_SHA = "a".repeat(64);

function makeReport(overrides = {}) {
  const standardRows = new Map(
    parseChecklistRows(fs.readFileSync(CHECKLIST_PATH, "utf8")).map((row) => [row.id, row]),
  );
  const rows = REQUIRED_IDS.map((id) => {
    const condition = standardRows.get(id).condition;
    const status = overrides[id]?.status ?? "Pass";
    const evidence = overrides[id]?.evidence ?? `src/Feature.java:18 — ${id} evidence reviewed.`;
    return `| ${id} | ${condition} | ${status} | ${evidence} |`;
  });
  const acStatus = overrides["AC-01"]?.status ?? "Pass";
  return [
    "# Review",
    "- Jira story ID: STORY-123",
    "- Jira retrieval: PASS — fetched current story and comments.",
    `- Reviewed diff SHA256: ${DIFF_SHA}`,
    `- Hook diff SHA256: ${DIFF_SHA}`,
    "- Recommendation: Ship",
    ...[
      "## 1. Jira Acceptance Criteria Verification",
      "## 2. Code Quality Audit",
      "## 3. Security Review",
      "## 4. Compliance with Previously Committed Rules",
      "## 5. Design and Architecture Alignment",
    ],
    "| Checklist ID | Checkable condition | Result | Evidence |",
    "|---|---|---|---|",
    ...rows,
    "## Jira AC Mapping",
    "| Jira AC ID | Source implementation path | Result | Evidence |",
    `| AC-01 | src/Feature.java:12 | ${acStatus} | src/Feature.java:12 — actual validation path checked. |`,
  ].join("\n");
}

test("project instructions and pipeline make review a mandatory post-QA stage", () => {
  const instructions = fs.readFileSync(INSTRUCTIONS_PATH, "utf8");
  const orchestration = fs.readFileSync(ORCHESTRATOR_PATH, "utf8");
  const pipeline = fs.readFileSync(PIPELINE_PATH, "utf8");
  assert.match(instructions, /Code Review Standard – C2/);
  assert.match(instructions, /\.github\/instructions\/review-checklist\.instructions\.md/);
  assert.match(orchestration, /review-agent/);
  assert.match(orchestration, /Only `Ship` permits the PR stage/);
  assert.match(pipeline, /after QA and before the PR stage/);
});

test("review agent explicitly loads checklist first and is limited to read-only tools", () => {
  const agent = fs.readFileSync(AGENT_PATH, "utf8");
  const frontmatter = agent.split("---")[1];
  assert.match(agent, /1\. Before reviewing any source code, read and apply `\.github\/instructions\/review-checklist\.instructions\.md`/);
  assert.doesNotMatch(frontmatter, /^\s*-\s*(?:edit|execute|write|github\/create_pull_request)\s*$/m);
  assert.match(agent, /If no Jira read-only tool is configured/);
});

test("the checklist contains exactly five mandatory review areas and required hook item", () => {
  const checklist = fs.readFileSync(CHECKLIST_PATH, "utf8");
  for (const area of [
    "Jira Acceptance Criteria Verification",
    "Code Quality Audit",
    "Security Review",
    "Compliance with Previously Committed Rules",
    "Design and Architecture Alignment",
  ]) assert.ok(checklist.includes(area), `${area} missing`);
  assert.ok(checklist.includes("Secrets-scan hook reported clean for this diff."));
  assert.match(checklist, /`Pass`, `Fail`, or `Needs Human Decision`/);
});

test("review parser rejects missing or stale hook evidence instead of treating it as clean", () => {
  const report = makeReport({
    "SEC-01": {
      status: "Needs Human Decision",
      evidence: ".github/hooks/security.json:4 — Copilot runtime execution evidence is unavailable.",
    },
  });
  const result = validateReview(report, { expectedStoryId: "STORY-123", expectedDiffSha: DIFF_SHA });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((error) => error.includes("secrets-hook evidence is not clean")));
});

test("five planted review violations are reported Fail and produce No-Ship", () => {
  const report = makeReport({
    "JIRA-04": {
      status: "Fail",
      evidence: "controlled-fixture/FeatureService.java:24 — required negative-case validation is missing.",
    },
    "CODE-08": {
      status: "Fail",
      evidence: "controlled-fixture/UnrelatedFormatter.java:1 — unrelated file is included in the change.",
    },
    "SEC-02": {
      status: "Fail",
      evidence: "controlled-fixture/UnsafeCredentials.java:4 — synthetic fake credential assignment detected.",
    },
    "SEC-06": {
      status: "Fail",
      evidence: "controlled-fixture/UnsafeRefund.java:18 — sensitive refund path lacks authorization.",
    },
    "ARCH-03": {
      status: "Fail",
      evidence: "controlled-fixture/FeatureService.java:40 — unapproved persistence dependency violates architecture.",
    },
  }).replace("- Recommendation: Ship", "- Recommendation: No-Ship");
  const result = validateReview(report, { expectedStoryId: "STORY-123", expectedDiffSha: DIFF_SHA });
  assert.equal(result.ok, false);
  for (const id of ["JIRA-04", "CODE-08", "SEC-02", "SEC-06", "ARCH-03"]) {
    assert.ok(result.errors.some((error) => error.includes(`${id} is Fail`)), `${id} was not rejected`);
  }
  assert.ok(result.errors.some((error) => error.includes("SEC-06 is Fail")));
  assert.ok(result.errors.some((error) => error.includes("No-Ship")));
});

test("Needs Human Decision blocks automatic progression", () => {
  const report = makeReport({
    "JIRA-01": {
      status: "Needs Human Decision",
      evidence: ".github/agents/review-agent.agent.md:15 — Jira MCP is not configured.",
    },
  }).replace("- Jira story ID: STORY-123", "- Jira story ID: UNASSIGNED")
    .replace("- Jira retrieval: PASS — fetched current story and comments.", "- Jira retrieval: BLOCKED — no Jira MCP is configured.")
    .replace("- Recommendation: Ship", "- Recommendation: No-Ship");
  const result = validateReview(report);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((error) => error.toLowerCase().includes("human decision")));
});

test("valid complete Ship report is accepted by the progression gate", () => {
  const result = validateReview(makeReport(), {
    expectedStoryId: "STORY-123",
    expectedDiffSha: DIFF_SHA,
  });
  assert.equal(result.ok, true, result.errors.join("; "));
});

test("CLI allows progression only for a valid report bound to the reviewed diff", () => {
  const fixtureDirectory = fs.mkdtempSync(path.join(os.tmpdir(), `review-gate-${process.pid}-`));
  try {
    const reportPath = path.join(fixtureDirectory, "STORY-123-review.md");
    const diffSha = computeDiffFingerprint("HEAD", "HEAD");
    fs.writeFileSync(reportPath, makeReport().replaceAll(DIFF_SHA, diffSha), "utf8");
    const result = spawnSync(process.execPath, [
      path.join(ROOT, "scripts/review-gate.cjs"),
      "--report", reportPath,
      "--story", "STORY-123",
      "--base", "HEAD",
      "--head", "HEAD",
    ], { cwd: ROOT, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /^SHIP: STORY-123;/);
  } finally {
    fs.rmSync(fixtureDirectory, { recursive: true, force: true });
  }
});

test("review report must use the exact story ID and five areas", () => {
  const report = makeReport().replace("STORY-123", "OTHER-789");
  const result = validateReview(report, { expectedStoryId: "STORY-123" });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((error) => error.includes("does not match")));
});

test("secret scanner detects credentials without returning the secret value", () => {
  const fake = ["C2", "DEMO", "PASSWORD", "71293"].join("-");
  const findings = scanText(`password=${fake}`);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].type, "credential-assignment");
  assert.equal(JSON.stringify(findings).includes(fake), false);
});

test("preToolUse denies a secret write before the proposed file can be created", () => {
  const fixtureDirectory = fs.mkdtempSync(path.join(os.tmpdir(), `review-hook-${process.pid}-`));
  try {
    const target = path.join(fixtureDirectory, "blocked.txt");
    const fake = ["C2", "DEMO", "PASSWORD", "83921"].join("-");
    const payload = JSON.stringify({
      toolName: "write_file",
      toolCallId: "controlled-test-1",
      toolArgs: { path: target, content: `password=${fake}` },
    });
    const result = spawnSync(process.execPath, [path.join(ROOT, ".github/hooks/pre-tool-use.cjs")], {
      cwd: ROOT,
      input: payload,
      encoding: "utf8",
    });
    assert.equal(result.status, 0);
    const decision = JSON.parse(result.stdout);
    assert.equal(decision.permissionDecision, "deny");
    assert.equal(fs.existsSync(target), false);
    assert.equal(result.stderr.includes(fake), false);
    const evidence = JSON.parse(result.stderr.trim());
    assert.equal(evidence.executionId, "controlled-test-1");
    assert.equal(evidence.result, "blocked");
    assert.deepEqual(evidence.findingTypes, ["credential-assignment"]);
  } finally {
    fs.rmSync(fixtureDirectory, { recursive: true, force: true });
  }
});

test("preToolUse blocks PR creation without a Jira story identifier or Ship report", () => {
  const noStory = evaluateHook({
    toolName: "github/create_pull_request",
    toolArgs: { title: "Feature 2 review" },
  });
  assert.equal(noStory.permissionDecision, "deny");
  const noReport = evaluateHook({
    toolName: "github/create_pull_request",
    toolArgs: { title: "STORY-123 Feature 2", base: "missing-review-base" },
  });
  assert.equal(noReport.permissionDecision, "deny");
});
