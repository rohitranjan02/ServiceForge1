---
name: create-pr
description: Deliberately create a draft pull request through GitHub MCP.
---

# Create Draft Pull Request

This skill creates a remote side effect only when explicitly invoked by a user or orchestrator.

## Required confirmations

Before calling GitHub MCP, confirm:

- source/head branch;
- target/base branch;
- repository owner and name;
- draft status (`true`);
- title and body.

The body must summarize the Feature-2 change, related story, test status, and C2 review outcome. Never infer a story ID or review result.

## Invocation boundary

Call `github/create_pull_request` with `draft: true`. Do not merge, push, create a branch, or create a PR automatically. Return the real PR URL and number from the tool response.

## Failure handling

If the branch is absent remotely, stop and report the exact blocker. Do not generate a Markdown PR body as a substitute for the remote operation.
