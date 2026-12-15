# The "develop this feature" pipeline

This is the single, tool-agnostic description of how any feature in this repo gets built. It exists so the same workflow can be followed whether you're driving it from Claude Code, GitHub Copilot, Codex, or reading it yourself. Every tool-specific file in this repo (`CLAUDE.md`, `.github/copilot-instructions.md`, `AGENTS.md`) points here.

## The trigger

Anyone — human or agent — can kick this off with a single instruction:

> **"Develop this feature: `<intent>`"**

That one line is the only input. Everything else below is how it gets turned into a shipped feature.

## The delivery pipeline
## Memory Integration (ALWAYS FIRST)

**Before any step begins, load memory:**

1. Read `memory/MEMORY.md` (index of all memory files)
2. Load `memory/project_overview.md` — tech stack, structure, running instructions
3. Load `memory/architecture_decisions.md` — applicable patterns & constraints
4. Load `memory/implementation_status.md` — what's done, what's planned, blockers
5. Load `memory/feature_pipeline.md` — how this workflow operates
6. Load `memory/user_preferences.md` — communication style, approval process
7. Load relevant prior feature decisions (e.g., `memory/parts_feature_decisions.md`)

**Why:** Each feature builds on past decisions. Memory prevents repeating mistakes, ensures consistency, documents constraints.

**After each phase completes, write to memory:**
- **After BA:** No memory write (spec goes to `pipeline/features/`, not memory)
- **After Developer:** Write `pipeline/decisions/feature-N-decisions.md` with all choices made, why, and what future features must know
- **After Tester:** Update `memory/implementation_status.md` to mark feature complete, update `memory/MEMORY.md` index

## The feature steps

### 1 — BA (turns intent into a spec)

- **Role definition:** `.claude/agents/ba-agent.md`
- **Skill it loads:** `.claude/skills/spec-generation-skill/SKILL.md`
- **What it does:** takes the raw intent, asks what it needs to (scope, dependencies on prior features, definition of done), and commits a new file at `pipeline/features/feature-N-<slug>.md` following the same template as `pipeline/features/feature-1-technician-availability.md`.
- **What it must check first:** every existing file under `pipeline/features/` and `pipeline/decisions/`, so the new spec correctly names what it depends on instead of guessing.
- **Output:** one committed spec file. Nothing gets built yet.

### 2 — Design and Design Review

- **Design input:** the approved feature spec, existing architecture, and prior decisions.
- **Design output:** the smallest necessary solution design/ADR, including unresolved decisions and implementation boundaries. Reuse an existing design artifact when one already covers the work.
- **Design Review:** an explicit human checkpoint before implementation. Do not proceed when scope, contracts, or architectural decisions remain ambiguous.
- These checkpoints use the repository's existing specification/design documents; they do not replace or silently skip a role in the BA/Developer/Tester flow.

### 3 — Developer (turns the spec into code)

- **Role definition:** `.claude/agents/developer-agent.md`
- **Skills it loads:** `.claude/skills/build-code-skill/SKILL.md` (stack conventions) and, if the change touches the data model, `.claude/skills/migration-safety-skill/SKILL.md`.
- **Rules it must follow:** everything under `pipeline/rules/*.md` that exists at the time (there are none yet — the first one gets written the first time a shipped bug needs a standing rule against recurring).
- **What it does:** implements the spec from step 1, in the backend and/or frontend as the spec requires, without expanding scope beyond what the spec says.
- **Output:** working code, committed.

### 4 — Tester / QA (checks the code against the spec)

- **Role definition:** `.claude/agents/tester-agent.md`
- **What it does:** writes and runs tests against the Definition of Done in the spec from step 1 — not against what the code happens to do, but against what it was supposed to do.
- **Output:** test results. If they fail, the loop returns to step 2, not step 1 — the spec doesn't change because the code didn't meet it.

### 5 — Code Review (independent ship gate)

- **Role definition:** `.github/agents/review-agent.agent.md`
- **Authoritative standard:** `.github/instructions/review-checklist.instructions.md`
- **Order:** after QA and before the PR stage. The orchestrator explicitly invokes the review agent; QA passing never bypasses review.
- **Inputs:** the current feature diff, QA evidence, applicable committed rules/designs, and freshly retrieved Jira story details from a read-only Jira MCP integration.
- **Output:** a complete evidence-based `Ship | No-Ship` report at `docs/reviews/[exact-story-id]-review.md`. The review agent itself is read-only and returns report content to the orchestrator to persist.
- **Gate:** only `Ship` with all mandatory checklist items passing and current-diff hook evidence permits the PR stage. `No-Ship`, missing evidence, or `Needs Human Decision` blocks progression. Jira access unavailable means the review is blocked, not that requirements are inferred.
- **Automation:** `feature2-qa.yml` runs tests and validation first, then validates the review report on pull requests. The Copilot `preToolUse` hook blocks PR-creation tool calls unless a matching report passes. The CI gate protects merge progression; the pre-tool hook is the earlier PR-creation control.

### 6 — PR (only after Ship)

- Create or progress a pull request only after the independent review returns `Ship`.
- The Copilot pre-tool hook blocks supported PR-creation tool calls without an exact-story, current-diff Ship report. The CI gate also blocks merge when QA or review fails.
- `No-Ship`, missing evidence, or `Needs Human Decision` is a hard stop; resolve it through the appropriate owner and repeat QA/review.

### 4 — QA and independent review (prove and decide whether it should ship)

- **QA role:** the C1 `qa-agent` generates and runs repository-native tests from the approved test plan. QA success is evidence only; it does not authorize shipping.
- **Review role:** `.github/agents/review-agent.agent.md`
- **Mandatory checklist:** `.github/instructions/review-checklist.instructions.md`
- **Invocation:** after QA completes, the orchestrator explicitly invokes `review-agent`. Do not auto-delegate or skip this stage.
- **Read-only contract:** the review agent may read/search and use the Jira read-only MCP tool. It may not edit, write, commit, push, create PRs, or modify Jira.
- **Report:** `docs/reviews/[exact-Jira-story-id]-review.md`
- **Ship gate:** only a structurally valid report with `Ship`, current Jira evidence, all checklist items `Pass`, and exact-diff secrets-hook evidence permits PR creation. `No-Ship`, missing evidence, or `Needs Human Decision` blocks the PR stage.
- **Jira fail-close:** if Jira cannot be reached or the exact story ID cannot be retrieved, the reviewer returns `No-Ship`; it must not infer Jira requirements.

## A separate entry point — fixing an already-diagnosed bug

Not every change starts from "develop this feature." When a bug has already been diagnosed and committed as a rule file under `pipeline/*/rules/*.md` (constraint, root cause, verification criteria — see `pipeline/feature2/rules/no-overlap-booking.md` for the shape), the trigger is instead:

> **"Implement the fix described in `<rule-file-path>`"**

- **Role definition:** `.claude/agents/bug-fix-agent.md`
- **Skill it loads:** `.claude/skills/bug-fix-skill/SKILL.md` (and `build-code-skill` / `migration-safety-skill` as needed)
- **What it does:** this agent is self-contained — it writes the code fix *and* writes and runs its own tests against the rule's Verification criteria. It does not call, and is not called by, the BA/Developer/Tester pipeline above.
- **Output:** a verified code fix, its own tests, and an updated "Artifacts this rule touches" section on the rule file. The PR stage still requires the mandatory independent code-review Ship gate.


## Safe recovery

If any step produces something that doesn't match its input (a spec with no Definition of Done, code that doesn't match the spec, tests that can't run), stop and surface that to a human rather than proceeding on a guess. This pipeline has no silent fallback.

## Copilot actual usage reporting

The host-side runner at `scripts/copilot-pipeline-runner.cjs` executes configured agent phases through Copilot CLI, supplies `--usage-output-file` to each phase, submits actual usage to the Java support API, and writes `output/copilot-agent-usage-report.md` after all phases complete.

Run it with:

```bash
node scripts/copilot-pipeline-runner.cjs --config pipeline/copilot-agent-phases.json --output output/copilot-agent-usage-report.md
```

The runner requires `SERVICEFORGE_SUPPORT_TENANT_API_KEY` and uses `SERVICEFORGE_SUPPORT_API_BASE_URL` when set. It never commits credentials or generated usage/report files. A phase failure is recorded and the runner still creates the final report.
## Human checkpoints

A human should look at the output of step 1 (the spec) before step 2 starts — specs are cheap to correct, code is not. Everything else can run unattended unless something trips the safe-recovery condition above.

## Running this in each tool

- **Claude Code:** the three role files under `.claude/agents/` are real Claude Code subagents (they have the frontmatter Claude Code expects). Say "develop this feature: `<intent>`" and Claude Code should route through them in order, per this document.
- **GitHub Copilot:** use the matching prompt files in `.github/prompts/` (`ba-agent.prompt.md`, `developer-agent.prompt.md`, `tester-agent.prompt.md`) as slash commands, then explicitly invoke `.github/agents/review-agent.agent.md` after QA and before PR.
- **Codex / any `AGENTS.md`-reading CLI agent:** `AGENTS.md` already points here. Give the same "develop this feature" instruction; the agent should read the three role files under `.claude/agents/` as plain markdown (the YAML header is harmless to ignore) and follow the same three steps.
- **Anyone without an agent tool:** the three role files are readable specs. Do the three steps yourself, in order.
