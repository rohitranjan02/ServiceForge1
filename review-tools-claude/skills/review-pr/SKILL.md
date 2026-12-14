---
name: review-pr
description: Review a GitHub pull request through the C2 checklist and submit one coherent pending review.
---

# Review Pull Request

Before reviewing, read the packaged C2 checklist at `../../instructions/review-checklist.instructions.md` by exact path.

## Required transaction

1. Fetch PR metadata, changed files, and remote diff with read-only GitHub MCP tools.
2. Create one pending review with `github/pull_request_review_write(method: create)`.
3. Add each valid finding with `github/add_comment_to_pending_review`, anchored to a changed file and diff line.
4. Submit the pending review with `github/pull_request_review_write(method: submit_pending)`.

Do not edit code, commit, push, create branches, merge, or create a PR. Missing Jira, checklist, diff, or hook evidence means No-Ship; do not invent requirements.
