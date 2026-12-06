# Agentic Pipeline Guardrails Deliverables

This folder contains a design for five guardrail categories, an independent fail-closed critic, Enterprise release gates, context/token limits, and a one-sprint priority plan. It also contains a runnable Python token-cost estimator and its execution-backed validation report.

The request/repository did not include the referenced token scenario or provider price sheet. The script therefore uses explicitly illustrative assumptions ($3/M input, $15/M output; five calls per ticket) and labels them in its output. Replace the constants in `estimate_token_cost.py` to reproduce a supplied assignment profile.

Run with Python 3.10+ and no third-party packages:

```powershell
python estimate_token_cost.py
python estimate_token_cost.py --tickets 1000
python estimate_token_cost.py --tickets 1000 --json
```

See `guardrails-critics-token-economics.md` for the design and `VALIDATION_REPORT.md` for actual executed output and arithmetic checks. The hypothetical refund cases are safety examples only; no refund functionality is implemented in ServiceForge.
