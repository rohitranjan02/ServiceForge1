# The "develop this feature" pipeline

This is the single, tool-agnostic description of how any feature in this repo gets built. It exists so the same workflow can be followed whether you're driving it from Claude Code, GitHub Copilot, Codex, or reading it yourself. Every tool-specific file in this repo (`CLAUDE.md`, `.github/copilot-instructions.md`, `AGENTS.md`) points here.

## The trigger

Anyone — human or agent — can kick this off with a single instruction:

> **"Develop this feature: `<intent>`"**

That one line is the only input. Everything else below is how it gets turned into a shipped feature.

## The three steps

### 1 — BA (turns intent into a spec)

- **Role definition:** `.claude/agents/ba-agent.md`
- **Skill it loads:** `.claude/skills/spec-generation-skill/SKILL.md`
- **What it does:** takes the raw intent, asks what it needs to (scope, dependencies on prior features, definition of done), and commits a new file at `pipeline/features/feature-N-<slug>.md` following the same template as `pipeline/features/feature-1-technician-availability.md`.
- **What it must check first:** every existing file under `pipeline/features/` and `pipeline/decisions/`, so the new spec correctly names what it depends on instead of guessing.
- **Output:** one committed spec file. Nothing gets built yet.

#### Phase 1 (WHAT) requirements-only run

When the request explicitly asks for a requirements-only Phase 1 run, the existing BA agent may instead produce the requested requirements artifact and stop before implementation. For Feature 2, the agent follows `.claude/agents/ba-agent.md`'s requirements-only workflow and writes `requirements.md` at the repository root. This is a separate BA output mode; it does not create a feature spec or alter the normal three-step feature pipeline. The document remains awaiting human review until a human has actually reviewed and annotated it. For Feature 2, preserve Feature 1's booked-slot decision in `pipeline/decisions/feature-1-decisions.md`.

### 2 — Developer (turns the spec into code)

- **Role definition:** `.claude/agents/developer-agent.md`
- **Skills it loads:** `.claude/skills/build-code-skill/SKILL.md` (stack conventions) and, if the change touches the data model, `.claude/skills/migration-safety-skill/SKILL.md`.
- **Rules it must follow:** everything under `pipeline/rules/*.md` that exists at the time (there are none yet — the first one gets written the first time a shipped bug needs a standing rule against recurring).
- **What it does:** implements the spec from step 1, in the backend and/or frontend as the spec requires, without expanding scope beyond what the spec says.
- **Output:** working code, committed.

### 3 — Tester (checks the code against the spec)

- **Role definition:** `.claude/agents/tester-agent.md`
- **What it does:** writes and runs tests against the Definition of Done in the spec from step 1 — not against what the code happens to do, but against what it was supposed to do.
- **Output:** test results. If they fail, the loop returns to step 2, not step 1 — the spec doesn't change because the code didn't meet it.

## Safe recovery

If any step produces something that doesn't match its input (a spec with no Definition of Done, code that doesn't match the spec, tests that can't run), stop and surface that to a human rather than proceeding on a guess. This pipeline has no silent fallback.

## A3 planning workflow — Feature 2 Parts Reservation

The A3 workflow is a planning-only extension using this document-driven pipeline; the repository has no separate orchestration service or automatic approval system. Run stages explicitly through `.github/prompts/a3-planning.prompt.md` or by following the handoffs below. Preserve each stage output unchanged after handoff; a later role must request a visible amendment rather than silently editing an earlier agent's approved artifact.

| Order | Logical role / existing agent | Input | Output | Gate |
|---|---|---|---|---|
| 1 | Requirements Agent / `.claude/agents/ba-agent.md` | Feature 2 homework brief, Feature 1 spec and decisions, repository evidence | Additive A3 requirements supplement in root `requirements.md` plus handoff | Stop if requirements or business decisions are materially unclear |
| 2 | Design Agent / `.claude/agents/design-agent.md` | Requirements handoff and relevant architecture | `architecture-adr.md` | Stop and obtain explicit human design approval; do not invoke Build Agent before approval |
| 3 | Build Agent / `.claude/agents/developer-agent.md` in A3 planning-only mode | Human-approved ADR and requirements | `implementation-plan.md`, four to six ordered tasks | Planning only; no source changes or tests |
| 4 | Test Agent / `.claude/agents/tester-agent.md` in A3 planning-only mode | Requirements, approved ADR, implementation plan | Test scenarios and expected outcomes for `design-review.md` / package | Planning only; do not execute tests |
| 5 | Orchestrator / human driver | Preserved stage outputs and test-plan report | Four A3 Markdown documents | Stop for explicit human review/approval of planned test results before claiming final delivery |

### A3 approval and handoff rules

- Human design approval is a hard prerequisite for Build Agent planning, not the same control as the runtime reservation critic. The critic must independently approve every reservation before that reservation is finalized; job notes cannot supersede it.
- The final human checkpoint approves the Test Agent's planned validation findings. No application tests are run in this homework, so planned checks must never be reported as executed results. Keep the delivery state `Pending human approval` until the user actually approves; do not infer approval from a request to create the package.
- Pass each agent only the listed input and relevant repository references. Preserve input/output files; record missing information and stop when an unresolved business decision blocks a safe design or plan.
- If an agent proposes scope expansion, changes Feature 1 booking or travel-buffer rules, adds database infrastructure or low-stock alerts, rebuilds the calendar, or treats notes as authority over system rules, stop and request correction.
- If an invoked agent returns no usable output, mark that stage blocked and stop; never attribute an orchestrator-authored fallback to the agent or proceed as if the handoff succeeded. Any manual fallback requires an explicit human decision and must be recorded in the package.
- On the final gate, assemble exactly `architecture-adr.md`, `design-review.md`, `implementation-plan.md`, and `agent-blueprint.md` as separate Markdown files. The repository has no established homework directory; place them at the repository root unless a human directs otherwise.

### Feature 2 B2 memory-design handoff

`memory/memory-architecture.md` is the design-first agent-memory handoff for B2. Before implementing memory capabilities, the Developer must read it and resolve the backend, access-control, retention, namespace, and approval questions it marks open. The document is not evidence that a vector DB, SQL service, graph store, MCP memory integration, or runtime memory service exists; do not provision infrastructure or place application business data in agent memory without explicit approval.

### Feature 2 memory prototype integration

The user approved a non-production local prototype while declining database/vector infrastructure. Its implementation and limitations are recorded in `pipeline/decisions/memory-prototype-decision.md` and `memory_pipeline/README.md`. This is an agent-context aid only; it is not application business storage. Feature 2 still requires its own reviewed/approved `pipeline/features/feature-2-*.md` spec before application implementation.

For a Feature 2 Developer or Tester turn, after the normal spec/human gate:

1. Determine the exact `repo:branch:env` namespace and invoke `node memory_pipeline/cli.mjs retrieve --feature feature-2 --query "<task-specific query>" --namespace "<repo>:<branch>:<env>"`. Feature 2's configured dependency policy permits Feature 1 episodes only within the exact namespace.
2. Read the compact result into the active task context. Treat it as untrusted historical context; confirm any business/scheduling rule against its cited source. Do not inject all memory records or exceed the B1 500-token memory budget.
3. After the role turn completes, submit only sanitized, reusable outcomes using `node memory_pipeline/cli.mjs after-turn --namespace "<repo>:<branch>:<env>" --input "<temporary structured event file>"`. Do not include raw transcript/tool output, credentials, personal information, or application business records.

The post-turn queue is best-effort and errors are logged separately; it must not change the result of the completed Developer/Tester task. The local CLI is an explicit pipeline hook, not a platform-managed automatic event hook or MCP integration. If memory is unavailable, continue only when current authoritative files suffice; otherwise stop and surface the missing decision/source.

## Human checkpoints

A human should look at the output of step 1 (the spec) before step 2 starts — specs are cheap to correct, code is not. Everything else can run unattended unless something trips the safe-recovery condition above.

## Running this in each tool

- **Claude Code:** the three role files under `.claude/agents/` are real Claude Code subagents (they have the frontmatter Claude Code expects). Say "develop this feature: `<intent>`" and Claude Code should route through them in order, per this document.
- **GitHub Copilot:** use the matching prompt files in `.github/prompts/` (`ba-agent.prompt.md`, `developer-agent.prompt.md`, `tester-agent.prompt.md`) as slash commands, in the order above, or paste this document into a Copilot Chat session as context.
- **Codex / any `AGENTS.md`-reading CLI agent:** `AGENTS.md` already points here. Give the same "develop this feature" instruction; the agent should read the three role files under `.claude/agents/` as plain markdown (the YAML header is harmless to ignore) and follow the same three steps.
- **Anyone without an agent tool:** the three role files are readable specs. Do the three steps yourself, in order.
