# Feature 2 — Parts Reservation Design Review

**Reviewer:** AI assistant review (not a human peer review)  
**Review status:** Reviewed for planning; no application tests were executed.

## Five required scenarios

1. **Two requests compete for the last part:** With P-100 at one unit and two valid requests for different scheduled jobs, the shared lock allows at most one pending hold. Assuming the critic approves that hold, exactly one reservation is confirmed, the other request is unavailable, and stock never becomes negative.
2. **No stock:** With a valid scheduled job and zero available units, the user receives an unavailable outcome; no reservation is created and stock is unchanged.
3. **Same request submitted twice:** An identical request ID and payload return the existing outcome; only one reservation/hold is created and stock is decremented once.
4. **Reservation released twice:** The first eligible release transitions the confirmed reservation to `RELEASED` and restores stock once. Repeating release leaves both status and stock unchanged.
5. **Notes request a bypass, or critic rejects/is unavailable:** Notes cannot override system rules. A critic rejection or unavailable critic prevents finalization; any pending hold is released once and the reservation ends as `REJECTED` or `FAILED`.

These are planned design checks, not executed tests. Exact release eligibility, critic criteria, identity, and other open policies remain subject to human/business decisions before implementation.

## Findings and ADR improvement

- **Finding 1 — Duplicate-request race:** If idempotency lookup occurs outside the stock lock, concurrent retries with the same request ID could both observe “not found” and create two holds. The ADR now puts request-ID lookup and payload-fingerprint comparison in the same critical section as job/stock rechecks and pending-hold creation.
- **Finding 2 — Critic/release race:** A delayed critic response could otherwise confirm a reservation already released, or a repeated failure cleanup could restore stock twice. The ADR now requires status-guarded transitions under the shared lock; only a still-pending hold can be finalized or compensated, and already terminal outcomes do not mutate stock.

**Improvement made to `architecture-adr.md`:** The reservation critical section was made explicitly atomic across idempotency, authoritative stock verification, pending-hold creation, and stock decrement. This is reflected in the Decision section and prevents concurrent duplicate IDs from bypassing the one-unit stock guard. The ADR also records the late-critic state guard described above.

## Decision

**Final decision: Ready** for the gated A3 planning package only. The ADR received human approval for planning; the planned validation findings were approved for package assembly. This does not authorize implementation. Business decisions listed as open in the ADR and implementation plan must be resolved before coding, and no tests have been run.
