# review-tools-copilot

GitHub Copilot in VS Code plugin for deliberate draft PR creation and checklist-driven remote PR review.

## Version and native edge

- Plugin version: `1.0.1`
- Native manifest: root `plugin.json`
- VS Code version used: `1.150.0`
- Agent hooks and slash-command behavior are Copilot/VS Code-specific; they are not claimed to be identical in Claude Code.

## Local installation

1. Set `chat.plugins.enabled` to `true`.
2. Register this plugin through workspace `.vscode/settings.json` with `chat.pluginLocations` pointing to the absolute plugin directory.
3. Open Extensions, search `@agentPlugins`, or use Chat → gear → Agent Customizations → Plugins.
4. Confirm `review-tools-copilot` appears under Agent Plugins - Installed.
5. Enable it and invoke `skills/create-pr` or select `agents/pr-reviewer.agent.md`.

The repository `.vscode/settings.json` contains the local plugin location. The plugin includes both `mcp.json` for Agent Plugins v1 and `.mcp.json` for the documented native MCP route. Authentication remains outside committed configuration.

## Update readiness

Bump `plugin.json` version, make a safe source change, then use Extensions: Check for Extension Updates. The initial version was `1.0.0`; the safe update is recorded as `1.0.1`.

## Remote shipping evidence

- Draft PR: https://github.com/rohitranjan02/ServiceForge1/pull/2
- Submitted review: https://github.com/rohitranjan02/ServiceForge1/pull/2#pullrequestreview-6333353315
- Inline finding: https://github.com/rohitranjan02/ServiceForge1/pull/2#discussion_r4915192477

## Validation evidence

- `node --check scripts/pre-tool-use.cjs scripts/review-gate.cjs` validates the copied scripts.
- The plugin UI discovery step is environment-dependent. VS Code `1.150.0` was used; Copilot plugin v1.0.1 was installed and the review-pr skill was invoked successfully.
