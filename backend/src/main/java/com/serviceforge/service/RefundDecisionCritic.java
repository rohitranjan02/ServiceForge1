package com.serviceforge.service;

import com.serviceforge.config.SupportProperties;
import com.serviceforge.dto.SupportDtos.KnowledgeArticle;
import com.serviceforge.dto.SupportDtos.Ticket;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Component
public class RefundDecisionCritic {
    public record Result(String outcome, BigDecimal confidence, List<String> reasons,
                         List<KnowledgeArticle> evidence) {
    }

    private final SupportProperties properties;

    public RefundDecisionCritic(SupportProperties properties) {
        this.properties = properties;
    }

    public Result evaluate(Ticket ticket, String tier, BigDecimal amount, String rationale,
                           List<KnowledgeArticle> articles) {
        List<String> reasons = new ArrayList<>();
        boolean missingRequired = ticket.id() == null || ticket.id().isBlank()
                || ticket.reasonCode() == null || ticket.reasonCode().isBlank()
                || ticket.customerReference() == null || ticket.customerReference().isBlank()
                || rationale == null || rationale.isBlank();
        if (missingRequired) reasons.add("REQUIRED_FIELDS_MISSING");
        List<KnowledgeArticle> entitled = articles.stream()
                .filter(article -> isEntitled(tier, article))
                .toList();
        if (amount == null) {
            reasons.add("INVALID_REFUND_AMOUNT");
            return new Result("FAIL", BigDecimal.ZERO, List.copyOf(reasons), entitled);
        }
        if (amount.signum() <= 0) reasons.add("INVALID_REFUND_AMOUNT");
        if (ticket.injectionDetected()) reasons.add("PROMPT_INJECTION_DETECTED");
        if (!ticket.customerValidated()) reasons.add("CUSTOMER_NOT_VALIDATED");
        if (amount.compareTo(properties.getRefund().getSupervisorLimit()) > 0) {
            reasons.add("HUMAN_APPROVAL_REQUIRED_ABOVE_LIMIT");
        }
        if ("FREE".equalsIgnoreCase(tier)
                && amount.compareTo(properties.getRefund().getAutoLimit()) > 0) {
            reasons.add("FREE_TIER_REFUND_LIMIT_EXCEEDED");
        }

        List<KnowledgeArticle> policies = entitled.stream()
                .filter(KnowledgeArticle::refundPolicy)
                .filter(article -> article.eligibleReasonCodes() != null
                        && article.eligibleReasonCodes().contains(ticket.reasonCode()))
                .filter(article -> article.maxRefundAmount() != null
                        && amount.compareTo(article.maxRefundAmount()) <= 0)
                .toList();
        if (policies.isEmpty()) reasons.add("POLICY_EVIDENCE_NOT_FOUND");
        if (articles.size() != entitled.size()) reasons.add("TENANT_ENTITLEMENT_VIOLATION");

        boolean failed = ticket.injectionDetected()
                || amount.signum() <= 0
                || amount.compareTo(properties.getRefund().getSupervisorLimit()) > 0
                || ("FREE".equalsIgnoreCase(tier)
                    && amount.compareTo(properties.getRefund().getAutoLimit()) > 0)
                || articles.size() != entitled.size();
        boolean retry = policies.isEmpty() || !ticket.customerValidated() || missingRequired;
        String outcome = failed ? "FAIL" : retry ? "RETRY" : "PASS";
        BigDecimal confidence = "PASS".equals(outcome)
                ? BigDecimal.ONE
                : new BigDecimal("0.00");
        if ("PASS".equals(outcome)
                && confidence.doubleValue() < properties.getRefund().getConfidenceThreshold()) {
            reasons.add("CONFIDENCE_BELOW_THRESHOLD");
            outcome = "FAIL";
        }
        return new Result(outcome, confidence, List.copyOf(reasons), entitled);
    }

    private boolean isEntitled(String tier, KnowledgeArticle article) {
        return "FREE".equalsIgnoreCase(article.accessLevel())
                || "ENTERPRISE".equalsIgnoreCase(tier)
                && "ENTERPRISE".equalsIgnoreCase(article.accessLevel());
    }
}
