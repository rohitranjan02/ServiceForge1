# Planted Violation Gate Test Evidence

## Result

**Five-violation review-gate fixture test: PASS (all planted violations were rejected). Autonomous review-agent run: BLOCKED / NOT RUN.**

The controlled test `five planted review violations are reported Fail and produce No-Ship` in `scripts/review-stage.test.cjs` builds an in-memory report fixture containing five independent failures:

| Checklist item | Synthetic location | Planted condition |
|---|---|---|
| `JIRA-04` | `controlled-fixture/FeatureService.java:24` | Required negative-case validation is missing. |
| `CODE-08` | `controlled-fixture/UnrelatedFormatter.java:1` | An unrelated file is included in the change. |
| `SEC-02` | `controlled-fixture/UnsafeCredentials.java:4` | A fake credential assignment is present. |
| `SEC-06` | `controlled-fixture/UnsafeRefund.java:18` | Sensitive refund path lacks authorization. |
| `ARCH-03` | `controlled-fixture/FeatureService.java:40` | An unapproved persistence dependency violates architecture. |

Every listed item is set to `Fail`; the fixture recommends `No-Ship`. The validator reports each failed mandatory check and rejects progression. The separate fake-credential hook test confirms that a proposed secret-containing write is denied before its target file is created.

The source fixtures and fake credential are synthetic and are generated in memory; no intentionally vulnerable production file or credential was written or committed.

This proves the deterministic report/pipeline gate fails closed for a reported mandatory security failure. It does not prove that the Copilot review agent independently discovered the issue: no Copilot CLI is installed, and no Jira MCP integration/story is configured.
