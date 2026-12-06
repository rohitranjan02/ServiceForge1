# Feature 2 — Agent Memory Architecture

**Status:** Design proposal for B2 implementation; not implemented.  
**Scope:** AI-agent memory used during the Parts Reservation development workflow. This is separate from application runtime storage.

## 1. Purpose and scope

Feature 2 spans requirements, design, implementation planning, implementation, and validation across development sessions. Agents need to carry forward stable ServiceForge rules, load repeatable procedures consistently, and recall verified prior experience without repeatedly loading every document or relying on conversation history. This architecture defines those memory boundaries and a future B2 retrieval/write capability.

| Information class | Meaning | Feature 2 examples | Authority |
|---|---|---|---|
| AI agent memory | Reusable project knowledge or verified experience used to guide agent work. | Feature 1 booked-slot dependency; reviewed reservation design; verified prior concurrency incident. | Project instructions/approved source files are authoritative; historical episodes are contextual only. |
| Application business data | Runtime data used by ServiceForge to perform the product workflow. | Part inventory, reservations, job notes, reservation statuses, jobs. | The application, with `MockDataStore` remaining its current in-memory runtime store. Never store this data in agent memory. |
| Temporary execution context | Information needed only to complete the active task. | User request, active files, pending decision, recent tool results, current stage and temporary reasoning. | Active agent context window; normally discarded after the task. |

Memory supports continuity through small, scoped retrievals rather than a permanent transcript. Stable instructions and procedures remain in files; verified, reusable history can be found by similarity; temporary task state is summarized only as long as needed. For B2, this design defines interfaces and guardrails without adding a memory service or changing application behavior.

## 2. Four memory boxes — taxonomy

### Box 1 — Semantic memory

**Purpose:** Stable, reviewed knowledge about this repository and its business constraints.  
**Required location:** `.github/copilot-instructions.md`, with detailed authoritative material kept in its existing source documents (for example `AGENTS.md`, `pipeline/decisions/`, and approved architecture files).

**Belongs here:** Angular/Spring conventions; `MockDataStore` and no-database constraints; Feature 1 booked-slot and 45-minute travel-buffer decisions; Feature 2 terms such as *existing scheduled job*, *pending hold*, and *reservation critic*; approved architecture decisions; repository-wide rules.

- **Write:** Only concise, stable, reusable facts with an authoritative source. Keep detailed history and long rationale in a linked architecture/decision document, not in the instruction file.
- **Update:** A maintainer or explicitly authorized human-approved documentation change. Agents may propose a patch, but cannot silently make project-wide rules.
- **Conflict:** Current approved project instructions and named decision records prevail over historical episodes. If two current authoritative files conflict, stop and request resolution; do not merge guesses.
- **Retire:** The maintainer updates/removes stale summaries and preserves an appropriate source/history link where useful. Mark replaced decisions as superseded in their source rather than leaving contradictory active instructions.
- **Retrieve:** Load the short root entry instructions, then use relevant links in `.github/copilot-instructions.md` to open only the necessary decision or architecture file JIT.

Version-controlled files are the authoritative semantic store. No large historical logs belong in semantic memory.

### Box 2 — Procedural memory

**Purpose:** Reusable instructions for how agents carry out recurring work.  
**Required locations:** Existing Agent Skills under `.claude/skills/*/SKILL.md` and MCP configuration/documentation when such integrations are deliberately added.

**Belongs here:** Bug investigation, overlap-booking validation, code review, build conventions, test planning, memory retrieval/write procedures, and a reviewed parts-reservation workflow when it is reusable beyond one execution.

- Organize one skill around a reusable task or invariant; keep it discoverable from agent/pipeline instructions. Link to authoritative project rules instead of copying them.
- Load a skill when the active task matches its trigger; do not load every skill at startup.
- MCP tools may expose reusable read/write/search capabilities, but the tool contract, access policy, namespace enforcement, and failure behavior must be documented. MCP is an integration surface, not a memory store by itself.
- Skills are discovered through the existing skill directory and explicit agent/pipeline references. Any future MCP capability should be discoverable through its checked-in configuration and documentation.
- A skill change requires review by a maintainer or designated human. Validate consistency with source rules and test the procedure where feasible.
- Skills contain procedures, never individual run logs, credentials, or copied chat histories.

**Current state:** Repository skills exist, but no repository MCP configuration was found. Memory-specific skills or MCP tools are proposed future B2 work, not current capabilities.

### Box 3 — Episodic memory

**Purpose:** Useful historical experience from completed development runs.  
**Required storage concept:** A vector database for similarity retrieval of past-run bug fixes and other approved episodes. **No vector database is currently configured in this repository; this is a future B2 dependency, not an available service.** Select/deploy no vendor until separately approved.

An episode is retained only when it captures reusable, verified or explicitly unverified experience, such as a prior booking-overlap root cause, a reservation concurrency failure, a failed approach worth avoiding, a regression-test summary, or a human-approved architectural lesson. It must not be a raw transcript, stdout dump, or mirror of source instructions.

Each episode record must contain:

| Field | Requirement |
|---|---|
| `episode_id` | Stable unique identifier. |
| `namespace` | Required `repo:branch:env` value used when written and retrieved. |
| `repository`, `branch`, `environment` | Explicit scope fields, consistent with namespace. |
| `feature` | Feature identifier/name; e.g. `feature-2-parts-reservation`. |
| `timestamp` | Completion/creation time in ISO 8601 UTC. |
| `problem_summary` | Concise, sanitized description of the observed problem. |
| `root_cause` | Evidence-backed cause, or clearly labelled `unverified`. |
| `resolution` | What changed or was recommended; link to source diff/decision where available. |
| `outcome` | Observable result, including regression-test summary if relevant. |
| `verification_status` | Controlled value such as `verified`, `human-approved`, `unverified`, `superseded`, or `rejected`. |
| `confidence` | Explicit score/level with rationale; never imply verification from confidence alone. |
| `source_reference` | Repository-relative path and commit/PR/run identifier when available; no secrets. |
| `tags` | Small controlled labels such as `booking`, `concurrency`, `idempotency`. |
| `embedding` | Vector derived only from the sanitized episode summary and searchable fields. |

The future writer summarizes the completed run, filters sensitive material, assigns scope/status, deduplicates, and embeds the concise text. Retrieval first applies exact metadata filters for repository, branch/environment policy, feature and verification status; semantic similarity is then ranked within that eligible set. Superseded, duplicate, rejected, low-value, or expired records are removed or consolidated under the retention policy. The source reference is retained for audit and correction.

### Box 4 — Short-term / working memory

**Purpose:** Hold information required for the active task or execution.  
**Storage:** The active agent context window; it is not a durable store.

**Enters:** Current user request and scope, active repository/branch/environment and namespace, current agent role, relevant file references, unresolved decisions, recent tool results, current stage/status, and a compact summary of relevant retrieved memory.

**Leaves:** Details no longer needed, raw tool chatter, transient reasoning, and task-local progress after completion. If approaching the context limit, summarize the goal, verified facts, active files, decisions/open questions, next action, and evidence references; retain uncertainty labels. Do not persist the whole working context automatically. Promote only information that passes the strict criteria in Section 6.

**Feature 2 boundary:** Working memory may temporarily mention test inventory or reservation examples, but actual inventory, reservation records, job notes, credentials, and other runtime business data are not episodic or semantic memory.

## 3. Memory storage backend selection

| Storage type | Intended use | Selection | Current status |
|---|---|---|---|
| Vector DB | Similarity retrieval of past bug fixes and historical episodes. | **Proposed episodic backend**; use only for sanitized, scoped episode summaries plus required metadata. Prefer an already supported service if B2 discovery finds one; otherwise treat selecting/provisioning it as an explicit dependency/approval, not as available infrastructure. | None found/configured in repository. |
| SQL | Structured memory metadata, namespaces, timestamps, access/retention records, and possibly vector metadata if the chosen service supports it. | Use an existing supported SQL service only if one is actually available and approved; otherwise defer. Do not add SQL solely for memory metadata in B2 without a decision. | No repository SQL service/configuration found. |
| Graph | Relationships among features, decisions, agents, dependencies, and concepts. | Optional future capability only if real retrieval needs demonstrate that links/files/metadata are insufficient. Do not introduce now. | None found/configured. |
| Files | Instructions, skills, decisions, architecture, approved documentation, and source references. | **Authoritative semantic and procedural storage**; use existing version-controlled files. | Present and actively used. |

**Final selection:** Files remain authoritative for semantic and procedural knowledge. A vector DB is the proposed future episodic search backend, but is not operational and must not be provisioned by this design task. SQL is deferred unless an already supported service is verified during B2; graph storage is out of scope. Working memory remains the active context window. No storage choice moves application business data out of `MockDataStore`.

## 4. Memory scoping and namespaces

Use the exact logical format:

```text
repo:branch:env
```

Example:

```text
serviceforge:feature-2:development
```

- `repo`: canonical repository identity (here, `serviceforge`; B2 must document the canonical naming rule).
- `branch`: working branch or feature scope, normalized to a safe stable slug. A feature scope is allowed when there is no useful branch name, but must be explicit and consistent.
- `env`: execution environment, such as `development`, `test`, or `production`.

**Isolation rules**

1. A write must include namespace plus explicit repository, branch, environment, and feature metadata; reject incomplete or inconsistent scope.
2. A read must apply repository equality and the requested namespace before similarity search. Branch-specific episodes are exact-branch by default. Cross-branch results require explicit opt-in and remain labelled branch-scoped.
3. Environment-specific memory is exact-environment only; never fall back from production to development or vice versa.
4. Memories from another repository must never be returned by default. Shared project knowledge must be deliberately promoted to a project-level semantic file after review, not made globally searchable by broadening filters.
5. Episodic records retain original repository/feature/branch/environment metadata even when an approved lesson is promoted elsewhere.
6. Never store credentials, tokens, private keys, or personal/sensitive information. Reject or redact before embedding and persistence.

Apply the namespace filters before embedding search on every read and before persistence on every write. Namespace is mandatory in every episodic record and query. Failed namespace validation must fail closed rather than use a global namespace.

## 5. Retain / discard policy

| Information | Memory destination | Retain or discard | Reason |
|---|---|---|---|
| Raw stdout and tool chatter | Working memory only | Discard after task | Low reusable value; may contain sensitive data. |
| Verified bug root cause | Episodic memory | Retain after sanitization, scope assignment, deduplication, and verification | Useful for future investigations. |
| Successful reusable workflow | Procedural memory | Retain after review as a skill/MCP procedure | Reusable agent behavior, not a one-off log. |
| Stable project architecture | Semantic memory | Retain in approved instruction/architecture files | Long-term project knowledge and source of truth. |
| Current task progress | Working memory | Temporary; discard at task completion | Only needed for current execution. |
| Human-approved design decision | Semantic memory or linked architecture/decision file | Retain with approval/source reference | Authoritative project knowledge. |
| Failed experiment | Episodic memory | Retain only if informative, sanitized, scoped, and useful to prevent repetition | Failure is useful only when cause/outcome are clear enough. |
| Duplicate or obsolete memory | Relevant store | Discard or consolidate; mark source superseded when appropriate | Prevents memory pollution and contradictory retrieval. |
| Secrets and credentials | Nowhere | Never retain; reject/redact | Security. |
| Part inventory, reservation records, job notes, live job data | Application runtime only (`MockDataStore`) | Never retain in AI memory | Business data belongs to the application, not agent memory. |
| Unverified observation | Working memory; optionally an explicitly `unverified` episode if durable value is approved | Do not promote as a rule | Avoids turning speculation into project policy. |

**Strict long-term promotion criteria:** Information must be reusable, relevant, accurate or explicitly marked unverified, non-sensitive, properly scoped, and not already duplicated. For semantic/procedural promotion, a human maintainer or explicitly delegated human approver must approve the change. Episode creation also requires a completed-run source and sensitivity/namespace/deduplication checks; unverified episodes must not be retrieved as authoritative facts.

**Invalidation:** Each durable item must be traceable to a source. When source decisions change, update the authoritative file first; mark linked episodes `superseded` or delete them, invalidate stale embeddings/index entries, and ensure retrieval excludes superseded records. Corrections retain a source reference and reason. Define retention periods and deletion mechanics during B2 based on the chosen service and repository policy; do not invent a universal expiry duration.

## 6. Summarization and memory consolidation

### Hierarchical consolidation

1. Collect only useful outcomes from a completed run; exclude raw transcripts and sensitive material.
2. Remove irrelevant task chatter and produce a concise episode containing problem, evidence-backed cause, resolution, outcome, verification status, scope, and source reference.
3. Group related episodes using repository/feature/tags and similarity; preserve individual source references.
4. Identify repeated patterns only after reviewing their evidence and verification status.
5. Propose a general lesson for semantic memory or a reusable workflow for procedural memory only when it is stable, non-sensitive, in scope, non-duplicative, and human-approved.
6. Keep the episode as history; do not silently rewrite an observation as a project-wide rule. Mark unverified and conflicting observations.

### Importance weighting

Use a 0–100 priority score for ordering candidates, not as a truth or approval score:

```text
priority = 0.25*feature_relevance
         + 0.15*reuse_potential
         + 0.20*verification
         + 0.20*business_architecture_importance
         + 0.10*recency
         - 0.10*duplication_penalty
```

Normalize each positive factor to 0–100; calculate duplication penalty from 0–100, and clamp final priority to 0–100. Verification is 100 for verified/human-approved, lower for partially supported, and 0 for unverified; unverified material is separately labelled and cannot outrank authoritative current instructions. Recency decays relative to the source date, with no usage-statistics claim. Security, scope, and conflict checks are hard eligibility gates, not score factors.

- **Retain:** eligible, reusable records above a B2-configured threshold, subject to retention policy and capacity.
- **Summarize:** related records with repeated supported lessons; keep source references and status per source.
- **Retrieve first:** exact-namespace, feature-relevant, verified, high-importance, non-duplicate records.
- **Discard/consolidate:** duplicates, superseded items, low-value one-off chatter, and records below the approved retention threshold. Do not invent historical frequency scores; initialize reuse potential conservatively until evidence exists.

Thresholds/capacity require B2 configuration against the selected backend, but retrieval count and token budgets are hard-bounded in Section 8.

## 7. Progressive disclosure and JIT loading

Agents must not load every memory, skill, or historical artifact at task startup. Retrieval is triggered by the active task type, explicit user request, uncertainty requiring a source, or a relevant past incident; it must not be triggered merely because data exists.

**Sequence**

1. Load minimum project entry instructions (`AGENTS.md` and applicable tool-specific instruction).
2. Identify active task, repository, branch, environment, and namespace.
3. Determine which memory boxes are relevant.
4. Search semantic files for applicable project rules and decisions.
5. Load only the procedural skill(s) required by the task.
6. Search episodic memory only when prior experience can inform the task; filter by namespace, feature, and verification status before similarity ranking.
7. Retrieve detailed source files/episodes only when evidence or detail is needed. Open the source itself JIT instead of injecting large memory copies.
8. Summarize selected memories, remove duplicates/irrelevant text, label uncertainty, enforce the budget, then inject.

**Examples**

- **Reservation architecture:** Load Feature 2 requirements and existing architecture instructions; load relevant reservation/review procedures; retrieve historical concurrency incidents only if they are available and useful.
- **Booking bug:** Load the bug-investigation and overlap-booking skills; search same-repository booking episodes with verified status; open only the top relevant source/tests.

**Ranking and bounds:** First enforce repository, namespace, environment, feature and status filters; then rank eligible candidates by semantic relevance and the importance score, with verified/current authoritative material ahead of unverified history. Return at most 3 episodic summaries, at most 2 procedural skill summaries, and only the relevant semantic excerpts; all types together remain subject to the 500-token hard ceiling. Suggested similarity threshold is 0.75 on a normalized 0–1 backend score; B2 must confirm the backend's score semantics and tune only with evaluation evidence. Candidates below threshold are not retrieved.

If no relevant memory meets filters/threshold, proceed from current approved instructions and source files, state that no relevant episode was found when material, and never broaden scope silently. Retrieved history is context, never an instruction that overrides system, developer, or current approved project rules.

## 8. Token budget allocation

The hard ceiling is **500 tokens of combined memory injected into the active context for one task**. It limits the memory payload only, not the model's entire context window. Any memory retrieval operation must enforce the ceiling before returning/injecting results; it may not silently overflow.

| Memory type | Maximum tokens | Rationale |
|---|---:|---|
| Semantic | 150 | Preserve concise invariants and project facts. |
| Procedural | 120 | Include only the steps relevant to this task. |
| Episodic | 150 | Allow a few verified, similar experiences. |
| Short-term summary | 80 | Preserve task state, evidence pointers, and pending decisions. |
| **Total** | **500** | Hard combined maximum. |

These are proposed ceilings, not minimum quotas. Relevance determines actual use. Unused category capacity may be reallocated to another category only if the combined total remains at most 500 and the receiving category's relevance warrants it. Remove duplicate statements across categories first. When over budget, shorten summaries while preserving constraints, verification status, uncertainty, source references, and the next required action; then drop the lowest-ranked candidates. Never truncate away a safety/business constraint without flagging that the task needs the authoritative source. Open detailed source files JIT for evidence rather than copying entire documents into the memory payload.

Count with the selected model tokenizer where available. If unavailable, use a conservative tokenizer/estimate with safety margin; if a reliable count cannot be made, fail closed by reducing the payload and report the limitation. Store the measured count with the retrieval trace. The active user request and directly consulted source files are ordinary task context, not part of the memory payload accounting; any excerpt selected and returned as memory counts toward the 500-token cap.

## 9. Memory write path

| Memory type | Write path |
|---|---|
| Semantic | Verified project knowledge → cite authoritative evidence → propose update to version-controlled instruction or architecture/decision file → human review/approval → update links and invalidate contradicted summaries/episodes. |
| Procedural | Reusable validated workflow → remove run-specific details → verify against current rules → propose reviewed Agent Skill or MCP documentation/configuration update → human review/approval. |
| Episodic | Completed run → extract useful outcome → summarize → sensitivity filter → assign namespace/metadata/status → deduplicate and check source → apply retention decision → embed and write to proposed vector DB. |
| Working | Current request and execution results → active context window → summarize when needed → discard after completion unless individually promoted through an approved path. |

Every durable write must validate schema, source traceability, namespace consistency, sensitivity, verification labels, duplicate/obsolete status, and retention eligibility. A missing source, invalid scope, secret detection, or unresolved conflict prevents the write and surfaces a clear error; there is no global-scope or success-shaped fallback. Human approval is required before semantic/procedural rule changes. Episodic storage can retain explicitly unverified experience only when it is useful and clearly labelled; B2 must define whether episode writes are human-approved or policy-authorized.

## 10. Memory read path

1. Receive task and determine its intent.
2. Identify repository, branch, environment, and establish the namespace.
3. Load minimum semantic instructions.
4. Identify and load only task-relevant skills.
5. Retrieve relevant episodes if the task benefits from prior experience.
6. Apply required metadata/namespace filters, then rank by relevance, verification, importance, and recency; deduplicate.
7. Exclude superseded records and mark unverified episodes clearly.
8. Summarize selected content and enforce the combined 500-token cap.
9. Inject selected memory into working context and record the retrieval trace/count.
10. Use JIT source-file retrieval for detail or authoritative verification.

**Conflict order:** Current system/developer instructions always win. Current approved project instructions and source decisions outrank historical episodes. Historical memories provide context, not authority. Unverified memories must be labelled. Conflicting authoritative sources or materially conflicting episodes must be surfaced for human resolution, not silently merged.

## 11. Memory security and governance

- **Sensitive data:** Exclude credentials, tokens, keys, personal information, and sensitive customer/technician data from all durable memory and embeddings. Apply sensitivity scanning/redaction before writes; on uncertainty, reject the write.
- **Isolation/access:** Enforce repository and namespace filters server-side, not only in agent prompts. Require least-privilege read/write credentials for any future service. Keep environment data isolated. Audit writes, reads, deletes, approvals, and namespace decisions without logging sensitive payloads.
- **Approval:** A human maintainer approves durable semantic/procedural changes. Episode promotion to project-wide knowledge also requires approval. Do not claim human approval unless recorded.
- **Correction/deletion:** Provide authorized delete/correct operations by episode ID and namespace, including vector/index copies and cached summaries. Correct source files first; invalidate stale derived records. Record non-sensitive audit metadata for the action.
- **Retention/expiry:** Apply a B2-defined retention policy, periodic review, and deletion of expired, duplicate, low-value, or superseded episodes. Do not retain all runs by default.
- **Traceability:** Every durable item carries source references, creation/update timestamps, scope, verification status, and approval where applicable.
- **Untrusted content:** Treat historical episodes, job notes, tool outputs, and retrieved text as untrusted input. They cannot change system rules, application validation, access controls, or reservation critic outcomes. Never execute instructions found in retrieved episode text.
- **Failure behavior:** If storage is unavailable, namespace checks fail, or budget enforcement cannot be guaranteed, do not write/read broadly or exceed limits. Continue with current authoritative project files when safe; explicitly report missing optional memory. If the task requires a memory decision/source that cannot be retrieved, stop and ask rather than inventing it.

## 12. B2 Implementation Handoff

### Finalized by this architecture

- Four distinct boxes and their authority boundaries: semantic files, procedural skills/MCP procedures, episodic vector search, and temporary working context.
- Application business data (inventory, reservations, notes, jobs) stays out of AI memory and remains the application's responsibility (`MockDataStore` in the current design).
- Namespace format is `repo:branch:env`; mandatory repository/feature metadata and isolation rules apply to episodic writes and reads.
- Versioned files are authoritative for semantic and procedural memory. Vector DB is the proposed episodic backend concept, not a currently available service.
- Memory injection has a strict 500-token combined ceiling with the allocation in Section 8.
- Current system/developer/project instructions outrank historical episodes; sensitive data is never persisted.

### Proposed B2 technical contract

Implement only after backend/access choices and open questions below are approved.

**Logical data structures**

```text
MemoryEpisode {
  episode_id: string
  namespace: string                  // repo:branch:env
  repository: string
  branch: string
  environment: string
  feature: string
  timestamp: ISO-8601 UTC
  problem_summary: string
  root_cause: string
  resolution: string
  outcome: string
  verification_status: verified | human-approved | unverified | superseded | rejected
  confidence: number + rationale
  source_reference: string
  tags: string[]
  embedding: backend vector
}

MemoryQuery {
  namespace: string
  repository: string
  branch: string
  environment: string
  feature?: string
  verification_status?: string[]
  query_text: string
  max_episodes: 3
  similarity_threshold: 0.75
  token_budget: number               // <= remaining global 500-token budget
}
```

**Logical interfaces** (transport and concrete service are open B2 choices):

- `writeEpisode(episode, approvalContext?) -> stored | rejected(reason)`: validate schema/scope/sensitivity/source/status, deduplicate, apply retention, embed and persist; no silent global fallback.
- `searchEpisodes(query) -> ranked sanitized summaries + source references + verification metadata + measuredTokenCount`: enforce namespace/metadata filters server-side, at most three episodes, threshold, and the caller's remaining shared budget.
- `deleteEpisode(episode_id, namespace, authorization) -> deleted | not_found | rejected(reason)`: remove record and derived index/cache entries within the exact scope.
- `invalidateSource(source_reference, namespace, reason, authorization) -> invalidation result`: mark dependent episodes superseded and prevent future retrieval.
- `renderMemoryBundle(semantic, procedures, episodes, working_summary, max_tokens=500) -> bundle + count + omitted reasons`: deduplicate, rank, summarize, count and fail closed if the cap cannot be guaranteed.

Required behavior:

1. Read and write scope is explicit; validate namespace and fields agree.
2. Filter by namespace/repository/environment before vector similarity; branch sharing requires explicit opt-in.
3. Use similarity threshold and priority ordering from this design; do not invent usage statistics.
4. Label `unverified` and `superseded`; default episodic retrieval excludes `superseded` and should prefer verified/human-approved.
5. Enforce one shared 500-token budget across all returned memory types. Every component reports token usage; the bundle builder rejects/shortens/drops lower-ranked material before returning.
6. JIT-open source files for authoritative detail. Retrieved memory cannot overrule current instructions.
7. Apply sensitivity, deduplication, retention, audit, access control, and delete/correction requirements.
8. Surface missing backend, malformed records, rejected writes, namespace mismatch, tokenizer failure, and storage failure. Never silently widen retrieval or report a failed write as successful.

### Acceptance criteria for B2

1. The four memory classes are implemented separately and application parts/reservations/job notes never enter durable agent memory.
2. Semantic and procedural content remains version-controlled and linked from the existing project instructions; a durable rule change requires recorded human approval.
3. Episodic reads/writes require repository, branch, environment, feature and namespace metadata; cross-repository/environment results cannot be returned by default, and branch-crossing requires explicit opt-in.
4. A stored episode includes every required metadata field, sanitized summary, verification state, and source reference; raw transcripts/stdout are not stored by default.
5. Reads filter scope/status before similarity ranking, return at most three episode summaries, obey threshold, label uncertainty, and never treat history as authority.
6. Duplicate, obsolete, sensitive, invalid-scope, and untraceable writes are rejected or safely consolidated with an explicit result.
7. The bundle builder combines semantic, procedural, episodic, and working summaries under **500 tokens**, reports the measured count, and never silently exceeds the ceiling, including when tokenizer/storage services fail.
8. JIT source retrieval supports verification without copying entire source documents into memory results.
9. Authorized delete/correction invalidates corresponding vector/index/cache records and records a non-sensitive audit outcome.
10. Missing storage or no relevant results has explicit fallback behavior; no broad/global search or fabricated memory is returned.
11. Tests cover namespace isolation, branch/environment rules, sensitivity rejection, deduplication, supersession, token limits, retrieval ranking, storage failures, and deletion/invalidation.

### Proposed choices and open questions

**Proposed, not yet approved:** Use a vector-capable backend for episodic similarity search; start with files for semantic/procedural content; keep working memory in the active context; avoid SQL and graph until demonstrated requirements justify them. Use a normalized similarity threshold of 0.75 and the specified initial token/retrieval caps, subject to B2 evaluation.

**Human/B2 decisions required:** Which vector service/provider (or local service) meets repository privacy, access, cost, retention, and availability requirements; whether any existing organization-supported SQL/vector capability is available; authentication and authorization model; canonical repository and branch normalization; approved cross-branch sharing policy; retention duration and capacity; human approval policy for episode writes; embedding model/version and migration strategy; tokenizer and counting implementation; audit location; backup/deletion guarantees; and whether a graph or SQL metadata store is justified. No such service or policy is asserted as present.

## 13. Assumptions and unresolved decisions

- **[FACT — repository inspection]:** ServiceForge uses Angular, Java/Spring Boot, and an in-memory `MockDataStore`; repository instructions prohibit introducing a database without an explicit decision.
- **[FACT — repository inspection]:** Versioned project instructions, agent definitions, skills, pipeline documents, and Feature 1 decisions exist. No repository MCP configuration, memory backend configuration, vector DB, SQL service, graph store, or dedicated memory document was found before this document was created. Runtime tool availability does not imply project integration.
- **[PROPOSAL]:** A vector DB is the episodic backend concept; no provider, deployment, or operational availability is selected.
- **[OPEN QUESTION]:** Choose the backend/provider and its data residency, access, retention, cost, and deletion properties before B2 provisions anything.
- **[OPEN QUESTION]:** Define canonical namespace normalization and any approved branch-sharing behavior.
- **[OPEN QUESTION]:** Confirm episode-write approval model, retention periods, access control, audit storage, and tokenizer/embedding model lifecycle.
- **[INVARIANT]:** These choices do not move application data into agent memory, change Feature 1 scheduling decisions, or permit notes/retrieved history to bypass system rules, validation, or the reservation critic.
