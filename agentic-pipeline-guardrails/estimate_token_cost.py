#!/usr/bin/env python3
"""Reproducible illustrative token/cost estimate; uses only the Python stdlib."""

from __future__ import annotations

import argparse
import json
from dataclasses import asdict, dataclass
from decimal import Decimal


@dataclass(frozen=True)
class Workflow:
    input_tokens: int
    output_tokens: int

    @property
    def total_tokens(self) -> int:
        return self.input_tokens + self.output_tokens


NAIVE_INPUT = {
    "repeated_instructions": 12_500,
    "resent_history": 16_000,
    "unfiltered_tool_output": 10_000,
    "task_specific_input": 5_000,
}

OPTIMIZED_INPUT = {
    "concise_instructions": 2_500,
    "working_summary": 2_000,
    "selected_tool_evidence": 2_500,
    "task_specific_input": 5_000,
}

OUTPUT_TOKENS = {"naive": 3_500, "optimized": 3_000}
INPUT_PRICE_PER_MILLION = Decimal("3")
OUTPUT_PRICE_PER_MILLION = Decimal("15")


def cost(workflow: Workflow) -> Decimal:
    input_cost = Decimal(workflow.input_tokens) * INPUT_PRICE_PER_MILLION / 1_000_000
    output_cost = Decimal(workflow.output_tokens) * OUTPUT_PRICE_PER_MILLION / 1_000_000
    return input_cost + output_cost


def calculate(ticket_count: int = 1) -> dict[str, object]:
    if ticket_count < 1:
        raise ValueError("ticket_count must be at least 1")

    naive = Workflow(sum(NAIVE_INPUT.values()), OUTPUT_TOKENS["naive"])
    optimized = Workflow(sum(OPTIMIZED_INPUT.values()), OUTPUT_TOKENS["optimized"])

    waste_savings = {
        "repeated_instructions": NAIVE_INPUT["repeated_instructions"]
        - OPTIMIZED_INPUT["concise_instructions"],
        "resent_history": NAIVE_INPUT["resent_history"]
        - OPTIMIZED_INPUT["working_summary"],
        "unfiltered_tool_output": NAIVE_INPUT["unfiltered_tool_output"]
        - OPTIMIZED_INPUT["selected_tool_evidence"],
    }

    naive_cost = cost(naive)
    optimized_cost = cost(optimized)
    token_savings = naive.total_tokens - optimized.total_tokens
    dollar_savings = naive_cost - optimized_cost
    token_reduction_pct = Decimal(token_savings) * 100 / naive.total_tokens
    cost_reduction_pct = dollar_savings * 100 / naive_cost

    # Guard the worked example against accidental drift in code or assumptions.
    assert naive.input_tokens == 43_500
    assert optimized.input_tokens == 12_000
    assert sum(waste_savings.values()) == 31_500
    assert naive.total_tokens == 47_000
    assert optimized.total_tokens == 15_000
    assert naive_cost == Decimal("0.183")
    assert optimized_cost == Decimal("0.081")
    assert dollar_savings == Decimal("0.102")

    return {
        "assumptions": {
            "model_calls": 5,
            "input_price_per_million_usd": str(INPUT_PRICE_PER_MILLION),
            "output_price_per_million_usd": str(OUTPUT_PRICE_PER_MILLION),
            "pricing_is_illustrative": True,
            "ticket_count": ticket_count,
        },
        "naive": {
            **asdict(naive),
            "total_tokens": naive.total_tokens,
            "cost_usd_per_ticket": str(naive_cost),
            "cost_usd_for_ticket_count": str(naive_cost * ticket_count),
        },
        "optimized": {
            **asdict(optimized),
            "total_tokens": optimized.total_tokens,
            "cost_usd_per_ticket": str(optimized_cost),
            "cost_usd_for_ticket_count": str(optimized_cost * ticket_count),
        },
        "savings_per_ticket": {
            "instruction_tokens": waste_savings["repeated_instructions"],
            "history_tokens": waste_savings["resent_history"],
            "tool_output_tokens": waste_savings["unfiltered_tool_output"],
            "wasted_input_tokens": sum(waste_savings.values()),
            "output_tokens": OUTPUT_TOKENS["naive"] - OUTPUT_TOKENS["optimized"],
            "total_tokens": token_savings,
            "token_reduction_percent": str(token_reduction_pct.quantize(Decimal("0.01"))),
            "cost_usd": str(dollar_savings),
            "cost_reduction_percent": str(cost_reduction_pct.quantize(Decimal("0.01"))),
            "cost_usd_for_ticket_count": str(dollar_savings * ticket_count),
        },
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tickets", type=int, default=1, help="ticket count to scale the estimate")
    parser.add_argument("--json", action="store_true", help="print machine-readable JSON")
    args = parser.parse_args()
    result = calculate(args.tickets)

    if args.json:
        print(json.dumps(result, indent=2))
        return

    print("Illustrative assumptions: 5 model calls/ticket; input $3/M; output $15/M.")
    print(f"Tickets: {args.tickets}")
    for label in ("naive", "optimized"):
        row = result[label]
        print(
            f"{label.title():9} input={row['input_tokens']:>6,} "
            f"output={row['output_tokens']:>5,} total={row['total_tokens']:>6,} "
            f"cost/ticket=${row['cost_usd_per_ticket']} "
            f"cost/all=${row['cost_usd_for_ticket_count']}"
        )

    saving = result["savings_per_ticket"]
    print(
        "Savings:  "
        f"input-waste={saving['wasted_input_tokens']:,} "
        f"(instructions={saving['instruction_tokens']:,}, "
        f"history={saving['history_tokens']:,}, "
        f"tool-output={saving['tool_output_tokens']:,}); "
        f"output={saving['output_tokens']:,}; "
        f"total={saving['total_tokens']:,} ({saving['token_reduction_percent']}%); "
        f"cost=${saving['cost_usd']} ({saving['cost_reduction_percent']}%)"
    )
    print(f"Cost saved for {args.tickets:,} tickets: ${saving['cost_usd_for_ticket_count']}")


if __name__ == "__main__":
    main()
