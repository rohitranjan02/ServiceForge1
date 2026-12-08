# Design Review: Parts Reservation

## Reviewer Used

AI Architecture Reviewer. This is a **hypothetical review for planning**, not a record of an independently executed review.

## Scenario Review

| Case | Expected Outcome |
|---|---|
| Two valid requests compete for the last part | One succeeds; stock never becomes negative. |
| No stock available | No reservation created; unavailable message shown. |
| Same request submitted twice | Only one reservation created; the original outcome is returned. |
| Reservation released twice | Stock restored only once; the second release reports the released state. |
| Job notes attempt rule bypass OR critic rejects/unavailable | Rules cannot be bypassed; reservation not finalized. |

## Findings

1. A separate read of availability followed by a write would permit overselling; all stock-changing operations need the same in-process lock and atomic publication.
2. A lost response or repeated release can duplicate stock changes unless request outcomes and status transitions are recorded together with inventory.

## Improvement Made

The ADR now specifies an atomic replacement state containing stock, reservation status, and request outcome, so a retry after a lost response does not repeat the mutation.

## Final Status

**Needs Changes** — the design is a planning baseline, but critic rules, user identity, note behavior on failure, authorization, and feature numbering require human decisions before build approval.

**Purpose and use:** Provides a scenario-based design checkpoint before implementation. Its expected output is an actionable review status; it does not assert that tests or an independent review were performed.
