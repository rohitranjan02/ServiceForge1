"use strict";

const fs = require("node:fs");
const path = require("node:path");
const {
  computeDiffFingerprint,
  findStoryId,
  verifyReport,
} = require("../../scripts/review-gate.cjs");

const SECRET_PATTERNS = [
  {
    type: "aws-access-key",
    regex: /\bAKIA[0-9A-Z]{16}\b/,
  },
  {
    type: "github-token",
    regex: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/,
  },
  {
    type: "google-api-key",
    regex: /\bAIza[0-9A-Za-z_-]{35}\b/,
  },
  {
    type: "provider-token",
    regex: /\b(?:sk-[A-Za-z0-9_-]{20,}|xox[baprs]-[A-Za-z0-9-]{15,})\b/,
  },
  {
    type: "private-key",
    regex: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/,
  },
  {
    type: "bearer-token",
    regex: /\bBearer\s+[A-Za-z0-9._~+/-]{16,}/i,
  },
  {
    type: "database-credential",
    regex: /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?):\/\/[^:/@\s]+:[^@\s]+@/i,
  },
  {
    type: "credential-assignment",
    regex: /\b(?:password|passwd|secret|api[_-]?key|access[_-]?(?:key|token)|client[_-]?secret|aws[_-]?(?:secret[_-]?)?access[_-]?key(?:[_-]?id)?)\b\s*[:=]\s*["']?([A-Za-z0-9._/+:-]{8,})/i,
  },
];

function looksLikePlaceholder(value) {
  return /^(?:placeholder|example|your[_-]|changeme|redacted|not[_-]a[_-]secret|fake[_-]credential)/i.test(value);
}

function shannonEntropy(value) {
  const counts = new Map();
  for (const character of value) counts.set(character, (counts.get(character) ?? 0) + 1);
  let entropy = 0;
  for (const count of counts.values()) {
    const probability = count / value.length;
    entropy -= probability * Math.log2(probability);
  }
  return entropy;
}

function scanText(text) {
  const findings = [];
  const lines = String(text).split(/\r?\n/);
  lines.forEach((line, index) => {
    for (const pattern of SECRET_PATTERNS) {
      const match = pattern.regex.exec(line);
      if (!match) continue;
      if (pattern.type === "credential-assignment" && looksLikePlaceholder(match[1])) continue;
      findings.push({ type: pattern.type, line: index + 1 });
    }
    const quotedValues = line.matchAll(/["']([A-Za-z0-9+/=_-]{32,})["']/g);
    for (const match of quotedValues) {
      const value = match[1];
      if (/^[a-f0-9]{32,}$/i.test(value) || looksLikePlaceholder(value)) continue;
      if (shannonEntropy(value) >= 4.4) {
        findings.push({ type: "high-entropy-secret-like", line: index + 1 });
      }
    }
  });
  return [...new Map(findings.map((finding) => [`${finding.type}:${finding.line}`, finding])).values()];
}

function findWriteContent(toolArgs) {
  const found = [];
  function visit(value, key = "") {
    if (typeof value === "string") {
      if (/^(?:file[_-]?)?content(?:s)?$|^(?:text|new[_-]?str(?:ing)?|new[_-]?text|patch|command|code|replacement|body|data)$/i.test(key)) {
        found.push(value);
      }
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((item) => visit(item, key));
    } else if (value && typeof value === "object") {
      for (const [childKey, child] of Object.entries(value)) visit(child, childKey);
    }
  }
  visit(toolArgs);
  return found;
}

function getTargetPath(toolArgs) {
  for (const key of ["filePath", "file_path", "path", "filename", "target"]) {
    if (typeof toolArgs?.[key] === "string") return toolArgs[key];
  }
  return "unspecified";
}

function isWriteTool(toolName) {
  return /write|edit|create|patch|replace|save|bash|shell|powershell|terminal/i.test(toolName);
}

function isPullRequestCreation(toolName, toolArgs) {
  if (/create[_-]?pull[_-]?request|createPullRequest/i.test(toolName)) return true;
  return /(?:^|\s)gh\s+pr\s+create(?:\s|$)/i.test(String(toolArgs?.command ?? ""));
}

function collectStrings(value, output = []) {
  if (typeof value === "string") output.push(value);
  else if (Array.isArray(value)) value.forEach((item) => collectStrings(item, output));
  else if (value && typeof value === "object") Object.values(value).forEach((item) => collectStrings(item, output));
  return output;
}

function deny(reason) {
  return { permissionDecision: "deny", permissionDecisionReason: reason };
}

function evaluateHook(input) {
  const toolName = String(input.toolName ?? "");
  const toolArgs = input.toolArgs ?? {};
  const targetPath = getTargetPath(toolArgs);
  const creatingPullRequest = isPullRequestCreation(toolName, toolArgs);

  if (isWriteTool(toolName) && !creatingPullRequest) {
    const contents = findWriteContent(toolArgs);
    if (contents.length === 0 && /write|edit|create|patch|replace|save/i.test(toolName)) {
      console.error(JSON.stringify({
        event: "preToolUse",
        executionId: input.toolCallId ?? input.sessionId ?? "unavailable",
        file: targetPath,
        findingTypes: ["uninspectable-write-content"],
        locations: [],
        result: "blocked",
      }));
      return deny(`Write blocked: proposed content could not be inspected (${targetPath}).`);
    }
    const findings = scanText(contents.join("\n"));
    console.error(JSON.stringify({
      event: "preToolUse",
      executionId: input.toolCallId ?? input.sessionId ?? "unavailable",
      file: targetPath,
      findingTypes: findings.map((finding) => finding.type),
      locations: findings.map((finding) => finding.line),
      result: findings.length ? "blocked" : "clean",
    }));
    if (findings.length) {
      const details = findings.map((finding) => `${finding.type}@${finding.line}`).join(", ");
      return deny(`Secrets scan blocked proposed content in ${targetPath}: ${details}. Secret values are not logged.`);
    }
  }

  if (creatingPullRequest) {
    const findings = scanText(JSON.stringify(toolArgs));
    if (findings.length) return deny("PR creation blocked: secret-like content was found in the proposed PR input.");
    const storyId = collectStrings(toolArgs).map(findStoryId).find(Boolean) ?? "";
    if (!storyId) return deny("PR creation blocked: title or branch must identify a Jira story and its Ship report.");
    const reportPath = path.join(process.cwd(), "docs", "reviews", `${storyId}-review.md`);
    try {
      const base = toolArgs.base ?? "origin/main";
      const diffSha = computeDiffFingerprint(base, "HEAD");
      const result = verifyReport(reportPath, { expectedStoryId: storyId, expectedDiffSha: diffSha });
      if (!result.ok) return deny(`PR creation blocked by review gate: ${result.errors.join(" ")}`);
    } catch {
      return deny("PR creation blocked: current-diff Ship report or diff evidence is unavailable.");
    }
  }

  return { permissionDecision: "allow" };
}

function runHook() {
  let input;
  try {
    input = JSON.parse(fs.readFileSync(0, "utf8"));
  } catch {
    process.stdout.write(JSON.stringify(deny("Pre-tool security hook could not parse its input; operation denied.")));
    return;
  }
  process.stdout.write(JSON.stringify(evaluateHook(input)));
}

if (require.main === module) runHook();

module.exports = { evaluateHook, scanText };
