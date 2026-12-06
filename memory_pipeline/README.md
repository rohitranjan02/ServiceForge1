# Local Agent Memory Pipeline Prototype

**Status:** non-production demonstration only. The user selected no database/vector infrastructure. This is separate from application runtime data and must never contain parts, inventory, reservations, job notes, customer/technician personal information, credentials, or raw conversation/tool logs.

## What exists

- `memory-pipeline.mjs`: explicit retain/discard validation, provenance, idempotent writes, strict namespace filtering, local ranking, compact prompt rendering, token budget checks, detail-on-demand, update/discard/delete, and Feature 1 source extraction.
- `store.mjs`: a local JSON file store with atomic replacement, a short-lived exclusive file lock, and bounded non-sensitive audit events.
- `namespace.mjs`: validates `repo:branch:env` and derives the current Git branch.
- `policy.json`: maximum retrieval/budget and the Feature 2 → Feature 1 dependency allowlist.
- `cli.mjs`: the repository workflow's explicit pre-turn read and post-turn write commands.
- `test/`: Node's built-in test runner; no added packages.
- `memory_store.json`: local demonstration records extracted from the actual Feature 1 decision log plus retrieval/write audit metadata.

This repository has no automatic agent-turn event hook, MCP server, prompt-construction runtime, PostgreSQL, or vector database. The pipeline therefore invokes the hook through agent workflow instructions. It is not a platform callback. The store is single-machine JSON and is not suitable for multi-process/multi-host production service use, confidential data, or guaranteed durability.

## Local commands

Run from the repository root with Node.js available:

```text
node --test memory_pipeline/test/memory-pipeline.test.mjs
node memory_pipeline/cli.mjs seed-feature1 --namespace serviceforge:<branch>:development
node memory_pipeline/cli.mjs retrieve --feature feature-2 --query "scheduled job booked slot travel buffer" --namespace serviceforge:<branch>:development
node memory_pipeline/cli.mjs detail --id <memory-id> --namespace serviceforge:<branch>:development
node memory_pipeline/cli.mjs discard --id <memory-id> --reason "superseded" --namespace serviceforge:<branch>:development
node memory_pipeline/cli.mjs delete --id <memory-id> --namespace serviceforge:<branch>:development
```

`seed-feature1` reads headings and text from `pipeline/decisions/feature-1-decisions.md`; it does not embed canned decision content. Re-running it is idempotent. Override the store path only for isolated tests with `MEMORY_STORE_PATH`; set `MEMORY_BRANCH` when Git branch detection is unavailable.

For a post-turn write, the agent creates a temporary JSON object outside the repository and invokes:

```json
{
  "task_id": "unique-task-turn-id",
  "candidates": [
    {
      "retention_decision": "retain",
      "reusable": true,
      "source_task": "feature-2-implementation",
      "source_reference": "path/to/verified-source",
      "feature": "feature-2",
      "type_tag": "implementation_decision",
      "summary": "Concise verified reusable outcome with no business-record payload.",
      "details": "Optional additional detail, retrieved only when needed.",
      "root_cause": "Evidence-backed cause, if applicable.",
      "resolution": "Verified change or resolution.",
      "outcome": "Observed result and test evidence.",
      "verification_status": "verified",
      "confidence": 0.9,
      "confidence_rationale": "Verified against the cited source and test.",
      "tags": ["reservation"]
    }
  ]
}
```

Pass the temporary file using `node memory_pipeline/cli.mjs after-turn --input <temporary-file> --namespace <repo:branch:env>`. An event must contain only compact reusable outcomes, never raw history. `enqueuePostTurn` returns immediately and handles persistence asynchronously; failures are logged separately. The CLI waits for its own post-turn worker to finish so it can report a durable outcome, but this occurs after the primary agent turn has completed.

## Read and ranking flow

1. Construct and validate exact repository, branch, and environment namespace.
2. Read the local store and filter exact namespace plus configured feature dependency allowlist (`feature-2` may read `feature-1` and `feature-2`; other features are not included).
3. Exclude discarded, superseded, rejected, and otherwise invalid records.
4. Rank by weighted hashed lexical-vector cosine (0.35), query-term overlap (0.25), 90-day recency half-life (0.15), requested memory-type relevance (0.10), and verification status (0.15). Weights are configured in `policy.json`.
5. Return at most three compact summaries. Detailed text is read separately by memory ID and exact namespace.
6. Count a conservative byte-based token upper-bound plus framing and include only results within the configured maximum, hard-capped at 500. Record included/excluded IDs and estimated usage in the audit list.

The hashed-vector component is a deterministic bag-of-words similarity proxy. It does **not** understand synonyms or meaning and is not a semantic embedding. The token estimate is deliberately conservative, but is not a model-specific tokenizer. Both limitations preclude production claims.

## Write and retention flow

1. Receive a structured post-turn candidate with explicit `retain` or `discard`.
2. Reject/discard missing provenance, invalid type/status, non-reusable candidates, unsupported feature scope, sensitive-looking text, or missing source.
3. Derive stable ID from exact namespace, task, source, feature, and normalized summary; duplicate writes return existing memory.
4. Persist retained record with `source_task`, UTC `timestamp`, `type_tag`, `status`, namespace, identity fields, verification, confidence, and source reference.
5. Append bounded audit metadata without storing discarded candidate text or query text.

The local sensitivity checks are conservative pattern checks, not a DLP guarantee. The prototype has no authenticated user roles. Do not feed it untrusted or sensitive content.

## Feature 2 pipeline integration

Feature 2 is not currently a buildable application feature: the repository has BA-generated requirements and A3 planning documents, but no committed Feature 2 spec or application implementation. The existing pipeline remains BA → Developer → Tester. Once a Feature 2 spec is reviewed/approved, the Developer and Tester role instructions invoke JIT retrieval before their work and the post-turn hook after their role turn. The retrieved Feature 1 decision is guidance only; verify it at `pipeline/decisions/feature-1-decisions.md`. The active context should include only the returned payload, not the entire store.

## B1 architecture alignment and limits

The implementation retains the B1 four-box separation: semantic/procedural knowledge remains in reviewed files and skills; episodic history is represented by the local demo records; working memory remains in the active agent context. Application business data remains outside AI memory. It applies the namespace format, provenance, retention, JIT disclosure, and 500-token-equivalent ceiling.

It intentionally deviates from B1's proposed episodic Vector DB because the user declined infrastructure. There is no true semantic-vector service, platform lifecycle event API, production access control, exact tokenizer, durable audit service, or authenticated namespace authorization. B1 remains unchanged. A future production backend requires a separate approved architecture decision; this JSON prototype must not be presented as a production substitute.
