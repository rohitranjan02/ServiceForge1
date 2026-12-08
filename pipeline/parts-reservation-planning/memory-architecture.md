# Memory Architecture - Feature 2 Parts Reservation

## 1. Purpose

Provide B2 with a small, feature-scoped memory design for Parts Reservation. Retrieve only validated context needed for the current task; keep durable facts in their existing authoritative documents and avoid copying broad repository state into the agent context.

## 2. Memory Taxonomy

### Semantic Memory

Store reusable Parts Reservation requirements, business rules, API contracts, domain terminology, and repository conventions. Include only validated rules, such as atomic stock changes, reservation status and idempotency decisions, input constraints, and documented error mappings when approved for this feature.

**Sources:** `.github/copilot-instructions.md`, relevant existing architecture documents, and the approved reservation feature specification. Use only reservation-relevant material. The existing `pipeline/feature2/requirements.md` describes technician part issue/return and explicitly excludes job association; do not treat it as the reservation contract.

### Procedural Memory

Store references to existing agent skills and instructions, MCP procedures and definitions, validation sequences, and reservation execution steps. Reference their authoritative files rather than duplicating workflow instructions or creating another workflow.

### Episodic Memory

Store validated, reusable outcomes of previous bug fixes, reservation implementation learnings, and architecture decision records. Use the agent runtime's existing vector database, scoped with the namespaces below; do not provision new infrastructure. Do not store raw execution traces.

### Working Memory

Hold only current task context, active branch, user request, and current file edits. Retain for the session only; do not persist it as durable memory.

## 3. Namespace Strategy

Use these namespace dimensions together:

```text
repo:{repository}
feature:parts-reservation
branch:{branch-name}
```

Scope every memory item to the current repository and `feature:parts-reservation`; attach the active branch for branch-specific context. Read the current branch namespace first, then fall back to the repository namespace, keeping the feature filter on both reads. Do not retrieve memory from other features. Write temporary branch-specific learnings to the branch namespace and validated, reusable reservation facts to the repository namespace.

## 4. Retain / Discard Policy

**Retain:** validated, reusable parts-reservation business rules and logic; relevant domain models; architecture decisions; reservation workflow; validation rules; API contracts; and established error-handling patterns. Preserve authoritative source links.

**Discard:** raw stdout/log output, temporary debugging output, agent chatter, intermediate reasoning, build noise, and non-actionable test noise. Keep durable source material in its existing repository documents rather than copying full documents into memory.

## 5. Storage Backend Selection

| Memory type | Storage |
|---|---|
| Semantic | Existing Markdown documentation |
| Procedural | Existing agent instructions and MCP definitions |
| Episodic | Existing agent-runtime vector database when configured; otherwise the minimal repository `memory_store.json` |
| Working | Runtime context window; session-scoped |

Prefer the configured agent-runtime vector database when one is already available. This repository has no configured vector store, so the Feature 2 agent path uses `pipeline/parts-reservation-planning/memory_store.json` as the minimal file-backed store; do not add infrastructure, scripts, or services. The JSON file contains only validated, reusable memory records and provenance metadata.

## 6. Read / Write Policy

At the end of the existing Feature 2 Developer turn, best-effort persist validated, reusable information and preserve links to authoritative sources. Store episodic entries only when they capture a reusable outcome; do not persist transient task state, intermediate reasoning, or raw execution data as durable memory. Persistence failure must not fail the feature workflow.

Before Feature 2 implementation in the existing Developer stage, read branch namespace first and repository namespace second. Restrict both reads to Parts Reservation and the current task. Never retrieve cross-feature memory. Summarize selected memories into the active task context under the token ceiling. Use the existing agent instructions and JSON store; do not create another execution path.

## 7. JIT Retrieval

Retrieve only information required for the current Parts Reservation task. Filter to exact repository and feature namespace, preferring the active branch and then the repository-level fallback; exclude all other feature namespaces before ranking. Rank by feature relevance first and recency second. Summarize and deduplicate before injection; include only actionable facts and source references. Keep the complete memory injection within the **500-token hard ceiling** to reduce context pollution and prevent context rot. Omit irrelevant or redundant results rather than broadening retrieval to fill the budget.

## 8. Token Budget

Limit all feature memory injected into the working context to **500 tokens maximum**, including JIT summaries. The existing agent stage applies a conservative UTF-8 byte ceiling of 500 bytes to the final concise summary as a tokenizer-independent upper bound. Allocate within this ceiling in priority order:

1. Current task
2. Business rules
3. Architecture decisions
4. Historical fixes

If the limit is reached, retain higher-priority items and drop lower-priority items.

## 9. Implementation Notes

- Preserve the current repository workflow and file ownership.
- This document defines design only; it requires no additional execution.
- Do not add infrastructure, workflows, scripts, executables, pipelines, or manual steps.
- Keep implementation minimal and follow existing repository conventions.

## Implementation Audit

### Design vs Build Review

The repository's Feature 2 execution path is defined by Markdown instructions and agent prompts in `pipeline/orchestration.md`, `.claude/agents/`, and `.github/prompts/`. No executable memory pipeline, post-turn hook, memory store, or configured vector-store integration exists. The memory design specifies desired behavior but does not itself implement runtime persistence or retrieval.

### Pass / Fail Matrix

| Requirement | Status | Evidence |
|---|---|---|
| Existing workflow unchanged; no new execution step | PASS | Existing orchestration remains unchanged. |
| Retain/discard policy defined | PASS | This document defines reusable memory and excluded transient data. Runtime enforcement is not present. |
| Write path and non-blocking post-turn persistence implemented | GAP | No existing post-turn hook or executable pipeline node is available to extend. |
| Memory store integration and provenance metadata implemented | GAP | No configured store exists; `sourceTask`, `timestamp`, `typeTag`, and `status` cannot be persisted under the existing-files-only constraint. |
| JIT read path and active prompt injection implemented | GAP | No existing runtime retrieval/injection node or vector-store client exists. |
| Namespace and cross-feature isolation enforced | GAP | Namespace format and read policy are designed here but have no executable enforcement. |
| Relevance/recency ranking implemented | GAP | No ranking service exists in the current execution path. |
| 500-token injection ceiling enforced | GAP | The limit is specified but there is no runtime token-budget component. |
| Feature 1-to-Feature 2 round trip demonstrated | GAP | There is no executable store/read path, so persistence, retrieval, isolation, and injection cannot be proven. |

### Gap Analysis

The design-only artifact is complete, but implementation is blocked by the absence of an existing executable memory hook/store. Adding a JSON store, audit-report file, runtime code, or a new pipeline step would violate the selected existing-files-only and unchanged-workflow constraints. No memory was persisted and no cross-feature round trip was attempted.

### Validation Result

**GAP** — design policy and workflow preservation pass; write, read, ranking, namespace enforcement, token enforcement, provenance storage, and demonstration are not implemented or verifiable in the current repository execution path.
