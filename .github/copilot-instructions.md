# Copilot instructions — ServiceForge

Read `AGENTS.md` at the repo root first — it is the tool-agnostic entry point every tool in this repo shares. This file only adds Copilot-specific pointers.

## The pipeline

Any "develop this feature: `<intent>`" request must go through the three-step pipeline in `pipeline/orchestration.md` (BA → Developer → Tester). Do not jump straight to writing code for a new feature.

## Bug fixes

For bug-fixing tasks, use the standing `bugfix` agent in `.claude/agents/bugfix-agent.md`. Investigate and reproduce the defect before changing code, follow existing architecture, and make the smallest safe fix. For scheduling conflicts, load `.claude/skills/bug-investigation/SKILL.md` and `.claude/skills/overlap-booking/SKILL.md`. Present production diffs and test results for human review; do not automatically accept or commit them.

The runnable Fix the Bug, Twice kata is `.github/prompts/fix-the-bug-twice.prompt.md`.

The A3 Feature 2 planning-only workflow is defined in `pipeline/orchestration.md` and entered through `.github/prompts/a3-planning.prompt.md`. Follow its human approval gates; Build and Test roles must remain planning-only for this homework.

The Feature 2 agent memory design for B2 is `memory/memory-architecture.md`. Treat it as a design artifact, not an implemented service: do not add memory infrastructure or store application inventory/reservation data in agent memory without explicit approval.

The approved local prototype is in `memory_pipeline/`; its backend selection and limitations are recorded in `pipeline/decisions/memory-prototype-decision.md`. It uses a local JSON demonstration store, not production persistence or a vector database. For Feature 2 implementation tasks only, the Developer and Tester roles must use the JIT retrieval and post-turn procedure in `memory_pipeline/README.md`. Feature 2 still requires its own approved spec before implementation.

## Role definitions

The BA, Developer, and Tester roles are defined in full under `.claude/agents/*.md`. They were written in Claude Code's subagent format (a small YAML header, then the role body) but the content is plain markdown — read and follow them the same way you'd follow any instruction file. Reusable slash-command versions of the same three roles are in `.github/prompts/` if you'd rather invoke them that way.

## Skills

Load `.claude/skills/build-code-skill/SKILL.md` before writing backend or frontend code — it has the package layout, DI style, REST conventions, and Angular conventions this repo expects. `.claude/skills/spec-generation-skill/SKILL.md` and `.claude/skills/migration-safety-skill/SKILL.md` apply to the BA role and to data-model changes respectively.

## Conventions to always respect

- No real database — mock/in-memory data only (`MockDataStore` on the backend).
- Constructor injection only on the backend; no HTTP calls inside Angular components, always through a service.
- Every feature has exactly one spec file under `pipeline/features/`, never merged with another feature's spec.
