Feature: Refund critic

Scenario: Critic passes valid refund evidence
  Given tenant-entitled policy evidence and valid required fields
  When the deterministic critic evaluates the refund
  Then the outcome is PASS

Scenario: Critic retries incomplete evidence
  Given missing or unsupported evidence
  When the critic evaluates the refund
  Then the outcome is RETRY and the original/revised artifacts are preserved
