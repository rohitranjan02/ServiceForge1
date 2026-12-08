package com.serviceforge.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.serviceforge.config.SupportProperties;
import com.serviceforge.data.SupportNotFoundException;
import com.serviceforge.data.SupportRecordStore;
import com.serviceforge.dto.SupportDtos;
import com.serviceforge.dto.SupportDtos.KnowledgeArticle;
import com.serviceforge.dto.SupportDtos.RefundDecisionRequest;
import com.serviceforge.dto.SupportDtos.Ticket;
import com.serviceforge.model.SupportRecordType;
import com.serviceforge.security.TenantPrincipal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SupportServiceTest {
    @Mock
    private SupportRecordStore store;
    @Mock
    private RefundDecisionCritic critic;

    private SupportService service;
    private final TenantPrincipal tenant = new TenantPrincipal("tenant-a", "FREE", false);
    private final Ticket ticket = new Ticket("ticket-1", "Damaged item", "Damaged",
            "", List.of(), "DAMAGED", "customer-1", true, false, Instant.now());
    private final KnowledgeArticle policy = new KnowledgeArticle("article-1", "Refund policy",
            "Policy", "FREE", true, List.of("DAMAGED"), new BigDecimal("50.00"), Instant.now());

    @BeforeEach
    void setUp() {
        service = new SupportService(store, new SupportProperties(), critic, new ObjectMapper());
    }

    @Test
    void draftSanitizationRemovesSecretsAndInternalIdentifiers() {
        when(store.find(eq("tenant-a"), eq(SupportRecordType.TICKET), eq("ticket-1"),
                eq(Ticket.class))).thenReturn(Optional.of(ticket));

        SupportDtos.DraftResponse response = service.sanitizeDraft(tenant, "ticket-1",
                new SupportDtos.DraftRequest(
                        "We are reviewing your request. api_key=secret ticketId:internal-9"));

        assertFalse(response.blocked());
        assertFalse(response.content().contains("secret"));
        assertFalse(response.content().contains("internal-9"));
    }

    @Test
    void missingTenantScopedTicketReturnsNotFound() {
        when(store.find(eq("tenant-a"), eq(SupportRecordType.TICKET), eq("ticket-1"),
                eq(Ticket.class))).thenReturn(Optional.empty());

        assertThrows(SupportNotFoundException.class, () -> service.getTicket(tenant, "ticket-1"));
        verify(store).find(eq("tenant-a"), eq(SupportRecordType.TICKET), eq("ticket-1"),
                eq(Ticket.class));
    }

    @Test
    void eligibleSmallRefundCreatesOnlyLocalLedgerRecord() {
        when(store.find(eq("tenant-a"), eq(SupportRecordType.TICKET), eq("ticket-1"),
                eq(Ticket.class))).thenReturn(Optional.of(ticket));
        when(store.find(eq("tenant-a"), eq(SupportRecordType.KNOWLEDGE_ARTICLE),
                eq("article-1"), eq(KnowledgeArticle.class))).thenReturn(Optional.of(policy));
        when(store.findByIdempotencyKey(eq("tenant-a"), eq(SupportRecordType.REFUND_DECISION),
                eq("refund-once"), eq(SupportDtos.RefundDecision.class)))
                .thenReturn(Optional.empty());
        when(critic.evaluate(ticket, "FREE", new BigDecimal("25.00"),
                "Damaged item per policy", List.of(policy)))
                .thenReturn(new RefundDecisionCritic.Result(
                        "PASS", BigDecimal.ONE, List.of(), List.of(policy)));

        SupportDtos.RefundDecision result = service.evaluateRefund(tenant, "ticket-1",
                "refund-once", new RefundDecisionRequest(new BigDecimal("25.00"),
                        "USD", "Damaged item per policy", List.of("article-1")));

        assertEquals("LOCAL_LEDGER_RECORDED", result.status());
        assertEquals("LOCAL_LEDGER_ONLY_NO_PAYMENT_MOVED", service.refundSummary(tenant).paymentStatus());
        verify(store).saveWithId(eq("tenant-a"), eq(SupportRecordType.REFUND_DECISION),
                eq("refund-once"), eq(result.id()), eq(result));
    }

    @Test
    void routesToHumanAfterTheSecondFailedCriticValidation() {
        when(store.find(eq("tenant-a"), eq(SupportRecordType.TICKET), eq("ticket-1"),
                eq(Ticket.class))).thenReturn(Optional.of(ticket));
        when(store.find(eq("tenant-a"), eq(SupportRecordType.KNOWLEDGE_ARTICLE),
                eq("article-1"), eq(KnowledgeArticle.class))).thenReturn(Optional.of(policy));
        when(store.findByIdempotencyKey(eq("tenant-a"), eq(SupportRecordType.REFUND_DECISION),
                eq("retry-1"), eq(SupportDtos.RefundDecision.class)))
                .thenReturn(Optional.empty());
        when(store.findByIdempotencyKey(eq("tenant-a"), eq(SupportRecordType.REFUND_DECISION),
                eq("retry-2"), eq(SupportDtos.RefundDecision.class)))
                .thenReturn(Optional.empty());
        when(critic.evaluate(ticket, "FREE", new BigDecimal("25.00"),
                "Need supporting details", List.of(policy)))
                .thenReturn(new RefundDecisionCritic.Result(
                        "RETRY", BigDecimal.ZERO, List.of("POLICY_EVIDENCE_NOT_FOUND"), List.of(policy)));

        SupportDtos.RefundDecision first = service.evaluateRefund(tenant, "ticket-1",
                "retry-1", new RefundDecisionRequest(new BigDecimal("25.00"),
                        "USD", "Need supporting details", List.of("article-1")));
        when(store.list(eq("tenant-a"), eq(SupportRecordType.REFUND_DECISION),
                eq(SupportDtos.RefundDecision.class))).thenReturn(List.of(first));

        SupportDtos.RefundDecision second = service.evaluateRefund(tenant, "ticket-1",
                "retry-2", new RefundDecisionRequest(new BigDecimal("25.00"),
                        "USD", "Need supporting details", List.of("article-1")));

        assertEquals(1, first.criticFailureCount());
        assertFalse(first.routeToHuman());
        assertEquals(2, second.criticFailureCount());
        assertTrue(second.routeToHuman());
    }
}
