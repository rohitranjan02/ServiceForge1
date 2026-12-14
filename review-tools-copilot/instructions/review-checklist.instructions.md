---
applyTo: ".github/agents/review-agent.agent.md,docs/reviews/**/*.md"
---

# Code Review Checklist – C2

This is the authoritative, mandatory review standard. The review agent must load this exact file before reading source code and complete every item for each review. It must inspect implementation paths directly; passing QA tests are supplementary evidence, never proof of implementation correctness.

## Result and evidence contract

For every checklist ID, the review report must include exactly one result: `Pass`, `Fail`, or `Needs Human Decision`. Each row must include the inspected evidence, a repository path and line number where applicable, and a concise explanation. Do not mark missing, stale, inaccessible, or unverifiable evidence as `Pass`. A failed mandatory check or any unresolved mandatory human decision means `No-Ship`.

Use this table shape in reports:

| Checklist ID | Checkable condition | Result | Evidence (path:line) and explanation |
|---|---|---|---|

## 1. Jira Acceptance Criteria Verification

| Checklist ID | Checkable condition |
|---|---|
| JIRA-01 | The latest Jira story was independently retrieved using an available Jira read-only MCP tool; the report records the exact story ID, retrieval time/context, and source. |
| JIRA-02 | Every current Jira acceptance criterion is listed under its exact Jira AC ID, without paraphrasing away a required condition. |
| JIRA-03 | For each AC, the reviewer identifies and inspects the actual implementation class, method, API, or execution path; a QA test alone is not sufficient. |
| JIRA-04 | For each AC, negative, boundary, and error cases required by Jira are traced to the actual implementation and identified if missing or superficial. |
| JIRA-05 | The implementation is checked against Jira business rules, description, and relevant current comments; conflicts or ambiguous requirements are marked `Needs Human Decision`. |

## 2. Code Quality Audit

| Checklist ID | Checkable condition |
|---|---|
| CODE-01 | Changed identifiers and public APIs follow conventions evidenced in the repository. |
| CODE-02 | Each changed method has a cohesive responsibility; the report cites any method that combines unrelated work. |
| CODE-03 | Changed code does not introduce unnecessary duplicate logic where an existing shared implementation applies. |
| CODE-04 | Changed files contain no newly introduced unused imports, dead code, or unreachable branches. |
| CODE-05 | New abstractions and dependencies are necessary for the approved scope and architecture. |
| CODE-06 | Error paths preserve the repository's API/error-handling conventions and do not silently turn failures into success. |
| CODE-07 | Logging in changed code does not reveal credentials, tokens, customer-sensitive data, or internal prompt content. |
| CODE-08 | Every changed file is required by the approved feature/review work; unrelated modifications are identified and justified. |

## 3. Security Review (OWASP Web and LLM application security)

| Checklist ID | Checkable condition |
|---|---|
| SEC-01 | Secrets-scan hook reported clean for this diff. |
| SEC-02 | Changed source and configuration contain no hardcoded credentials, API keys, access tokens, private keys, or password assignments. |
| SEC-03 | Changed data-access paths use safe parameterization and do not concatenate untrusted input into SQL or queries. |
| SEC-04 | Changed process execution does not pass untrusted input to a shell or executable command. |
| SEC-05 | Changed path/file handling prevents traversal and validates any deserialized or parsed untrusted data against an explicit schema. |
| SEC-06 | Sensitive operations enforce authentication and authorization on the server-side execution path. |
| SEC-07 | Sensitive data, credentials, internal identifiers, and prompts are not written to logs or exposed in errors. |
| SEC-08 | Security-sensitive defaults and transport/configuration settings are safe; dependency scan results are cited when a reliable scan is available. |
| SEC-09 | Untrusted user, ticket, note, attachment, and retrieved-document text cannot override system policy or cause prompt injection to change authorization or business decisions. |
| SEC-10 | Agent tools and permissions are limited to those required; write-capable, shell, network, or external tools are not granted without explicit need. |
| SEC-11 | No model-controlled tool operation can perform an unauthorized write, privilege escalation, or external side effect. |
| SEC-12 | LLM inputs and outputs do not disclose secrets, unrelated tenant data, private system instructions, or sensitive implementation details. |
| SEC-13 | Generated code or content is not executed or trusted without appropriate validation and authorization. |
| SEC-14 | Hook evidence is tied to the exact reviewed diff; absent, stale, simulated, or uncorrelated hook evidence is `Needs Human Decision` or `Fail`, never `Pass`. |

## 4. Compliance with Previously Committed Rules

| Checklist ID | Checkable condition |
|---|---|
| RULE-01 | Applicable root and tool-specific agent instructions are identified and followed; cite each applicable instruction path. |
| RULE-02 | Applicable committed feature rules and guardrails are identified and followed; cite each relevant path or explain why none applies. |
| RULE-03 | The implementation follows existing execution/pipeline ordering and does not bypass required agents or human checkpoints. |
| RULE-04 | Approved architecture decisions and data-model constraints are followed; no unapproved persistence, service, or external integration is introduced. |
| RULE-05 | Required tests and validation artifacts are present and their results are accurately represented; missing evidence is not reported as passing. |

## 5. Design and Architecture Alignment

| Checklist ID | Checkable condition |
|---|---|
| ARCH-01 | The implementation matches the current approved feature requirements and design; unresolved or unavailable design inputs are `Needs Human Decision`. |
| ARCH-02 | Actual component responsibilities and boundaries match the established application architecture. |
| ARCH-03 | No architecture drift, unapproved language/framework/transport, or unnecessary dependency is introduced. |
| ARCH-04 | Required integrations are wired through the approved path and cannot be bypassed by success in another stage. |
| ARCH-05 | Scope is limited to the approved feature; additions and unrelated changes are explicitly justified. |
| ARCH-06 | Prior-session decisions and relevant design artifacts are checked for conflict and cited by path. |

## Mandatory report and ship decision

The report must contain all five review areas, one result for every applicable checklist ID, evidence, and a final `Ship` or `No-Ship` recommendation. List the exact Jira AC IDs; do not manufacture IDs when Jira cannot be reached. A report cannot recommend `Ship` if Jira requirements were not independently retrieved, a mandatory checklist item failed or remains unresolved, or the exact-diff hook evidence is missing or stale.
