# review-tools-claude Plugin Inventory

| Included file | Purpose |
|---|---|
| `.claude-plugin/plugin.json` | Claude-native manifest, version, description, and author. |
| `.mcp.json` | Official GitHub MCP endpoint with runtime authentication outside config. |
| `hooks/hooks.json` | Claude PreToolUse secret scan configuration. |
| `skills/create-pr/SKILL.md` | Explicit draft-PR side-effect boundary. |
| `skills/review-pr/SKILL.md` | Remote PR review procedure. |
| `agents/pr-reviewer.md` | Read-only PR review agent with pending-review transaction. |
| `instructions/review-checklist.instructions.md` | Packaged copy of the committed C2 checklist. |
| `scripts/pre-tool-use.cjs` | Safe pre-write secret scanner. |
| `scripts/review-gate.cjs` | Deterministic review report gate. |
| `PLUGIN_INVENTORY.md` | Complete included-file inventory. |
| `README.md` | Validate, sideload, invoke, and update procedure. |
| `LICENSE` | MIT license for plugin directory validation. |

Application source, tests, generated reports, screenshots, plans, environment files, credentials, and resolved secrets are excluded. No path points outside the plugin directory.
