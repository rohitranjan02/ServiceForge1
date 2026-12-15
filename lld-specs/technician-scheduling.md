# LLD — ' + $title + @'

## Responsibilities

- Preserve the module's E1 behavior and boundary.
- Enforce only the rules supported by E1 evidence.

## APIs

- API contract: NEEDS-EVIDENCE if no exact target contract exists.
- Error mapping: preserve existing repository conventions.

## Data ownership

- Owned data and persistence: reference the E1 domain model and data architecture.
- No unapproved database or external integration.

## Integrations

- Integrations are explicit and traceable to E1 code graph evidence.
- Unknown external dependencies remain NEEDS-EVIDENCE.

## Internal design

- Layering: controller -> service -> data/store.
- Dependency direction: UI/component -> service -> HTTP; no cross-layer bypass.
- Observability: phase/status and error evidence as currently supported.

## Evidence

- `.claude/reverse-engineering/code-graph.md`
- `.claude/reverse-engineering/domain-model.md`
- `.claude/reverse-engineering/functional-requirements.md`
