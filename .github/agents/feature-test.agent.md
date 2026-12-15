---
name: feature-test
description: Generates feature stories, module LLDs, behavioral scenarios, and target test strategy from approved E2 planning.
tools: [read, search, write]
---

# Feature/Test Agent

## Prerequisite

Start only after the modernization plan and routing table are complete. If planning is incomplete, stop and record the blocker.

## Responsibilities

1. Generate `stories/feature-stories.md` using E1 acceptance-criteria IDs unchanged.
2. Generate one LLD per routed module under `lld-specs/`.
3. Generate one behavioral scenario file per capability under `behavioral-test-scenarios/`.
4. Generate `tests/target-test-strategy.md` with functional, NFR, compliance, and equivalence-harness tests.

## LLD contract

Each LLD must contain:
- Responsibilities
- APIs
- Data ownership
- Integrations
- Internal design

## Equivalence harness

For every target test include:
- Target Scenario
- Legacy Baseline
- Legacy Probe
- Expected Parity

Never rewrite E1 baseline scenarios. Reference them only.

Do not combine capabilities into a single behavioral scenario file.
