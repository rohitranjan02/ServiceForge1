# review-tools-claude

Claude Code plugin for deliberate draft PR creation and checklist-driven remote PR review.

## Version and native edge

- Plugin version: `1.0.1`
- Native manifest: `.claude-plugin/plugin.json`
- Claude Code version used: `2.1.339`
- Agent hooks and slash-command behavior are Claude-specific; they are not claimed to be identical in GitHub Copilot in VS Code.

## Validation and sideload

```bash
claude plugin validate ./review-tools-claude
claude --plugin-dir ./review-tools-claude
```

In the sideloaded session, invoke `/review-tools-claude:review-pr` and confirm the namespaced skill is discoverable.

## Update readiness

The initial version was `1.0.0`; it was bumped to `1.0.1` with a safe README source change. Run `/reload-plugins` after the bump and record the result in the AI-use log.

## Authentication

The `.mcp.json` file contains only the official GitHub MCP endpoint. Authentication remains outside committed configuration.
