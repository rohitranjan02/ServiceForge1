# Feature Catalog — E1 Derived

Status: PENDING_APPROVAL

This catalog is derived from `functional-requirements.md` and source evidence. It is not an approved E1 corpus until a human approves it.

| Feature ID | Capability | Inputs | Outputs | Validations | Evidence |
|---|---|---|---|---|---|
| FR-1 | Technician discovery | none | technician list | HTTP only | `functional-requirements.md` |
| FR-2 | Technician job listing | technician ID | jobs or 404 | technician exists | `functional-requirements.md` |
| FR-3 | Job booking | technician ID, customer, start/end | created job or 404/409 | fields, technician, travel buffer | `functional-requirements.md` |
| FR-4 | Support execution/usage | feature ID, source, idempotency key, usage | execution/attempt/usage | tenant auth, usage source, sequential attempts | `functional-requirements.md` |
| FR-5 | Copilot actual usage | phase prompt/runtime environment | usage report | valid usage JSON and numeric tokens | `functional-requirements.md` |
