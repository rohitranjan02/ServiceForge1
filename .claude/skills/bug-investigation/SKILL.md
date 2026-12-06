---
name: bug-investigation
description: Systematically investigate and reproduce genuine software bugs before changing code.
---

# Bug Investigation

Use this skill before implementing a bug fix.

1. Trace the complete execution path from the external action or input through validation, business logic, and persistence or storage.
2. Identify the responsible business logic and inspect the relevant data models, validation rules, callers, and tests.
3. Reproduce the failure before changing production code. Prefer a focused failing regression test; record the exact input/state and observed versus expected result.
4. Distinguish the root cause from symptoms. Do not suppress errors, add a workaround at an unrelated layer, or silently accept unsafe state.
5. Identify every affected component and any existing product decision or instruction that constrains the fix.
6. Recommend and implement the smallest safe fix consistent with existing architecture and business rules.
7. Check edge cases and regression risks, then run the narrowest relevant tests. Report evidence, changed files, test results, and unresolved limitations.

Do not assume that a bug report fully describes the implementation, or that passing tests prove the behavior is correct.
