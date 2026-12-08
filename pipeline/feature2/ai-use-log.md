# Feature 2 AI Use Log

| Tool | Purpose | Output Generated | Human Review Required |
|---|---|---|---|
| Repository file search/read tools | Discover the reservation design, requirements, implementation, and existing tests | Confirmed artifact inventory and documented scope blockers in `test-plan.md` | Yes — approve reservation contracts/acceptance criteria before writing reservation tests. |
| Maven test command | Execute the existing backend test suite without changing production behavior | Raw output in `test-run-output.txt`; 21 executed, 13 passed, 7 failed, 1 errored | Yes — Feature 1 owner should review the scheduling failures; no Feature 2 coverage is claimed. |
| File editing tools | Produce QA planning, agent instructions, CI integration, validation evidence, and activity logs | `test-plan.md`, `.claude/agents/qa-agent.md`, `.github/workflows/feature2-qa.yml`, `validation-report.md`, `time-log.md`, `ai-use-log.md` | Yes — review before merge, especially the blocked reservation contract and CI workflow. |

## C2 Homework — The Review Layer (ServiceForge adaptation)

### Objective and source limitations

The requested `ai-native-engineer-training` checkout was not present. The user explicitly selected adapting the task to this ServiceForge checkout (`rohitranjan02/AI-Presentation`). Repository inspection found no Jira MCP configuration/tool, no current Feature 2 Jira key/story, and no Parts Reservation implementation or canonical reservation feature specification. `copilot` was not installed (`Get-Command copilot` returned `COPILOT_CLI_NOT_FOUND`). No Jira acceptance criteria, live Jira retrieval, native Copilot hook invocation, or autonomous review-agent run is claimed.

The official GitHub Copilot documentation was consulted for [repository hooks](https://docs.github.com/copilot/concepts/agents/hooks), [the hook reference](https://docs.github.com/en/copilot/reference/hooks-reference), [custom-agent configuration](https://docs.github.com/en/copilot/reference/custom-agents-configuration), and [path-specific instructions](https://docs.github.com/en/copilot/how-tos/copilot-in-your-ide/customize-copilot/configure-custom-instructions/add-repository-instructions-in-your-ide). It documents `.github/hooks/*.json`, `preToolUse`, and `permissionDecision: "deny"`. The repository hook is configured to that format; host runtime execution is unavailable here.

### Gap analysis

| Area | Existing | Missing | C2 change and integration |
|---|---|---|---|
| Review guidance | Existing BA/developer/tester roles, C1 Feature 2 planning and QA evidence | Authoritative five-area reviewer checklist and independent reviewer | Added the scoped checklist and a read-only review-agent profile that must load it first and stop if Jira is unavailable. |
| Pipeline | Existing QA workflow and orchestration | Mandatory post-QA review stage with fail-closed Ship gate | Explicit review invocation follows QA; CI validates the current-diff report before PR progression. |
| Security hook | No Copilot hook config or secrets evidence | Pre-tool write scan and deny behavior | Added documented `preToolUse` handler/config; actual host invocation remains unverified. |
| Feature 2 source of truth | C1 planning artifacts | Current Jira story, canonical reservation spec/API, and reservation implementation | No reservation acceptance criteria or production code were invented; the review remains blocked. |

### Tools and outputs

| Tool/agent | Purpose | Output | Review/limitation |
|---|---|---|---|
| Repository read/search and Git inspection | Verify checkout, current pipeline, Feature 2 artifacts, Jira configuration, and pre-existing worktree | Gap analysis; C1 artifacts and lack of reservation implementation/Jira integration confirmed | Human selected adapting to ServiceForge; unrelated pre-existing untracked files were left untouched. |
| Jira MCP | Independently retrieve Feature 2 story and current criteria | Not available; no Jira MCP tool/configuration exists in this environment/repository | Blocked. No Jira story ID, AC IDs, or requirements were invented. |
| GitHub Copilot CLI | Run native hooks and invoke custom review agent | Not available (`copilot` executable not found) | Native hook and agent execution remain unverified. |
| GitHub documentation search/fetch | Verify actual hook, custom-agent, and instruction-file formats | Official hook event/deny contract and frontmatter conventions used | Documented format does not prove that the local host loaded or invoked the hook. |
| Node.js `node --test scripts/review-stage.test.cjs` | Validate review-report gate, mandatory stage wiring, permissions, and hook handler | 12 tests passed, including diff-bound Ship, fail-closed synthetic violation, and fake credential write | Unit/handler contract tests only; not a native Copilot session. |
| Node.js hook child-process test | Supply a generated, nonfunctional fake password to `pre-tool-use.cjs` | Denied with finding type/location; target file absent; value not logged | Evidence: `docs/reviews/evidence/hook-test-evidence.md`; native runtime is BLOCKED. |
| Review-gate test fixture | Check five planted failures: missing negative case, unrelated file, fake credential, missing authorization, and architecture violation | `JIRA-04`, `CODE-08`, `SEC-02`, `SEC-06`, and `ARCH-03`: `Fail`; `No-Ship`; progression rejected | Evidence: `docs/reviews/evidence/planted-violation-test-evidence.md`; no vulnerable source file or credential was persisted. |
| Local secret-pattern scan | Scan 15 C2 source/config/documentation and report files after implementation | Zero findings | Supplementary static scan only; not a native hook run and not current-diff hook evidence. |
| Maven | Existing backend regression suite (rerun during C2) | 21 tests: 13 passed, 7 failed, 1 errored (existing scheduling tests); local duration 36.68 seconds | No backend implementation was changed. Current rerun output is in the host temporary directory; the prior C1 raw run remains at `pipeline/feature2/test-run-output.txt`. |

### Files created or modified

- Updated: `AGENTS.md`, `.github/copilot-instructions.md`, `.github/agents/orchestrator.agent.md`, `pipeline/orchestration.md`, `.github/workflows/feature2-qa.yml`, and this AI-use log.
- Created: `.github/instructions/review-checklist.instructions.md`, `.github/agents/review-agent.agent.md`, `.github/hooks/security.json`, `.github/hooks/pre-tool-use.cjs`, `scripts/review-gate.cjs`, `scripts/review-stage.test.cjs`, `docs/reviews/UNASSIGNED-review.md`, and evidence reports under `docs/reviews/evidence/`.
- No Feature 2 production code, credential, or persisted vulnerable fixture was added.

### Review execution status

The configured review agent requires the checklist first, has read/search and read-only GitHub tools only, and stops if Jira or current diff evidence is unavailable. The orchestrator invokes it after QA. A local `UNASSIGNED-review.md` records the blocked review because no Jira key is available; it is not represented as a report for a real Jira story. The CI and pre-tool gates reject missing Jira/story/report/diff evidence and any `No-Ship` or unresolved checklist result.

### Required reflections

**1. What did the review agent catch that the qa-agent structurally could not?**
An independent Jira-to-source trace and ship-readiness review can identify missing authorization, scope drift, unsafe permissions, or unsupported requirements even when tests pass. The configured review agent was not executable here, so no finding is attributed to an actual autonomous review-agent run. The deterministic gate separately proved it rejects a synthetic missing-authorization finding.

**2. If the review agent caught nothing on the first clean run, is the code clean, or is the checklist too soft?**
There was no autonomous clean review run, so “no findings” cannot be treated as cleanliness or checklist quality. The controlled `SEC-06` fixture showed the gate changes the result to `Fail`/`No-Ship`, but does not demonstrate LLM discovery. Native agent evaluation remains pending Copilot runtime and Jira access.

**3. Which acceptance criterion came closest to being satisfied only superficially?**
This cannot be answered responsibly: no current Jira story or acceptance criteria were retrieved, and the repository has no Parts Reservation implementation. The C1 test-plan labels are explicitly non-normative planning slots, so none was promoted to a Jira AC.

### Human decisions / remaining limitations

- Provide/configure a read-only Jira MCP integration and identify the current Feature 2 story.
- Run the repository hook and custom review agent in a supported Copilot CLI/cloud-agent host, then preserve genuine execution evidence tied to the reviewed diff.
- Review the existing Maven test failures under Feature 1 ownership; do not treat them as Parts Reservation evidence.
- The final review remains `No-Ship` until these mandatory sources/evidence exist.
