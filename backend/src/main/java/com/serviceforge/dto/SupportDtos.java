package com.serviceforge.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public final class SupportDtos {
    private SupportDtos() {
    }

    public record TicketRequest(
            @NotBlank String title,
            @NotBlank String body,
            String notes,
            List<@NotBlank String> attachmentTexts,
            @NotBlank String reasonCode,
            @NotBlank String customerReference) {
    }

    public record Ticket(
            String id,
            String title,
            String body,
            String notes,
            List<String> attachmentTexts,
            String reasonCode,
            String customerReference,
            boolean customerValidated,
            boolean injectionDetected,
            Instant createdAt) {
    }

    public record CustomerValidationRequest(@NotBlank String validationReference) {
    }

    public record CustomerValidationAudit(
            String ticketId,
            String validationReferenceHash,
            String validatedBy,
            Instant validatedAt) {
    }

    public record KnowledgeArticleRequest(
            String id,
            @NotBlank String title,
            @NotBlank String body,
            @NotBlank String accessLevel,
            boolean refundPolicy,
            List<String> eligibleReasonCodes,
            @DecimalMin(value = "0.00", inclusive = true) BigDecimal maxRefundAmount) {
    }

    public record KnowledgeArticle(
            String id,
            String title,
            String body,
            String accessLevel,
            boolean refundPolicy,
            List<String> eligibleReasonCodes,
            BigDecimal maxRefundAmount,
            Instant createdAt) {
    }

    public record RefundDecisionRequest(
            @NotNull @DecimalMin(value = "0.01") BigDecimal amount,
            String currency,
            @NotBlank String rationale,
            @NotEmpty List<@NotBlank String> evidenceArticleIds) {
    }

    public record RefundDecision(
            String id,
            String ticketId,
            BigDecimal amount,
            String rationale,
            String currency,
            String status,
            String criticOutcome,
            BigDecimal confidence,
            List<String> reasonCodes,
            List<String> evidenceArticleIds,
            boolean localLedgerRecorded,
            int criticFailureCount,
            boolean routeToHuman,
            String customerMessage,
            String requestFingerprint,
            Instant createdAt,
            String supervisorReason) {
    }

    public record ReviewRequest(
            @NotNull Boolean approved,
            @NotBlank String reason,
            List<@NotBlank String> evidenceArticleIds) {
    }

    public record DraftRequest(@NotBlank String content) {
    }

    public record DraftResponse(boolean blocked, String content, List<String> findings) {
    }

    public record KnowledgeSearchResponse(List<KnowledgeArticle> articles, boolean truncated) {
    }

    public record ExecutionRequest(@NotBlank String featureId, @NotBlank String source) {
    }

    public record Execution(
            String id,
            String featureId,
            String source,
            String status,
            Instant createdAt,
            Instant completedAt) {
    }

    public record AttemptRequest(
            @NotBlank String agentType,
            @Positive int attemptNumber,
            @NotBlank String status,
            String failureCategory,
            Instant retryAt,
            @PositiveOrZero long estimatedInputTokens,
            @PositiveOrZero long estimatedOutputTokens,
            @PositiveOrZero long estimatedCachedInputTokens,
            @PositiveOrZero Long actualInputTokens,
            @PositiveOrZero Long actualOutputTokens,
            @PositiveOrZero Long actualCachedInputTokens,
            String provider,
            String model,
            String usageSource) {
    }

    public record Attempt(
            String id,
            String executionId,
            String agentType,
            int attemptNumber,
            String status,
            String failureCategory,
            Instant retryAt,
            long estimatedInputTokens,
            long estimatedOutputTokens,
            long estimatedCachedInputTokens,
            Long actualInputTokens,
            Long actualOutputTokens,
            Long actualCachedInputTokens,
            String actualUsageStatus,
            String provider,
            String model,
            String usageSource,
            Instant createdAt) {
    }

    public record ExecutionUsage(
            String executionId,
            String actualUsageStatus,
            Long actualInputTokens,
            Long actualOutputTokens,
            Long actualCachedInputTokens,
            long estimatedInputTokens,
            long estimatedOutputTokens,
            long estimatedCachedInputTokens,
            long featureBudget,
            double consumedRatio,
            String budgetStatus,
            Instant updatedAt) {
    }

    public record UsageSummary(
            String featureId,
            String actualUsageStatus,
            long estimatedInputTokens,
            long estimatedOutputTokens,
            long estimatedCachedInputTokens,
            Long actualInputTokens,
            Long actualOutputTokens,
            Long actualCachedInputTokens,
            long featureBudget,
            double consumedRatio,
            String budgetStatus,
            String costStatus,
            BigDecimal estimatedCost,
            String actualCostStatus,
            BigDecimal actualCost,
            String currency,
            long executionCount,
            long attemptCount) {
    }

    public record RefundReviewSummary(
            long localLedgerEntries,
            BigDecimal localLedgerTotal,
            long pendingReviews,
            String paymentStatus) {
    }
}
