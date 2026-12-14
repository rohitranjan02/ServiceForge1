"use strict";

const crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const STATUS_VALUES = new Set(["Pass", "Fail", "Needs Human Decision"]);
const REQUIRED_IDS = [
  ...Array.from({ length: 5 }, (_, i) => `JIRA-${String(i + 1).padStart(2, "0")}`),
  ...Array.from({ length: 8 }, (_, i) => `CODE-${String(i + 1).padStart(2, "0")}`),
  ...Array.from({ length: 14 }, (_, i) => `SEC-${String(i + 1).padStart(2, "0")}`),
  ...Array.from({ length: 5 }, (_, i) => `RULE-${String(i + 1).padStart(2, "0")}`),
  ...Array.from({ length: 6 }, (_, i) => `ARCH-${String(i + 1).padStart(2, "0")}`),
];
const REQUIRED_AREAS = [
  "## 1. Jira Acceptance Criteria Verification",
  "## 2. Code Quality Audit",
  "## 3. Security Review",
  "## 4. Compliance with Previously Committed Rules",
  "## 5. Design and Architecture Alignment",
];
const STORY_ID_PATTERN = /\b[A-Z][A-Z0-9]+-\d+\b/;

function parseChecklistRows(markdown) {
  const rows = [];
  for (const line of markdown.split(/\r?\n/)) {
    if (!line.startsWith("|")) continue;
    const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
    if (cells[0]?.startsWith("AC-")) continue;
    if (cells.length < 2 || !/^[A-Z]+-\d{2}$/.test(cells[0])) continue;
    rows.push({
      id: cells[0],
      condition: cells[1],
      status: cells[2] ?? "",
      evidence: cells.slice(3).join(" | "),
    });
  }
  return rows;
}

function parseAcceptanceRows(markdown) {
  const rows = [];
  for (const line of markdown.split(/\r?\n/)) {
    if (!line.startsWith("|")) continue;
    const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
    if (cells.length >= 4 && /^AC-[A-Za-z0-9-]+$/.test(cells[0])) {
      rows.push({ id: cells[0], status: cells[2], evidence: cells[3] });
    }
  }
  return rows;
}

function validateReview(markdown, options = {}) {
  const errors = [];
  const storyMatch = markdown.match(/^- Jira story ID:\s*(.+?)\s*$/im);
  const storyId = storyMatch?.[1] ?? "";
  const jiraRetrieved = /^- Jira retrieval:\s*PASS\b/im.test(markdown);
  const recommendation = markdown.match(/^- Recommendation:\s*(Ship|No-Ship)\s*$/im)?.[1] ?? "";
  const diffSha = markdown.match(/^- Reviewed diff SHA256:\s*([a-f0-9]{64})\s*$/im)?.[1] ?? "";
  const hookSha = markdown.match(/^- Hook diff SHA256:\s*([a-f0-9]{64})\s*$/im)?.[1] ?? "";

  if (!STORY_ID_PATTERN.test(storyId)) errors.push("A valid Jira story ID is missing.");
  if (!jiraRetrieved) errors.push("Latest Jira retrieval evidence is missing or not PASS.");
  if (!recommendation) errors.push("A Ship or No-Ship recommendation is missing.");
  if (!diffSha) errors.push("The reviewed diff fingerprint is missing.");
  if (!hookSha || hookSha !== diffSha) errors.push("Secrets-hook evidence is not tied to the reviewed diff.");
  if (options.expectedStoryId && storyId !== options.expectedStoryId) {
    errors.push("The report story ID does not match the expected Jira story.");
  }
  if (options.expectedDiffSha && diffSha !== options.expectedDiffSha) {
    errors.push("The report fingerprint does not match the current diff.");
  }
  for (const area of REQUIRED_AREAS) {
    if (!markdown.includes(area)) errors.push(`Required review area is missing: ${area}`);
  }

  const rows = parseChecklistRows(markdown);
  const byId = new Map(rows.map((row) => [row.id, row]));
  const checklistPath = options.checklistPath ?? path.resolve(__dirname, "../.github/instructions/review-checklist.instructions.md");
  const standardRows = parseChecklistRows(fs.readFileSync(checklistPath, "utf8"));
  const standardConditions = new Map(standardRows.map((row) => [row.id, row.condition]));
  for (const id of REQUIRED_IDS) {
    const row = byId.get(id);
    if (!row) {
      errors.push(`Required checklist item ${id} is missing.`);
    } else {
      if (!STATUS_VALUES.has(row.status)) errors.push(`${id} has an invalid result.`);
      if (!row.evidence.trim()) errors.push(`${id} has no evidence or explanation.`);
      if (!/[\w./-]+:\d+/.test(row.evidence)) errors.push(`${id} has no file-and-line evidence reference.`);
      if (row.condition !== standardConditions.get(id)) errors.push(`${id} does not match the authoritative checklist condition.`);
      if (row.status !== "Pass") errors.push(`${id} is ${row.status}.`);
    }
  }
  for (const id of byId.keys()) {
    if (!REQUIRED_IDS.includes(id)) errors.push(`Unexpected checklist item ${id}.`);
  }
  if (rows.length !== byId.size) errors.push("Duplicate checklist item IDs are present.");

  const secretHookRow = byId.get("SEC-01");
  if (secretHookRow?.condition !== "Secrets-scan hook reported clean for this diff.") {
    errors.push("The exact required secrets-hook checklist item is missing.");
  }
  if (secretHookRow?.status !== "Pass") errors.push("Current-diff secrets-hook evidence is not clean.");

  const acceptanceRows = parseAcceptanceRows(markdown);
  if (recommendation === "Ship" && acceptanceRows.length === 0) {
    errors.push("No Jira acceptance criteria are mapped to implementation evidence.");
  }
  for (const row of acceptanceRows) {
    if (!STATUS_VALUES.has(row.status) || !row.evidence || !/[\w./-]+:\d+/.test(row.evidence)) {
      errors.push(`${row.id} has an invalid result or missing evidence.`);
    }
  }
  if (recommendation === "Ship" && acceptanceRows.some((row) => row.status !== "Pass")) {
    errors.push("At least one Jira acceptance criterion is not passing.");
  }
  if (recommendation === "Ship" && rows.some((row) => row.status !== "Pass")) {
    errors.push("A checklist item failed or needs a human decision.");
  }
  if (recommendation !== "Ship") errors.push("The review recommendation is No-Ship.");

  return {
    ok: errors.length === 0,
    errors,
    storyId,
    recommendation: recommendation || "No-Ship",
    diffSha,
  };
}

function computeDiffFingerprint(baseRef, headRef = "HEAD") {
  if (!baseRef) throw new Error("A base ref is required to fingerprint the reviewed diff.");
  const diff = execFileSync(
    "git",
    ["diff", "--binary", "--no-ext-diff", `${baseRef}...${headRef}`, "--", ".", ":!docs/reviews/**"],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
  return crypto.createHash("sha256").update(diff).digest("hex");
}

function verifyReport(reportPath, options = {}) {
  const markdown = fs.readFileSync(reportPath, "utf8");
  const result = validateReview(markdown, options);
  if (result.ok && path.basename(reportPath) !== `${result.storyId}-review.md`) {
    result.ok = false;
    result.errors.push("Report filename does not match the Jira story ID.");
  }
  return result;
}

function findStoryId(value) {
  const match = String(value ?? "").match(STORY_ID_PATTERN);
  return match?.[0] ?? "";
}

function cli(argv) {
  const args = Object.fromEntries(
    argv.slice(2).reduce((pairs, arg, index, list) => {
      if (arg.startsWith("--") && list[index + 1] && !list[index + 1].startsWith("--")) {
        pairs.push([arg.slice(2), list[index + 1]]);
      }
      return pairs;
    }, []),
  );
  if (args.report) {
    const diffSha = computeDiffFingerprint(args.base, args.head ?? "HEAD");
    const result = verifyReport(args.report, {
      expectedStoryId: args.story,
      expectedDiffSha: diffSha,
    });
    if (!result.ok) {
      console.error(`NO-SHIP: ${result.errors.join(" ")}`);
      process.exitCode = 1;
      return;
    }
    console.log(`SHIP: ${result.storyId}; reviewed diff ${result.diffSha}`);
    return;
  }
  console.error("Usage: node scripts/review-gate.cjs --report <path> --story <JIRA-123> --base <git-ref> [--head <git-ref>]");
  process.exitCode = 2;
}

if (require.main === module) cli(process.argv);

module.exports = {
  REQUIRED_AREAS,
  REQUIRED_IDS,
  computeDiffFingerprint,
  findStoryId,
  parseAcceptanceRows,
  parseChecklistRows,
  validateReview,
  verifyReport,
};
