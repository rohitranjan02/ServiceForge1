# Feature Stories

Acceptance criteria IDs below reuse E1 IDs unchanged.

| Story | E1 Acceptance ID | Narrative | Target Behavior | Evidence |
|---|---|---|---|---|
| SF-001 | FR-1 | As a technician/user, I want to see technicians. | Return the technician list from the scheduling API. | `.claude/reverse-engineering/functional-requirements.md` |
| SF-002 | FR-2 | As a technician/user, I want to see jobs for one technician. | Return jobs or 404 for unknown technician. | `.claude/reverse-engineering/functional-requirements.md` |
| SF-003 | FR-3 | As a technician/user, I want to book a job. | Create a job or reject unknown technician/conflict. | `.claude/reverse-engineering/functional-requirements.md` |
| SF-004 | FR-4 | As a support tenant, I want tenant-scoped execution usage. | Persist usage and enforce budget/retry rules. | `.claude/reverse-engineering/functional-requirements.md` |
| SF-005 | FR-5 | As a pipeline owner, I want actual Copilot usage per phase. | Capture host usage, submit to Java, and produce report. | `.claude/reverse-engineering/functional-requirements.md` |

## Story constraints

- No acceptance criteria ID is renamed or paraphrased away.
- Unknown target details remain NEEDS-EVIDENCE.
- Stories are derived only from E1 functional requirements and source evidence.
