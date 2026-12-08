package com.serviceforge.controller;

import com.serviceforge.dto.SupportDtos.*;
import com.serviceforge.security.TenantContext;
import com.serviceforge.security.TenantPrincipal;
import com.serviceforge.service.SupportService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import jakarta.validation.Valid;
import java.util.Map;

@RestController
@RequestMapping("/api/support")
@Validated
public class SupportController {
    private final SupportService supportService;
    private final TenantContext tenantContext;

    public SupportController(SupportService supportService, TenantContext tenantContext) {
        this.supportService = supportService;
        this.tenantContext = tenantContext;
    }

    @PostMapping("/tickets")
    public ResponseEntity<Ticket> createTicket(@Valid @RequestBody TicketRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(supportService.createTicket(tenant(), request));
    }

    @GetMapping("/tickets/{ticketId}")
    public ResponseEntity<Ticket> getTicket(@PathVariable String ticketId) {
        return ResponseEntity.ok(supportService.getTicket(tenant(), ticketId));
    }

    @PostMapping("/tickets/{ticketId}/customer-validation")
    public ResponseEntity<Ticket> validateCustomer(
            @PathVariable String ticketId,
            @Valid @RequestBody CustomerValidationRequest request) {
        requireSupervisor();
        return ResponseEntity.ok(supportService.validateCustomer(tenant(), ticketId, request));
    }

    @PostMapping("/knowledge/articles")
    public ResponseEntity<KnowledgeArticle> saveArticle(
            @Valid @RequestBody KnowledgeArticleRequest request) {
        requireSupervisor();
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(supportService.saveArticle(tenant(), request));
    }

    @GetMapping("/knowledge/search")
    public ResponseEntity<KnowledgeSearchResponse> searchArticles(@RequestParam String q) {
        return ResponseEntity.ok(supportService.searchArticles(tenant(), q));
    }

    @PostMapping("/tickets/{ticketId}/drafts/sanitize")
    public ResponseEntity<DraftResponse> sanitizeDraft(
            @PathVariable String ticketId,
            @Valid @RequestBody DraftRequest request) {
        return ResponseEntity.ok(supportService.sanitizeDraft(tenant(), ticketId, request));
    }

    @PostMapping("/tickets/{ticketId}/refund-decisions")
    public ResponseEntity<RefundDecision> evaluateRefund(
            @PathVariable String ticketId,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @Valid @RequestBody RefundDecisionRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(
                supportService.evaluateRefund(tenant(), ticketId, idempotencyKey, request));
    }

    @GetMapping("/refund-reviews")
    public ResponseEntity<?> listRefundReviews() {
        requireSupervisor();
        return ResponseEntity.ok(supportService.listRefundReviews(tenant()));
    }

    @PostMapping("/refund-reviews/{decisionId}")
    public ResponseEntity<RefundDecision> reviewRefund(
            @PathVariable String decisionId,
            @Valid @RequestBody ReviewRequest request) {
        requireSupervisor();
        return ResponseEntity.ok(supportService.reviewRefund(tenant(), decisionId, request));
    }

    @GetMapping("/refund-summary")
    public ResponseEntity<RefundReviewSummary> refundSummary() {
        requireSupervisor();
        return ResponseEntity.ok(supportService.refundSummary(tenant()));
    }

    @PostMapping("/agent-executions")
    public ResponseEntity<Execution> createExecution(
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @Valid @RequestBody ExecutionRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(
                supportService.createExecution(tenant(), idempotencyKey, request));
    }

    @PostMapping("/agent-executions/{executionId}/attempts")
    public ResponseEntity<Attempt> recordAttempt(
            @PathVariable String executionId,
            @Valid @RequestBody AttemptRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(supportService.recordAttempt(tenant(), executionId, request));
    }

    @GetMapping("/agent-executions/{executionId}")
    public ResponseEntity<?> getExecution(@PathVariable String executionId) {
        return ResponseEntity.ok(Map.of(
                "execution", supportService.getExecution(tenant(), executionId),
                "usage", supportService.executionUsage(tenant(), executionId)));
    }

    @GetMapping("/agent-executions/{executionId}/retries")
    public ResponseEntity<?> getRetryHistory(@PathVariable String executionId) {
        return ResponseEntity.ok(supportService.retryHistory(tenant(), executionId));
    }

    @GetMapping("/usage/features/{featureId}")
    public ResponseEntity<UsageSummary> getFeatureUsage(@PathVariable String featureId) {
        return ResponseEntity.ok(supportService.usageSummary(tenant(), featureId));
    }

    @GetMapping("/usage/agents/{agentType}")
    public ResponseEntity<UsageSummary> getAgentUsage(@PathVariable String agentType) {
        return ResponseEntity.ok(supportService.agentUsage(tenant(), agentType));
    }

    @GetMapping("/usage/costs")
    public ResponseEntity<UsageSummary> getCostSummary() {
        return ResponseEntity.ok(supportService.overallUsage(tenant()));
    }

    @GetMapping("/usage/budgets/{featureId}")
    public ResponseEntity<UsageSummary> getBudgetStatus(@PathVariable String featureId) {
        return ResponseEntity.ok(supportService.usageSummary(tenant(), featureId));
    }

    private TenantPrincipal tenant() {
        return tenantContext.current();
    }

    private void requireSupervisor() {
        if (!tenant().supervisor()) {
            throw new com.serviceforge.service.SupportForbiddenException(
                    "Supervisor credentials are required.");
        }
    }
}
