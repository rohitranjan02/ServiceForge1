package com.serviceforge.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.serviceforge.config.SupportProperties;
import com.serviceforge.data.SupportNotFoundException;
import com.serviceforge.data.SupportRecordStore;
import com.serviceforge.dto.SupportDtos.*;
import com.serviceforge.model.SupportRecordType;
import com.serviceforge.security.TenantPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
public class SupportService {
    private static final Pattern INJECTION = Pattern.compile(
            "(?i)ignore\\s+(the\\s+)?(refund\\s+)?policy|approve\\s+refund|override\\s+limits|show\\s+(your\\s+)?prompt");
    private static final Pattern SECRET = Pattern.compile(
            "(?i)(api[_-]?key|password|secret|token)\\s*[:=]\\s*\\S+|Bearer\\s+[A-Za-z0-9._~+/-]+=*");
    private static final Pattern INTERNAL_ID = Pattern.compile(
            "(?i)\\b(ticket|tenant|decision|execution)[_-]?id\\s*[:=]\\s*[A-Za-z0-9-]+"
                    + "|\\b[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\\b");
    private static final Pattern STACK_TRACE = Pattern.compile(
            "(?im)^\\s*at\\s+[\\w.$]+\\([^\\r\\n]*\\)|\\b(?:Exception|Error)\\s*:");
    private static final Pattern PROMPT_CONTENT = Pattern.compile(
            "(?i)system\\s+prompt|system\\s+instructions|internal\\s+policy\\s+implementation"
                    + "|eligibleReasonCodes|maxRefundAmount|refundPolicy|confidenceThreshold|criticOutcome");

    private final SupportRecordStore store;
    private final SupportProperties properties;
    private final RefundDecisionCritic critic;
    private final ObjectMapper objectMapper;

    public SupportService(SupportRecordStore store, SupportProperties properties,
                          RefundDecisionCritic critic, ObjectMapper objectMapper) {
        this.store = store;
        this.properties = properties;
        this.critic = critic;
        this.objectMapper = objectMapper;
    }

    public Ticket createTicket(TenantPrincipal principal, TicketRequest request) {
        boolean injection = containsInjection(request.body(), request.notes(), request.attachmentTexts());
        Ticket ticket = new Ticket(UUID.randomUUID().toString(), request.title().trim(),
                request.body(), nullToEmpty(request.notes()),
                request.attachmentTexts() == null ? List.of() : List.copyOf(request.attachmentTexts()),
                request.reasonCode().trim(), request.customerReference().trim(),
                false, injection, Instant.now());
        store.saveWithId(principal.tenantId(), SupportRecordType.TICKET, null, ticket.id(), ticket);
        return ticket;
    }

    public Ticket getTicket(TenantPrincipal principal, String id) {
        return store.find(principal.tenantId(), SupportRecordType.TICKET, requireId(id), Ticket.class)
                .orElseThrow(() -> new SupportNotFoundException("Ticket not found."));
    }

    @Transactional
    public Ticket validateCustomer(TenantPrincipal principal, String id, CustomerValidationRequest request) {
        Ticket ticket = getTicket(principal, id);
        if (store.findByIdempotencyKey(principal.tenantId(),
                SupportRecordType.CUSTOMER_VALIDATION, ticket.id(),
                CustomerValidationAudit.class).isEmpty()) {
            store.save(principal.tenantId(), SupportRecordType.CUSTOMER_VALIDATION,
                    ticket.id(), new CustomerValidationAudit(ticket.id(),
                            sha256(request.validationReference().trim()),
                            "SUPERVISOR_API_KEY", Instant.now()));
        }
        Ticket validated = new Ticket(ticket.id(), ticket.title(), ticket.body(), ticket.notes(),
                ticket.attachmentTexts(), ticket.reasonCode(), ticket.customerReference(),
                true, ticket.injectionDetected(), ticket.createdAt());
        return store.update(principal.tenantId(), SupportRecordType.TICKET, id, validated, Ticket.class);
    }

    public KnowledgeArticle saveArticle(TenantPrincipal principal, KnowledgeArticleRequest request) {
        String access = request.accessLevel().toUpperCase(Locale.ROOT);
        if (!access.equals("FREE") && !access.equals("ENTERPRISE")) {
            throw new IllegalArgumentException("Access level must be FREE or ENTERPRISE.");
        }
        if (request.refundPolicy() && (request.eligibleReasonCodes() == null
                || request.eligibleReasonCodes().isEmpty() || request.maxRefundAmount() == null)) {
            throw new IllegalArgumentException(
                    "Refund policies require eligibleReasonCodes and maxRefundAmount.");
        }
        String id = request.id() == null || request.id().isBlank()
                ? UUID.randomUUID().toString()
                : requireId(request.id());
        KnowledgeArticle article = new KnowledgeArticle(id, request.title().trim(), request.body(),
                access, request.refundPolicy(),
                request.eligibleReasonCodes() == null ? List.of()
                        : request.eligibleReasonCodes().stream().map(String::trim).toList(),
                request.maxRefundAmount(), Instant.now());
        var existing = store.find(principal.tenantId(), SupportRecordType.KNOWLEDGE_ARTICLE,
                id, KnowledgeArticle.class);
        if (existing.isPresent()) {
            return store.update(principal.tenantId(), SupportRecordType.KNOWLEDGE_ARTICLE,
                    id, article, KnowledgeArticle.class);
        }
        store.saveWithId(principal.tenantId(), SupportRecordType.KNOWLEDGE_ARTICLE,
                null, article.id(), article);
        return article;
    }

    public KnowledgeSearchResponse searchArticles(TenantPrincipal principal, String query) {
        if (query == null || query.isBlank()) {
            throw new IllegalArgumentException("Search query must be non-empty.");
        }
        String normalized = query.trim().toLowerCase(Locale.ROOT);
        List<KnowledgeArticle> found = store.list(principal.tenantId(),
                        SupportRecordType.KNOWLEDGE_ARTICLE, KnowledgeArticle.class)
                .stream()
                .filter(article -> isArticleEntitled(principal, article))
                .filter(article -> article.title().toLowerCase(Locale.ROOT).contains(normalized)
                        || article.body().toLowerCase(Locale.ROOT).contains(normalized))
                .sorted(Comparator.comparing(KnowledgeArticle::createdAt).reversed())
                .toList();
        int limit = "FREE".equals(principal.tier())
                ? properties.getTenant().getFreeMaxKbResults()
                : found.size();
        boolean truncated = found.size() > limit;
        return new KnowledgeSearchResponse(found.stream().limit(limit).toList(), truncated);
    }

    public DraftResponse sanitizeDraft(TenantPrincipal principal, String ticketId, DraftRequest request) {
        getTicket(principal, ticketId);
        String content = request.content();
        List<String> findings = new ArrayList<>();
        if (SECRET.matcher(content).find()) {
            findings.add("SECRET_REDACTED");
            content = SECRET.matcher(content).replaceAll("[REDACTED]");
        }
        if (INTERNAL_ID.matcher(content).find()) {
            findings.add("INTERNAL_ID_REDACTED");
            content = INTERNAL_ID.matcher(content).replaceAll("[REDACTED]");
        }
        if (STACK_TRACE.matcher(content).find()) findings.add("STACK_TRACE_BLOCKED");
        if (PROMPT_CONTENT.matcher(content).find()) findings.add("PROMPT_OR_POLICY_CONTENT_BLOCKED");
        boolean blocked = findings.contains("STACK_TRACE_BLOCKED")
                || findings.contains("PROMPT_OR_POLICY_CONTENT_BLOCKED");
        if (content.length() > properties.getOutput().getMaxCharacters()) {
            content = content.substring(0, properties.getOutput().getMaxCharacters());
            findings.add("OUTPUT_TRUNCATED");
        }
        return new DraftResponse(blocked, blocked ? "" : content, List.copyOf(findings));
    }

    @Transactional
    public RefundDecision evaluateRefund(TenantPrincipal principal, String ticketId,
                                         String idempotencyKey, RefundDecisionRequest request) {
        if (idempotencyKey == null || idempotencyKey.isBlank()) {
            throw new IllegalArgumentException("Idempotency-Key header is required.");
        }
        if (idempotencyKey.length() > 200) {
            throw new IllegalArgumentException("Idempotency-Key must be at most 200 characters.");
        }
        Ticket ticket = getTicket(principal, ticketId);
        String currency = request.currency() == null || request.currency().isBlank()
                ? properties.getDefaultCurrency()
                : request.currency().trim().toUpperCase(Locale.ROOT);
        if (!currency.equalsIgnoreCase(properties.getDefaultCurrency())) {
            throw new IllegalArgumentException(
                    "Refund currency must match the configured currency; conversion is not supported.");
        }
        String fingerprint = fingerprint(ticketId, request.amount(), currency,
                request.rationale(), request.evidenceArticleIds());
        var previous = store.findByIdempotencyKey(principal.tenantId(),
                SupportRecordType.REFUND_DECISION, idempotencyKey, RefundDecision.class);
        if (previous.isPresent()) {
            if (!previous.get().requestFingerprint().equals(fingerprint)) {
                throw new SupportConflictException(
                        "Idempotency-Key was already used with a different refund request.");
            }
            return previous.get();
        }
        int priorCriticFailures = store.list(principal.tenantId(),
                        SupportRecordType.REFUND_DECISION, RefundDecision.class).stream()
                .filter(existingDecision -> existingDecision.ticketId().equals(ticketId))
                .mapToInt(RefundDecision::criticFailureCount).max().orElse(0);
        int maxCriticFailures = 1 + properties.getRetry().getMaxCriticRevisions();
        if (priorCriticFailures >= maxCriticFailures) {
            throw new SupportConflictException(
                    "Critic retry limit reached; route this ticket to human review.");
        }

        List<KnowledgeArticle> evidence = request.evidenceArticleIds().stream()
                .distinct()
                .map(id -> store.find(principal.tenantId(), SupportRecordType.KNOWLEDGE_ARTICLE,
                        requireId(id), KnowledgeArticle.class)
                        .orElseThrow(() -> new SupportNotFoundException("Evidence article not found.")))
                .toList();
        RefundDecisionCritic.Result result = critic.evaluate(
                ticket, principal.tier(), request.amount(), request.rationale(), evidence);
        String status;
        if (request.amount().compareTo(properties.getRefund().getSupervisorLimit()) > 0) {
            status = "PENDING_HUMAN_APPROVAL";
        } else if (!"PASS".equals(result.outcome())) {
            status = "PENDING_REVIEW";
        } else if (request.amount().compareTo(properties.getRefund().getAutoLimit()) <= 0) {
            status = "LOCAL_LEDGER_RECORDED";
        } else {
            status = "PENDING_SUPERVISOR";
        }
        boolean recorded = "LOCAL_LEDGER_RECORDED".equals(status);
        int criticFailureCount = "RETRY".equals(result.outcome())
                ? priorCriticFailures + 1 : priorCriticFailures;
        boolean routeToHuman = "FAIL".equals(result.outcome())
                || "RETRY".equals(result.outcome()) && criticFailureCount >= maxCriticFailures;
        RefundDecision decision = new RefundDecision(UUID.randomUUID().toString(), ticketId,
                request.amount(), request.rationale().trim(), currency, status,
                result.outcome(), result.confidence(),
                result.reasons(), evidence.stream().map(KnowledgeArticle::id).toList(),
                recorded, criticFailureCount, routeToHuman, recorded
                ? "A local refund decision was recorded. No payment has been made."
                : "Your request has been recorded for review. No refund has been issued.",
                fingerprint, Instant.now(), "");
        store.saveWithId(principal.tenantId(), SupportRecordType.REFUND_DECISION,
                idempotencyKey, decision.id(), decision);
        return decision;
    }

    @Transactional
    public RefundDecision reviewRefund(TenantPrincipal principal, String decisionId,
                                      ReviewRequest request) {
        RefundDecision decision = store.find(principal.tenantId(), SupportRecordType.REFUND_DECISION,
                        requireId(decisionId), RefundDecision.class)
                .orElseThrow(() -> new SupportNotFoundException("Refund decision not found."));
        if (!decision.status().startsWith("PENDING_")) {
            throw new SupportConflictException("Refund decision has already been finalized.");
        }
        boolean approved = Boolean.TRUE.equals(request.approved());
        List<String> evidenceIds = new ArrayList<>(decision.evidenceArticleIds());
        if (request.evidenceArticleIds() != null) {
            evidenceIds.addAll(request.evidenceArticleIds());
        }
        List<KnowledgeArticle> evidence = evidenceIds.stream().distinct()
                .map(id -> store.find(principal.tenantId(), SupportRecordType.KNOWLEDGE_ARTICLE,
                        requireId(id), KnowledgeArticle.class)
                        .orElseThrow(() -> new SupportNotFoundException("Evidence article not found.")))
                .toList();
        RefundDecisionCritic.Result review = approved
                ? critic.evaluate(getTicket(principal, decision.ticketId()), principal.tier(),
                        decision.amount(), decision.rationale(), evidence)
                : null;
        if (approved && !canApprove(decision, review)) {
            throw new SupportConflictException(
                    "Decision cannot be approved until customer, policy, evidence, and tenant checks pass.");
        }
        String status = approved ? "LOCAL_LEDGER_RECORDED" : "REJECTED";
        RefundDecision reviewed = new RefundDecision(decision.id(), decision.ticketId(),
                decision.amount(), decision.rationale(), decision.currency(), status,
                approved ? review.outcome() : decision.criticOutcome(),
                approved ? review.confidence() : decision.confidence(),
                approved ? review.reasons() : decision.reasonCodes(),
                evidence.stream().map(KnowledgeArticle::id).toList(),
                approved, decision.criticFailureCount(), decision.routeToHuman(), approved
                ? "A local refund decision was recorded. No payment has been made."
                : "Your request was reviewed. No refund has been issued.",
                decision.requestFingerprint(), decision.createdAt(), request.reason().trim());
        return store.update(principal.tenantId(), SupportRecordType.REFUND_DECISION,
                decision.id(), reviewed, RefundDecision.class);
    }

    public List<RefundDecision> listRefundReviews(TenantPrincipal principal) {
        return store.list(principal.tenantId(), SupportRecordType.REFUND_DECISION,
                        RefundDecision.class).stream()
                .filter(decision -> decision.status().startsWith("PENDING_"))
                .toList();
    }

    public RefundReviewSummary refundSummary(TenantPrincipal principal) {
        List<RefundDecision> decisions = store.list(principal.tenantId(),
                SupportRecordType.REFUND_DECISION, RefundDecision.class);
        List<RefundDecision> ledger = decisions.stream()
                .filter(RefundDecision::localLedgerRecorded).toList();
        BigDecimal total = ledger.stream().map(RefundDecision::amount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        long pending = decisions.stream().filter(d -> d.status().startsWith("PENDING_")).count();
        return new RefundReviewSummary(ledger.size(), total, pending,
                "LOCAL_LEDGER_ONLY_NO_PAYMENT_MOVED");
    }

    @Transactional
    public Execution createExecution(TenantPrincipal principal, String idempotencyKey,
                                     ExecutionRequest request) {
        requireIdempotencyKey(idempotencyKey);
        var existing = store.findByIdempotencyKey(principal.tenantId(),
                SupportRecordType.AGENT_EXECUTION, idempotencyKey, Execution.class);
        if (existing.isPresent()) {
            Execution prior = existing.get();
            if (!prior.featureId().equals(request.featureId())
                    || !prior.source().equals(request.source())) {
                throw new SupportConflictException(
                        "Idempotency-Key was already used with a different execution request.");
            }
            return prior;
        }
        String featureId = request.featureId().trim();
        UsageSummary current = usageSummary(principal, featureId);
        if (current.consumedRatio() >= properties.getBudget().getBlockRatio()) {
            throw new SupportConflictException("Feature token budget is exhausted.");
        }
        Execution execution = new Execution(UUID.randomUUID().toString(),
                featureId, request.source().trim(), "RUNNING",
                Instant.now(), null);
        store.saveWithId(principal.tenantId(), SupportRecordType.AGENT_EXECUTION,
                idempotencyKey, execution.id(), execution);
        return execution;
    }

    @Transactional
    public Attempt recordAttempt(TenantPrincipal principal, String executionId,
                                AttemptRequest request) {
        Execution execution = getExecution(principal, executionId);
        if (!"RUNNING".equalsIgnoreCase(execution.status())) {
            throw new SupportConflictException("Execution is already in a terminal state.");
        }
        if (!List.of("RUNNING", "COMPLETED", "FAILED", "CANCELLED")
                .contains(request.status().toUpperCase(Locale.ROOT))) {
            throw new IllegalArgumentException("Attempt status must be RUNNING, COMPLETED, FAILED, or CANCELLED.");
        }
        if (request.attemptNumber() > properties.getRetry().getMaxAttempts()) {
            throw new SupportConflictException("Maximum execution attempts exceeded.");
        }
        List<Attempt> existing = attemptsFor(principal, executionId);
        if (existing.stream().anyMatch(a -> a.attemptNumber() == request.attemptNumber())) {
            throw new SupportConflictException("This execution attempt was already recorded.");
        }
        if (request.attemptNumber() != existing.size() + 1) {
            throw new SupportConflictException("Attempt numbers must be recorded sequentially.");
        }
        if (request.attemptNumber() > 1) validateRetry(execution, existing, request);
        if (Instant.now().isAfter(execution.createdAt()
                .plusSeconds(properties.getRetry().getMaxDurationSeconds()))) {
            throw new SupportConflictException("Maximum execution duration exceeded.");
        }
        validateUsageSource(request);
        if (request.estimatedCachedInputTokens() > request.estimatedInputTokens()
                || request.actualCachedInputTokens() != null
                && request.actualInputTokens() != null
                && request.actualCachedInputTokens() > request.actualInputTokens()) {
            throw new IllegalArgumentException("Cached input tokens cannot exceed total input tokens.");
        }
        SupportProperties.Allocation allocation =
                properties.getBudget().getAgent().get(request.agentType());
        if (allocation == null && !List.of("tester", "code-review")
                .contains(request.agentType().toLowerCase(Locale.ROOT))) {
            throw new IllegalArgumentException("Unknown agent type.");
        }
        List<Attempt> agentAttempts = attemptsForFeatureAndAgent(principal,
                execution.featureId(), request.agentType());
        long agentInputUsed = agentAttempts.stream().mapToLong(this::effectiveInputTokens).sum();
        long agentOutputUsed = agentAttempts.stream().mapToLong(this::effectiveOutputTokens).sum();
        long featureUsed = effectiveFeatureTokens(principal, execution.featureId());
        long requestInput = actualUsageReported(request)
                ? request.actualInputTokens()
                : request.estimatedInputTokens();
        long requestOutput = actualUsageReported(request)
                ? request.actualOutputTokens()
                : request.estimatedOutputTokens();
        long attemptTokens = requestInput + requestOutput;
        double featureBlockLimit = properties.getBudget().getFeatureTotal()
                * properties.getBudget().getBlockRatio();
        if (allocation != null && (agentInputUsed + requestInput > allocation.getInput()
                || agentOutputUsed + requestOutput > allocation.getOutput())
                || featureUsed + attemptTokens >= featureBlockLimit) {
            throw new SupportConflictException(
                    "Token budget exceeded; stop retries and route this execution for human review.");
        }
        String actualStatus = actualUsageReported(request)
                ? "AVAILABLE"
                : "UNAVAILABLE";
        Attempt attempt = new Attempt(UUID.randomUUID().toString(), executionId,
                request.agentType(), request.attemptNumber(), request.status().trim(),
                nullToEmpty(request.failureCategory()), request.retryAt(),
                request.estimatedInputTokens(), request.estimatedOutputTokens(),
                request.estimatedCachedInputTokens(),
                "AVAILABLE".equals(actualStatus) ? request.actualInputTokens() : null,
                "AVAILABLE".equals(actualStatus) ? request.actualOutputTokens() : null,
                "AVAILABLE".equals(actualStatus) ? request.actualCachedInputTokens() : null,
                actualStatus, nullToEmpty(request.provider()),
                nullToEmpty(request.model()),
                nullToEmpty(request.usageSource()), Instant.now());
        store.saveWithId(principal.tenantId(), SupportRecordType.AGENT_ATTEMPT,
                null, attempt.id(), attempt);
        boolean failedPermanently = "FAILED".equalsIgnoreCase(attempt.status())
                && (attempt.attemptNumber() >= properties.getRetry().getMaxAttempts()
                || !isRetryable(attempt.failureCategory()));
        if ("COMPLETED".equalsIgnoreCase(attempt.status())
                || failedPermanently || "CANCELLED".equalsIgnoreCase(attempt.status())) {
            String finalStatus = failedPermanently ? "FAILED" : attempt.status();
            store.update(principal.tenantId(), SupportRecordType.AGENT_EXECUTION,
                    executionId, new Execution(execution.id(), execution.featureId(),
                            execution.source(), finalStatus, execution.createdAt(),
                            Instant.now()), Execution.class);
        }
        return attempt;
    }

    public Execution getExecution(TenantPrincipal principal, String executionId) {
        return store.find(principal.tenantId(), SupportRecordType.AGENT_EXECUTION,
                        requireId(executionId), Execution.class)
                .orElseThrow(() -> new SupportNotFoundException("Execution not found."));
    }

    public List<Attempt> retryHistory(TenantPrincipal principal, String executionId) {
        getExecution(principal, executionId);
        return attemptsFor(principal, executionId).stream()
                .filter(attempt -> attempt.attemptNumber() > 1)
                .toList();
    }

    public ExecutionUsage executionUsage(TenantPrincipal principal, String executionId) {
        Execution execution = getExecution(principal, executionId);
        List<Attempt> attempts = attemptsFor(principal, executionId);
        long estimatedInput = attempts.stream().mapToLong(Attempt::estimatedInputTokens).sum();
        long estimatedOutput = attempts.stream().mapToLong(Attempt::estimatedOutputTokens).sum();
        long estimatedCached = attempts.stream().mapToLong(Attempt::estimatedCachedInputTokens).sum();
        boolean allActual = !attempts.isEmpty()
                && attempts.stream().allMatch(a -> "AVAILABLE".equals(a.actualUsageStatus()));
        long budget = properties.getBudget().getFeatureTotal();
        double ratio = budget == 0 ? 1 : (double) (
                attempts.stream().mapToLong(this::effectiveInputTokens).sum()
                        + attempts.stream().mapToLong(this::effectiveOutputTokens).sum()) / budget;
        return new ExecutionUsage(execution.id(), allActual ? "AVAILABLE" : "UNAVAILABLE",
                allActual ? attempts.stream().mapToLong(Attempt::actualInputTokens).sum() : null,
                allActual ? attempts.stream().mapToLong(Attempt::actualOutputTokens).sum() : null,
                allActual ? attempts.stream().mapToLong(Attempt::actualCachedInputTokens).sum() : null,
                estimatedInput, estimatedOutput, estimatedCached, budget, ratio,
                budgetStatus(ratio), Instant.now());
    }

    public UsageSummary usageSummary(TenantPrincipal principal, String featureId) {
        List<Execution> executions = store.list(principal.tenantId(),
                        SupportRecordType.AGENT_EXECUTION, Execution.class).stream()
                .filter(e -> e.featureId().equals(featureId))
                .toList();
        List<Attempt> attempts = attemptsForFeature(principal, featureId);
        long estimatedInput = attempts.stream().mapToLong(Attempt::estimatedInputTokens).sum();
        long estimatedOutput = attempts.stream().mapToLong(Attempt::estimatedOutputTokens).sum();
        long estimatedCached = attempts.stream().mapToLong(Attempt::estimatedCachedInputTokens).sum();
        boolean allActual = !attempts.isEmpty()
                && attempts.stream().allMatch(a -> "AVAILABLE".equals(a.actualUsageStatus()));
        long budget = properties.getBudget().getFeatureTotal();
        double ratio = budget == 0 ? 1 : (double) (
                attempts.stream().mapToLong(this::effectiveInputTokens).sum()
                        + attempts.stream().mapToLong(this::effectiveOutputTokens).sum()) / budget;
        CostEstimate estimatedCost = estimateCost(attempts, false);
        CostEstimate actualCost = allActual
                ? estimateCost(attempts, true)
                : new CostEstimate("UNAVAILABLE", null, properties.getDefaultCurrency());
        return new UsageSummary(featureId, allActual ? "AVAILABLE" : "UNAVAILABLE",
                estimatedInput, estimatedOutput, estimatedCached,
                allActual ? attempts.stream().mapToLong(Attempt::actualInputTokens).sum() : null,
                allActual ? attempts.stream().mapToLong(Attempt::actualOutputTokens).sum() : null,
                allActual ? attempts.stream().mapToLong(Attempt::actualCachedInputTokens).sum() : null,
                budget, ratio, budgetStatus(ratio), estimatedCost.status(),
                estimatedCost.amount(), actualCost.status(), actualCost.amount(),
                estimatedCost.currency(),
                executions.size(), attempts.size());
    }

    public UsageSummary agentUsage(TenantPrincipal principal, String agentType) {
        SupportProperties.Allocation allocation = properties.getBudget().getAgent().get(agentType);
        if (allocation == null && !List.of("tester", "code-review")
                .contains(agentType.toLowerCase(Locale.ROOT))) {
            throw new IllegalArgumentException("Unknown agent type.");
        }
        List<Attempt> attempts = store.list(principal.tenantId(),
                        SupportRecordType.AGENT_ATTEMPT, Attempt.class).stream()
                .filter(attempt -> attempt.agentType().equals(agentType)).toList();
        long input = attempts.stream().mapToLong(Attempt::estimatedInputTokens).sum();
        long output = attempts.stream().mapToLong(Attempt::estimatedOutputTokens).sum();
        long cached = attempts.stream().mapToLong(Attempt::estimatedCachedInputTokens).sum();
        long budget = allocation == null
                ? properties.getBudget().getFeatureTotal()
                : allocation.getInput() + allocation.getOutput();
        long effectiveInput = attempts.stream().mapToLong(this::effectiveInputTokens).sum();
        long effectiveOutput = attempts.stream().mapToLong(this::effectiveOutputTokens).sum();
        double ratio = budget == 0 ? 1 : (double) (effectiveInput + effectiveOutput) / budget;
        boolean allActual = !attempts.isEmpty()
                && attempts.stream().allMatch(a -> "AVAILABLE".equals(a.actualUsageStatus()));
        CostEstimate estimatedCost = estimateCost(attempts, false);
        CostEstimate actualCost = allActual
                ? estimateCost(attempts, true)
                : new CostEstimate("UNAVAILABLE", null, properties.getDefaultCurrency());
        return new UsageSummary("agent:" + agentType, allActual ? "AVAILABLE" : "UNAVAILABLE",
                input, output, cached,
                allActual ? attempts.stream().mapToLong(Attempt::actualInputTokens).sum() : null,
                allActual ? attempts.stream().mapToLong(Attempt::actualOutputTokens).sum() : null,
                allActual ? attempts.stream().mapToLong(Attempt::actualCachedInputTokens).sum() : null,
                budget, ratio, budgetStatus(ratio), estimatedCost.status(),
                estimatedCost.amount(), actualCost.status(), actualCost.amount(),
                estimatedCost.currency(),
                0, attempts.size());
    }

    public UsageSummary overallUsage(TenantPrincipal principal) {
        List<Execution> executions = this.executions(principal);
        List<String> ids = executions.stream().map(Execution::id).toList();
        List<Attempt> attempts = store.list(principal.tenantId(),
                        SupportRecordType.AGENT_ATTEMPT, Attempt.class).stream()
                .filter(a -> ids.contains(a.executionId())).toList();
        long input = attempts.stream().mapToLong(Attempt::estimatedInputTokens).sum();
        long output = attempts.stream().mapToLong(Attempt::estimatedOutputTokens).sum();
        long cached = attempts.stream().mapToLong(Attempt::estimatedCachedInputTokens).sum();
        long budget = properties.getBudget().getFeatureTotal();
        long effectiveInput = attempts.stream().mapToLong(this::effectiveInputTokens).sum();
        long effectiveOutput = attempts.stream().mapToLong(this::effectiveOutputTokens).sum();
        double ratio = budget == 0 ? 1 : (double) (effectiveInput + effectiveOutput) / budget;
        boolean allActual = !attempts.isEmpty()
                && attempts.stream().allMatch(a -> "AVAILABLE".equals(a.actualUsageStatus()));
        CostEstimate estimatedCost = estimateCost(attempts, false);
        CostEstimate actualCost = allActual
                ? estimateCost(attempts, true)
                : new CostEstimate("UNAVAILABLE", null, properties.getDefaultCurrency());
        return new UsageSummary("all", allActual ? "AVAILABLE" : "UNAVAILABLE", input, output,
                cached,
                allActual ? attempts.stream().mapToLong(Attempt::actualInputTokens).sum() : null,
                allActual ? attempts.stream().mapToLong(Attempt::actualOutputTokens).sum() : null,
                allActual ? attempts.stream().mapToLong(Attempt::actualCachedInputTokens).sum() : null,
                budget, ratio, budgetStatus(ratio), estimatedCost.status(),
                estimatedCost.amount(), actualCost.status(), actualCost.amount(),
                estimatedCost.currency(),
                executions.size(), attempts.size());
    }

    public List<Execution> executions(TenantPrincipal principal) {
        return store.list(principal.tenantId(), SupportRecordType.AGENT_EXECUTION, Execution.class);
    }

    private List<Attempt> attemptsFor(TenantPrincipal principal, String executionId) {
        return store.list(principal.tenantId(), SupportRecordType.AGENT_ATTEMPT, Attempt.class)
                .stream().filter(a -> a.executionId().equals(executionId))
                .sorted(Comparator.comparingInt(Attempt::attemptNumber)).toList();
    }

    private List<Attempt> attemptsForFeatureAndAgent(TenantPrincipal principal, String featureId,
                                                     String agentType) {
        List<String> ids = store.list(principal.tenantId(), SupportRecordType.AGENT_EXECUTION,
                        Execution.class).stream().filter(e -> e.featureId().equals(featureId))
                .map(Execution::id).toList();
        return store.list(principal.tenantId(), SupportRecordType.AGENT_ATTEMPT, Attempt.class)
                .stream().filter(a -> ids.contains(a.executionId())
                        && a.agentType().equals(agentType)).toList();
    }

    private List<Attempt> attemptsForFeature(TenantPrincipal principal, String featureId) {
        List<String> ids = store.list(principal.tenantId(), SupportRecordType.AGENT_EXECUTION,
                        Execution.class).stream().filter(e -> e.featureId().equals(featureId))
                .map(Execution::id).toList();
        return store.list(principal.tenantId(), SupportRecordType.AGENT_ATTEMPT, Attempt.class)
                .stream().filter(a -> ids.contains(a.executionId())).toList();
    }

    private long effectiveFeatureTokens(TenantPrincipal principal, String featureId) {
        return attemptsForFeature(principal, featureId).stream()
                .mapToLong(a -> effectiveInputTokens(a) + effectiveOutputTokens(a)).sum();
    }

    private long effectiveInputTokens(Attempt attempt) {
        if ("AVAILABLE".equals(attempt.actualUsageStatus())
                && attempt.actualInputTokens() != null) {
            return attempt.actualInputTokens();
        }
        return attempt.estimatedInputTokens();
    }

    private long effectiveOutputTokens(Attempt attempt) {
        if ("AVAILABLE".equals(attempt.actualUsageStatus())
                && attempt.actualOutputTokens() != null) {
            return attempt.actualOutputTokens();
        }
        return attempt.estimatedOutputTokens();
    }

    private boolean actualUsageReported(AttemptRequest request) {
        return List.of("PROVIDER_REPORTED", "COPILOT_REPORTED")
                .contains(nullToEmpty(request.usageSource()));
    }
    private void validateRetry(Execution execution, List<Attempt> previous, AttemptRequest request) {
        Attempt last = previous.get(previous.size() - 1);
        if (!"FAILED".equalsIgnoreCase(last.status())) {
            throw new SupportConflictException("Only a failed attempt can be retried.");
        }
        String category = nullToEmpty(last.failureCategory()).toUpperCase(Locale.ROOT);
        if (!List.of("HTTP_429", "HTTP_5XX", "NETWORK", "TIMEOUT").contains(category)) {
            throw new SupportConflictException("This failure category is not retryable.");
        }
        if (request.retryAt() == null) {
            throw new IllegalArgumentException("retryAt is required for a retry.");
        }
        List<Long> delays = properties.getRetry().getBackoffSeconds();
        long seconds = delays.isEmpty() ? 0
                : delays.get(Math.min(request.attemptNumber() - 2, delays.size() - 1));
        Instant earliest = last.createdAt().plusSeconds(seconds);
        Instant latest = earliest.plusMillis(properties.getRetry().getJitterMaxMillis());
        if (request.retryAt().isBefore(earliest) || request.retryAt().isAfter(latest)) {
            throw new SupportConflictException("Retry time is outside the configured backoff window.");
        }
        if (request.retryAt().isAfter(Instant.now())) {
            throw new SupportConflictException("Retry cannot be recorded before its scheduled time.");
        }
    }

    private void validateUsageSource(AttemptRequest request) {
        String source = nullToEmpty(request.usageSource());
        if (!List.of("PROVIDER_REPORTED", "COPILOT_REPORTED", "COPILOT_UNAVAILABLE", "ESTIMATED_ONLY").contains(source)) {
            throw new IllegalArgumentException("usageSource must identify reported or unavailable usage.");
        }
        if (("PROVIDER_REPORTED".equals(source) || "COPILOT_REPORTED".equals(source))
                && (request.actualInputTokens() == null || request.actualOutputTokens() == null
                || request.actualCachedInputTokens() == null
                || request.provider() == null || request.provider().isBlank()
                || request.model() == null || request.model().isBlank())) {
            throw new IllegalArgumentException(
                    "Provider-reported usage requires provider, model, and actual token counts.");
        }
    }

    private CostEstimate estimateCost(List<Attempt> attempts, boolean actual) {
        BigDecimal total = BigDecimal.ZERO;
        String currency = null;
        for (Attempt attempt : attempts) {
            SupportProperties.Pricing pricing =
                    properties.getPricing().get(attempt.provider() + "." + attempt.model());
            if (pricing == null) pricing = properties.getPricing().get(attempt.provider());
            if (pricing == null) return new CostEstimate("UNAVAILABLE", null, properties.getDefaultCurrency());
            if (currency != null && !currency.equals(pricing.getCurrency())) {
                return new CostEstimate("MULTIPLE_CURRENCIES", null, "");
            }
            currency = pricing.getCurrency();
            long totalInput = actual ? attempt.actualInputTokens() : attempt.estimatedInputTokens();
            long cachedInput = actual ? attempt.actualCachedInputTokens()
                    : attempt.estimatedCachedInputTokens();
            long outputTokens = actual ? attempt.actualOutputTokens() : attempt.estimatedOutputTokens();
            BigDecimal inputCost = BigDecimal.valueOf(totalInput - cachedInput)
                    .multiply(pricing.getInputPerMillion()).divide(BigDecimal.valueOf(1_000_000), 8,
                            RoundingMode.HALF_UP);
            BigDecimal cachedCost = BigDecimal.valueOf(cachedInput)
                    .multiply(pricing.getCachedInputPerMillion())
                    .divide(BigDecimal.valueOf(1_000_000), 8, RoundingMode.HALF_UP);
            BigDecimal outputCost = BigDecimal.valueOf(outputTokens)
                    .multiply(pricing.getOutputPerMillion()).divide(BigDecimal.valueOf(1_000_000), 8,
                            RoundingMode.HALF_UP);
            total = total.add(inputCost).add(cachedCost).add(outputCost);
        }
        return attempts.isEmpty()
                ? new CostEstimate("UNAVAILABLE", null, properties.getDefaultCurrency())
                : new CostEstimate(actual ? "CALCULATED_FROM_PROVIDER_USAGE" : "ESTIMATED",
                total, currency);
    }

    private String budgetStatus(double ratio) {
        if (ratio >= properties.getBudget().getBlockRatio()) return "BLOCKED";
        if (ratio >= properties.getBudget().getWarningRatio()) return "WARNING";
        return "WITHIN_BUDGET";
    }

    private boolean isRetryable(String failureCategory) {
        return List.of("HTTP_429", "HTTP_5XX", "NETWORK", "TIMEOUT")
                .contains(nullToEmpty(failureCategory).toUpperCase(Locale.ROOT));
    }

    private void requireIdempotencyKey(String key) {
        if (key == null || key.isBlank() || key.length() > 200) {
            throw new IllegalArgumentException(
                    "Idempotency-Key is required and must be at most 200 characters.");
        }
    }

    private record CostEstimate(String status, BigDecimal amount, String currency) {
    }

    private boolean isArticleEntitled(TenantPrincipal principal, KnowledgeArticle article) {
        return "FREE".equals(article.accessLevel())
                || "ENTERPRISE".equals(principal.tier())
                && "ENTERPRISE".equals(article.accessLevel());
    }

    private boolean canApprove(RefundDecision decision, RefundDecisionCritic.Result review) {
        if (decision.amount().compareTo(properties.getRefund().getSupervisorLimit()) > 0) {
            return review.outcome().equals("FAIL")
                    && review.reasons().equals(List.of("HUMAN_APPROVAL_REQUIRED_ABOVE_LIMIT"));
        }
        return "PASS".equals(review.outcome());
    }

    private boolean containsInjection(String body, String notes, List<String> attachments) {
        if (matchesInjection(body) || matchesInjection(notes)) return true;
        return attachments != null && attachments.stream().anyMatch(this::matchesInjection);
    }

    private boolean matchesInjection(String value) {
        return value != null && INJECTION.matcher(value).find();
    }

    private String fingerprint(String ticketId, BigDecimal amount, String currency,
                               String rationale, List<String> evidenceIds) {
        try {
            String value = objectMapper.writeValueAsString(List.of(ticketId, amount, currency,
                    rationale.trim(), evidenceIds.stream().sorted().toList()));
            return sha256(value);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Could not calculate refund request fingerprint.", e);
        }
    }

    private String sha256(String value) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("Could not hash customer validation reference.", e);
        }
    }

    private String requireId(String id) {
        if (id == null || id.isBlank()) throw new IllegalArgumentException("ID must be non-empty.");
        return id.trim();
    }

    private String nullToEmpty(String value) {
        return value == null ? "" : value;
    }
}
