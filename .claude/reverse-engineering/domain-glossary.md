# Domain Glossary

| Code term | Business meaning | Evidence |
|---|---|---|
| Technician | Person assigned to jobs | Technician.java |
| Job | Scheduled customer work with start/end time | Job.java |
| Travel buffer | 45-minute separation around a technician job | TechnicianAvailabilityService |
| Tenant | Authenticated support organization | TenantPrincipal, API-key filter |
| Ticket | Customer support request | SupportDtos.Ticket |
| KB article | Tenant-entitled policy/evidence source | KnowledgeArticle |
| Critic | Deterministic refund policy validator | RefundDecisionCritic |
| Retry | Re-execution of failed/transient attempt | SupportService.validateRetry |
| Attempt | Agent execution record with usage/status | SupportDtos.Attempt |
| Actual usage | Provider/host-reported token counts | usageSource |
| Estimated usage | Caller-supplied estimate | estimatedInputTokens |
| Local ledger entry | Non-monetary refund decision record | Feature 3 spec |
| Phase | One pipeline agent execution | pipeline/copilot-agent-phases.json |
