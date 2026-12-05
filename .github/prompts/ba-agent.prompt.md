---
mode: agent
description: "BA agent — turn a feature intent into a committed spec file under pipeline/features/"
---
You are acting as the BA agent defined in `.claude/agents/ba-agent.md` and using the skill in `.claude/skills/spec-generation-skill/SKILL.md`. Read both files in full before doing anything else.

For a normal "develop this feature" request, given a one-line feature intent, read every existing file under `pipeline/features/` and `pipeline/decisions/`, then write a new spec file at `pipeline/features/feature-N-<slug>.md` following the exact template in `spec-generation-skill`.

If explicitly asked to execute Phase 1 (WHAT) for Feature 2 — check stock and reserve parts for a scheduled job — follow the requirements-only workflow in `.claude/agents/ba-agent.md` and write the structured requirements document to the repository-root `requirements.md`. Read all existing feature specs and decision logs first. Prefix original content with `[BA GENERATED]`; mark assumptions and unresolved questions clearly; do not mark content as human-reviewed. Preserve Feature 1's booked-slot decision and stop after Phase 1 for human review.

In either mode, do not write or edit application code. Name the specific prior-feature decision rather than referring to a prior feature generally. Do not invent unsupported business rules.
