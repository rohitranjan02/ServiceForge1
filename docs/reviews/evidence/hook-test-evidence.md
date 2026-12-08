# Pre-Tool Secrets Hook Test Evidence

## Result

**Script contract test: PASS. Native Copilot runtime integration: BLOCKED / NOT RUN.**

The official Copilot documentation describes repository `preToolUse` command hooks and supports a deny response. This repository now contains `.github/hooks/security.json`, but the Copilot CLI is not installed in this environment (`Get-Command copilot` returned `COPILOT_CLI_NOT_FOUND`). No actual Copilot agent session or native hook invocation was available, so this is not evidence that Copilot loaded the repository hook.

## Controlled test

- Test: `preToolUse denies a secret write before the proposed file can be created`
- Test code: `scripts/review-stage.test.cjs`
- Hook handler: `.github/hooks/pre-tool-use.cjs`
- Invocation: Node child process supplied a synthetic `write_file` pre-tool payload with a generated fake password assignment and a unique path under the OS temporary directory.
- Decision: `permissionDecision: deny`; finding type `credential-assignment`; location line `1`.
- Target file: did not exist before invocation and did not exist after the deny result.
- Output: the structured diagnostic contains execution ID, file path, type, line, and `blocked`; the fake value is not printed.
- Cleanup: the test removes only its own unique temporary directory.

This direct handler test verifies scanner and deny-response behavior, but it does not replace the required native Copilot runtime test. Review checklist item `SEC-01` remains `Needs Human Decision` until an actual hook execution record can be tied to the reviewed diff.
