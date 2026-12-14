# AI Use Log — Code Review and Shipping Stage

## C2 Summary

- Created the mandatory five-area review checklist.
- Added a read-only Copilot review agent that loads the checklist by exact path and uses Jira read-only MCP only.
- Added a pre-write secrets hook and deterministic tests for blocking a fake credential write.
- Added a report gate and five planted violation fixtures.
- Added an explicit QA -> review -> PR handoff.

## C3 Summary

- Target repository: https://git.epam.com/rohit_ranjan1/serviceforge
- EPAM PR, submitted review, and inline-comment evidence remain pending because `git.epam.com` is unreachable from this environment.

- Added a deliberate `create-pr` skill with explicit source, base, repository, draft, and side-effect confirmations.
- Added a read-only PR reviewer that loads the C2 checklist, fetches remote PR metadata/diff, creates one pending review, adds line-anchored findings, and submits the review.
- Added portable `review-tools`, Copilot VS Code `review-tools-copilot`, and Claude `review-tools-claude` plugin roots.
- Configured the official GitHub MCP endpoint without committed credentials.
- Added plugin inventories that exclude application source, tests, reports, plans, environment files, credentials, and resolved secrets.

## Local Plugin Evidence

- VS Code version: `1.150.0`.
- Copilot plugin install: `copilot plugin install ./review-tools-copilot` succeeded; `copilot plugin list` reported `review-tools-copilot (v1.0.1)`.
- Copilot plugin invocation: `copilot --plugin-dir ./review-tools-copilot -p "Invoke the review-pr skill..."` returned the required first action to read `.github/instructions/review-checklist.instructions.md` by exact path.
- Claude plugin validation: `claude plugin validate ./review-tools-claude` passed with warnings for the plugin name, icon, privacy URL, and marketplace install advice.
- Claude sideload: `claude --plugin-dir ./review-tools-claude -p "Reply OK"` was blocked because the local Claude CLI was not logged in. The validation and manifest discovery path were exercised; invocation remains an environment limitation.
- Update readiness: plugin version was bumped from `1.0.0` to `1.0.1`; Copilot plugin was reinstalled. Claude `/reload-plugins` is documented for the sideloaded session, but could not be executed while the CLI was logged out.

## Reflection

- **What did the review agent catch that QA structurally could not?** QA proves selected tests pass. The review agent additionally inspects actual implementation paths, security boundaries, architecture drift, scope creep, committed rules, and exact-diff hook results.
- **If the clean first run caught nothing — is the code clean, or is the checklist too soft?** A clean first run is not proof of cleanliness. The checklist is fail-closed: missing evidence, unavailable Jira, stale hook evidence, or unresolved decisions become `Needs Human Decision`/`No-Ship` rather than `Pass`.
- **Which AC came closest to being satisfied only superficially?** The exact-available-quantity AC is closest to superficial because a final quantity assertion can pass while the implementation still has a mutation/validation flaw. The review must inspect the actual issue path, boundary handling, and unchanged-stock behavior.

## Limitation

The current checkout did not contain the C1 Feature-2 source diff or a working Jira MCP connection. The local C2 report remains `UNASSIGNED-parts-reservation-review.md` with `No-Ship`. The delivery target is the EPAM repository at `https://git.epam.com/rohit_ranjan1/serviceforge`; GitHub.com PR evidence is not the requested target.
