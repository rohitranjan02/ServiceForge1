Feature: Pipeline review gate

Scenario: Review follows QA
  Given QA completes
  When the orchestrator proceeds
  Then it explicitly invokes the read-only review agent before PR creation

Scenario: Review evidence is incomplete
  Given Jira or exact-diff hook evidence is unavailable
  When review completes
  Then the report is No-Ship and PR progression is blocked
