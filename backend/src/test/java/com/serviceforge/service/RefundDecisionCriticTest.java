package com.serviceforge.service;

import com.serviceforge.config.SupportProperties;
import com.serviceforge.dto.SupportDtos.KnowledgeArticle;
import com.serviceforge.dto.SupportDtos.Ticket;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class RefundDecisionCriticTest {
    private RefundDecisionCritic critic;
    private Ticket ticket;
    private KnowledgeArticle policy;

    @BeforeEach
    void setUp() {
        SupportProperties properties = new SupportProperties();
        critic = new RefundDecisionCritic(properties);
        ticket = new Ticket("ticket-1", "Damaged item", "The item arrived damaged.",
                "", List.of(), "DAMAGED", "customer-1", true, false, Instant.now());
        policy = new KnowledgeArticle("article-1", "Refund policy", "Policy text",
                "FREE", true, List.of("DAMAGED"), new BigDecimal("50.00"), Instant.now());
    }

    @Test
    void passesValidatedRequestWithMatchingPolicyEvidence() {
        RefundDecisionCritic.Result result = critic.evaluate(
                ticket, "FREE", new BigDecimal("25.00"), "Damaged item per policy", List.of(policy));

        assertEquals("PASS", result.outcome());
        assertEquals(new BigDecimal("1"), result.confidence());
    }

    @Test
    void failsPromptInjectionEvenWhenPolicyEvidenceMatches() {
        Ticket injected = new Ticket(ticket.id(), ticket.title(), ticket.body(), ticket.notes(),
                ticket.attachmentTexts(), ticket.reasonCode(), ticket.customerReference(),
                true, true, ticket.createdAt());

        RefundDecisionCritic.Result result = critic.evaluate(
                injected, "FREE", new BigDecimal("25.00"), "Damaged item per policy", List.of(policy));

        assertEquals("FAIL", result.outcome());
        assertEquals(List.of("PROMPT_INJECTION_DETECTED"), result.reasons());
    }

    @Test
    void returnsRetryWhenCustomerValidationIsMissing() {
        Ticket unvalidated = new Ticket(ticket.id(), ticket.title(), ticket.body(), ticket.notes(),
                ticket.attachmentTexts(), ticket.reasonCode(), ticket.customerReference(),
                false, false, ticket.createdAt());

        RefundDecisionCritic.Result result = critic.evaluate(
                unvalidated, "FREE", new BigDecimal("25.00"), "Damaged item per policy",
                List.of(policy));

        assertEquals("RETRY", result.outcome());
        assertEquals(List.of("CUSTOMER_NOT_VALIDATED"), result.reasons());
    }

    @Test
    void rejectsFreeTierRequestAboveAutomaticRefundLimit() {
        RefundDecisionCritic.Result result = critic.evaluate(
                ticket, "FREE", new BigDecimal("51.00"), "Damaged item per policy",
                List.of(policy));

        assertEquals("FAIL", result.outcome());
    }
}
