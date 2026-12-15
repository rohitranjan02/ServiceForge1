package com.serviceforge.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.serviceforge.config.SupportProperties;
import com.serviceforge.data.SupportRecordStore;
import com.serviceforge.dto.SupportDtos;
import com.serviceforge.model.SupportRecordType;
import com.serviceforge.security.TenantPrincipal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SupportServiceActualUsageTest {
    @Mock private SupportRecordStore store;
    @Mock private RefundDecisionCritic critic;

    private SupportService service;
    private final TenantPrincipal tenant = new TenantPrincipal("tenant-a", "FREE", false);

    @BeforeEach
    void setUp() {
        SupportProperties properties = new SupportProperties();
        properties.getBudget().setFeatureTotal(100);
        properties.getBudget().setWarningRatio(0.80);
        properties.getBudget().setBlockRatio(1.00);
        properties.getBudget().getAgent().put("ba", new SupportProperties.Allocation(100, 100));
        service = new SupportService(store, properties, critic, new ObjectMapper());
    }

    @Test
    void actualUsageDrivesFeatureBudgetInsteadOfTheEstimate() {
        SupportDtos.Execution current = execution("execution-1");
        SupportDtos.Execution prior = execution("execution-0");
        SupportDtos.Attempt priorAttempt = attempt("execution-0", 80, 100);
        when(store.find(eq("tenant-a"), eq(SupportRecordType.AGENT_EXECUTION),
                eq("execution-1"), eq(SupportDtos.Execution.class))).thenReturn(Optional.of(current));
        when(store.list(eq("tenant-a"), eq(SupportRecordType.AGENT_EXECUTION),
                eq(SupportDtos.Execution.class))).thenReturn(List.of(current, prior));
        when(store.list(eq("tenant-a"), eq(SupportRecordType.AGENT_ATTEMPT),
                eq(SupportDtos.Attempt.class))).thenReturn(List.of(priorAttempt));

        SupportDtos.AttemptRequest request = request(10, 0);
        SupportDtos.Attempt result = service.recordAttempt(tenant, "execution-1", request);

        assertEquals(10, result.actualInputTokens());
        assertEquals("AVAILABLE", result.actualUsageStatus());
        verify(store).saveWithId(eq("tenant-a"), eq(SupportRecordType.AGENT_ATTEMPT),
                eq(null), eq(result.id()), eq(result));
    }

    @Test
    void actualUsageAtTheFeatureBlockCeilingIsRejected() {
        SupportDtos.Execution current = execution("execution-1");
        SupportDtos.Execution prior = execution("execution-0");
        SupportDtos.Attempt priorAttempt = attempt("execution-0", 80, 100);
        when(store.find(eq("tenant-a"), eq(SupportRecordType.AGENT_EXECUTION),
                eq("execution-1"), eq(SupportDtos.Execution.class))).thenReturn(Optional.of(current));
        when(store.list(eq("tenant-a"), eq(SupportRecordType.AGENT_EXECUTION),
                eq(SupportDtos.Execution.class))).thenReturn(List.of(current, prior));
        when(store.list(eq("tenant-a"), eq(SupportRecordType.AGENT_ATTEMPT),
                eq(SupportDtos.Attempt.class))).thenReturn(List.of(priorAttempt));

        SupportConflictException error = assertThrows(SupportConflictException.class,
                () -> service.recordAttempt(tenant, "execution-1", request(20, 0)));

        assertEquals("Token budget exceeded; stop retries and route this execution for human review.",
                error.getMessage());
    }

    @Test
    void featureUsageRatioUsesActualTokensWhenAvailable() {
        SupportDtos.Execution current = execution("execution-1");
        SupportDtos.Execution prior = execution("execution-0");
        SupportDtos.Attempt priorAttempt = attempt("execution-0", 80, 100);
        when(store.list(eq("tenant-a"), eq(SupportRecordType.AGENT_EXECUTION),
                eq(SupportDtos.Execution.class))).thenReturn(List.of(current, prior));
        when(store.list(eq("tenant-a"), eq(SupportRecordType.AGENT_ATTEMPT),
                eq(SupportDtos.Attempt.class))).thenReturn(List.of(priorAttempt));

        SupportDtos.UsageSummary usage = service.usageSummary(tenant, "feature-4");

        assertEquals(0.80, usage.consumedRatio(), 0.0001);
        assertEquals("WARNING", usage.budgetStatus());
    }

    private static SupportDtos.Execution execution(String id) {
        return new SupportDtos.Execution(id, "feature-4", "copilot-pipeline", "RUNNING",
                Instant.now(), null);
    }

    private static SupportDtos.Attempt attempt(String executionId, long actualInput,
                                               long estimatedInput) {
        return new SupportDtos.Attempt("attempt-" + executionId, executionId, "ba", 1,
                "COMPLETED", "", null, estimatedInput, 0, 0,
                actualInput, 0L, 0L, "AVAILABLE", "copilot", "mai-code-2-flash",
                "COPILOT_REPORTED", Instant.now());
    }

    private static SupportDtos.AttemptRequest request(long actualInput, long actualOutput) {
        return new SupportDtos.AttemptRequest("ba", 1, "RUNNING", null, null,
                0, 0, 0, actualInput, actualOutput, 0L,
                "copilot", "mai-code-2-flash", "COPILOT_REPORTED");
    }
}
