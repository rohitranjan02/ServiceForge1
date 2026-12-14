# review-tools-copilot Plugin Inventory

| Included file | Purpose |
|---|---|
| `plugin.json` | Copilot/VS Code native plugin manifest and version. |
| `.mcp.json` | Native MCP route with runtime authentication outside config. |
| `mcp.json` | Agent Plugins v1 MCP route; Copilot CLI reads this file. |
| `hooks.json` | Copilot pre-tool-use secret scan configuration. |
| `skills/create-pr/SKILL.md` | Explicit draft-PR side-effect boundary. |
| `skills/review-pr/SKILL.md` | Remote PR review procedure. |
| `agents/pr-reviewer.agent.md` | Read-only PR review agent with pending-review transaction. |
| `instructions/review-checklist.instructions.md` | Packaged copy of the committed C2 checklist. |
| `scripts/pre-tool-use.cjs` | Safe pre-write secret scanner. |
| `scripts/review-gate.cjs` | Deterministic review report gate. |
| `PLUGIN_INVENTORY.md` | Complete included-file inventory. |
| `README.md` | Install, discovery, invocation, and update procedure. |

Application source, tests, generated reports, screenshots, plans, environment files, credentials, and resolved secrets are excluded. No path points outside the plugin directory.
