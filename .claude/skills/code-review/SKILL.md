---
name: code-review
description: Independently reviews production changes for correctness, regression risk, and maintainability.
---

# Code Review

Review the production diff independently of its implementation and tests. Do not approve changes solely because automated tests pass.

Check correctness, regression risks, business-rule compliance, input validation, timezone handling, concurrent booking behavior, database or in-memory consistency as applicable, error handling, test coverage, security, and maintainability. Verify that the change follows existing project architecture and does not invent business policy.

Classify each finding as **Critical**, **High**, **Medium**, **Low**, or **Informational**. Include the file and line reference, an explanation of impact, and confidence. If there are no findings, say so and identify any material coverage limitation. A review summary is not human acceptance; do not commit or approve changes.
