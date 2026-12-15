# Business Rules Catalog

| Rule | Evidence |
|---|---|
| New booking honors 45-minute travel buffer. | TechnicianAvailabilityService.TRAVEL_BUFFER_MINUTES |
| Booking conflict is HTTP 409. | JobController catches IllegalStateException |
| Unknown technician is HTTP 404. | JobController catches IllegalArgumentException |
| Tenant identity comes from authenticated API key. | TenantApiKeyFilter, TenantContext |
| Ticket/attachment/note text is untrusted. | Feature 3 ADR and RefundDecisionCritic |
| Critic outcome is PASS, FAIL, or RETRY. | RefundDecisionCritic.evaluate |
| Second failed critic validation routes to human. | SupportService.evaluateRefund, Feature 3 ADR |
| Feature budget warns at 80% and blocks at 100%. | application.properties, budgetStatus |
| Failed attempts/revisions consume feature budget. | Feature 3 ADR and attempt persistence |
| Actual Copilot usage is available only when host reports it. | validateUsageSource, COPILOT_REPORTED |
| Actual usage must not be fabricated. | Feature 3 ADR |
| Local ledger entry is not a payment. | Feature 3 spec and refund summary |
| Phase failure is reported without stopping final report. | copilot-pipeline-runner.cjs |
