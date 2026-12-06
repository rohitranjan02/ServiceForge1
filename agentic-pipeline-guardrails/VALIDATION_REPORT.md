# Validation Report — Guardrails, Critics & Token Economics

## Scope and input provenance

Validated the design deliverables and executed the Python estimator in this repository. The task mentions a “supplied scenario and pricing,” but no separate assignment sheet, numerical scenario, or pricing table was present in the request or repository. Therefore the output below is an **illustrative, explicitly assumed profile**, not a validation against absent supplied values:

- Five model calls per ticket.
- Input rate: $3 per million tokens.
- Output rate: $15 per million tokens.
- Naive input: 12,500 repeated instruction + 16,000 re-sent history + 10,000 unfiltered tool output + 5,000 task-specific = 43,500 tokens.
- Optimized input: 2,500 concise instructions + 2,000 working summary + 2,500 selected tool evidence + 5,000 task-specific = 12,000 tokens.
- Naive output: 3,500 tokens; optimized output: 3,000 tokens.

## Commands executed

Environment: Python 3.15.2.

```text
python estimate_token_cost.py
```

Actual output:

```text
Illustrative assumptions: 5 model calls/ticket; input $3/M; output $15/M.
Tickets: 1
Naive     input=43,500 output=3,500 total=47,000 cost/ticket=$0.1830 cost/all=$0.1830
Optimized input=12,000 output=3,000 total=15,000 cost/ticket=$0.081 cost/all=$0.081
Savings:  input-waste=31,500 (instructions=10,000, history=14,000, tool-output=7,500); output=500; total=32,000 (68.09%); cost=$0.1020 (55.74%)
Cost saved for 1 tickets: $0.1020
```

```text
python estimate_token_cost.py --tickets 1000
```

Actual output:

```text
Illustrative assumptions: 5 model calls/ticket; input $3/M; output $15/M.
Tickets: 1000
Naive     input=43,500 output=3,500 total=47,000 cost/ticket=$0.1830 cost/all=$183.0000
Optimized input=12,000 output=3,000 total=15,000 cost/ticket=$0.081 cost/all=$81.000
Savings:  input-waste=31,500 (instructions=10,000, history=14,000, tool-output=7,500); output=500; total=32,000 (68.09%); cost=$0.1020 (55.74%)
Cost saved for 1,000 tickets: $102.0000
```

```text
python -m py_compile estimate_token_cost.py
```

Result: exited with code 0.

## Independent calculation check

- Naive input: `12,500 + 16,000 + 10,000 + 5,000 = 43,500`.
- Optimized input: `2,500 + 2,000 + 2,500 + 5,000 = 12,000`.
- Avoided waste: instructions `12,500 - 2,500 = 10,000`; history `16,000 - 2,000 = 14,000`; tool output `10,000 - 2,500 = 7,500`; sum `31,500`.
- Total tokens: naive `43,500 + 3,500 = 47,000`; optimized `12,000 + 3,000 = 15,000`; savings `32,000 / 47,000 = 68.0851%`, displayed as **68.09%**.
- Cost per ticket: naive `43,500 × $3 / 1,000,000 + 3,500 × $15 / 1,000,000 = $0.183`; optimized `12,000 × $3 / 1,000,000 + 3,000 × $15 / 1,000,000 = $0.081`; savings `$0.102 / $0.183 = 55.7377%`, displayed as **55.74%**.
- At 1,000 tickets: naive `$183`, optimized `$81`, savings `$102`.

The script contains assertions for the baseline totals and cost values; both runs completed without assertion failures. Results are arithmetic estimates from declared token counts, not measured tokenizer/provider usage or billing.

## Deliverable verification

| Deliverable | Result |
|---|---|
| 3–5 page Markdown design document covering Parts A–E | Created; 1,723 words before this report; includes guardrails, critic, gates, token controls, and sprint priority |
| Runnable standard-library Python estimator | Created and executed successfully |
| Short README with run instructions | Created |
| Actual validation report | Created from the command output above |
| Application business-logic changes | None for this assignment |
| Refund-processing implementation | None |

**Not verified:** calculations against the assignment's intended supplied scenario/pricing, because those source values were not available. Substitute the official figures in `estimate_token_cost.py` and rerun before treating this estimate as the assignment's final business forecast.
