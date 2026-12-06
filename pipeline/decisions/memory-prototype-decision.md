# Agent Memory Prototype — Decision Record

## Decision

For the current ServiceForge B2 exercise, use a dependency-free local JSON file store under `memory_store.json` for AI-agent episodic-memory demonstrations. Do not add PostgreSQL, pgvector, SQL, a hosted service, MCP integration, or other infrastructure. The user explicitly selected “No — keep infrastructure unchanged and stop at a non-production prototype.”

This decision applies only to agent context and historical development knowledge. Application jobs, parts, inventory, reservations, and notes remain application data and must never be copied into this store.

## Rationale

The repository is a Java/Spring Boot and Angular training project with no configured memory service, database, event hook runtime, or MCP integration. B1 leaves backend/provider, access control, and retention decisions open. The user chose the no-infrastructure prototype path, so a small local store permits an actual write/read round trip without claiming production durability or provisioning a service.

## Consequences and limitations

- The JSON prototype persists across local process runs and supports exact namespace filters, audit metadata, keyword/recency ranking, and deterministic hashed lexical-vector similarity. The latter is not a semantic embedding model.
- The store is not safe for multi-host deployment, shared production use, or confidential data. It has no authenticated access control, managed backup, distributed locking, vector index, or guaranteed retention/deletion service.
- The post-turn hook is explicitly invoked by the repository's Developer/Tester instructions. The project has no platform-managed lifecycle event mechanism; therefore this is not an automatic external hook.
- Memory token accounting uses a conservative UTF-8 byte upper-bound plus framing overhead, not a model-specific tokenizer. The 500-token-equivalent budget is enforced against that estimate; production must use a real tokenizer.
- A production deployment requires a new human-approved decision covering a persistent vector-capable backend, embeddings, authentication/authorization, retention, audit, operational ownership, and lifecycle integration.

## Provenance

This decision records the user's selection on 2026-12-06. It does not approve any database or hosted infrastructure.
