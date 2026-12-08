package com.serviceforge.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@ConfigurationProperties(prefix = "serviceforge.support")
public class SupportProperties {
    private Map<String, Tenant> tenants = new HashMap<>();
    private Refund refund = new Refund();
    private Retry retry = new Retry();
    private Budget budget = new Budget();
    private TenantLimits tenant = new TenantLimits();
    private Output output = new Output();
    private String defaultCurrency = "USD";
    private Map<String, Pricing> pricing = new HashMap<>();

    public Map<String, Tenant> getTenants() { return tenants; }
    public void setTenants(Map<String, Tenant> tenants) { this.tenants = tenants; }
    public Refund getRefund() { return refund; }
    public void setRefund(Refund refund) { this.refund = refund; }
    public Retry getRetry() { return retry; }
    public void setRetry(Retry retry) { this.retry = retry; }
    public Budget getBudget() { return budget; }
    public void setBudget(Budget budget) { this.budget = budget; }
    public TenantLimits getTenant() { return tenant; }
    public void setTenant(TenantLimits tenant) { this.tenant = tenant; }
    public Output getOutput() { return output; }
    public void setOutput(Output output) { this.output = output; }
    public String getDefaultCurrency() { return defaultCurrency; }
    public void setDefaultCurrency(String defaultCurrency) { this.defaultCurrency = defaultCurrency; }
    public Map<String, Pricing> getPricing() { return pricing; }
    public void setPricing(Map<String, Pricing> pricing) { this.pricing = pricing; }

    public static class Tenant {
        private String apiKey = "";
        private String supervisorKey = "";
        private String tier = "FREE";
        public String getApiKey() { return apiKey; }
        public void setApiKey(String apiKey) { this.apiKey = apiKey; }
        public String getSupervisorKey() { return supervisorKey; }
        public void setSupervisorKey(String supervisorKey) { this.supervisorKey = supervisorKey; }
        public String getTier() { return tier; }
        public void setTier(String tier) { this.tier = tier; }
    }

    public static class Refund {
        private BigDecimal autoLimit = new BigDecimal("50");
        private BigDecimal supervisorLimit = new BigDecimal("500");
        private double confidenceThreshold = 0.95;
        public BigDecimal getAutoLimit() { return autoLimit; }
        public void setAutoLimit(BigDecimal autoLimit) { this.autoLimit = autoLimit; }
        public BigDecimal getSupervisorLimit() { return supervisorLimit; }
        public void setSupervisorLimit(BigDecimal supervisorLimit) { this.supervisorLimit = supervisorLimit; }
        public double getConfidenceThreshold() { return confidenceThreshold; }
        public void setConfidenceThreshold(double confidenceThreshold) { this.confidenceThreshold = confidenceThreshold; }
    }

    public static class Retry {
        private int maxAttempts = 3;
        private List<Long> backoffSeconds = new ArrayList<>(List.of(2L, 4L));
        private long maxDurationSeconds = 120;
        private int maxCriticRevisions = 1;
        private long jitterMaxMillis = 500;
        public int getMaxAttempts() { return maxAttempts; }
        public void setMaxAttempts(int maxAttempts) { this.maxAttempts = maxAttempts; }
        public List<Long> getBackoffSeconds() { return backoffSeconds; }
        public void setBackoffSeconds(List<Long> backoffSeconds) { this.backoffSeconds = backoffSeconds; }
        public long getMaxDurationSeconds() { return maxDurationSeconds; }
        public void setMaxDurationSeconds(long maxDurationSeconds) { this.maxDurationSeconds = maxDurationSeconds; }
        public int getMaxCriticRevisions() { return maxCriticRevisions; }
        public void setMaxCriticRevisions(int maxCriticRevisions) { this.maxCriticRevisions = maxCriticRevisions; }
        public long getJitterMaxMillis() { return jitterMaxMillis; }
        public void setJitterMaxMillis(long jitterMaxMillis) { this.jitterMaxMillis = jitterMaxMillis; }
    }

    public static class Budget {
        private double warningRatio = 0.80;
        private double blockRatio = 1.0;
        private long featureTotal = 250000;
        private Map<String, Allocation> agent = defaultAgents();
        public double getWarningRatio() { return warningRatio; }
        public void setWarningRatio(double warningRatio) { this.warningRatio = warningRatio; }
        public double getBlockRatio() { return blockRatio; }
        public void setBlockRatio(double blockRatio) { this.blockRatio = blockRatio; }
        public long getFeatureTotal() { return featureTotal; }
        public void setFeatureTotal(long featureTotal) { this.featureTotal = featureTotal; }
        public Map<String, Allocation> getAgent() { return agent; }
        public void setAgent(Map<String, Allocation> agent) { this.agent = agent; }

        private static Map<String, Allocation> defaultAgents() {
            Map<String, Allocation> values = new HashMap<>();
            values.put("ba", new Allocation(20000, 8000));
            values.put("solution-design", new Allocation(30000, 12000));
            values.put("revision", new Allocation(15000, 8000));
            values.put("developer", new Allocation(40000, 16000));
            return values;
        }
    }

    public static class Allocation {
        private long input;
        private long output;
        public Allocation() {}
        public Allocation(long input, long output) { this.input = input; this.output = output; }
        public long getInput() { return input; }
        public void setInput(long input) { this.input = input; }
        public long getOutput() { return output; }
        public void setOutput(long output) { this.output = output; }
    }

    public static class TenantLimits {
        private int freeMaxKbResults = 3;
        public int getFreeMaxKbResults() { return freeMaxKbResults; }
        public void setFreeMaxKbResults(int freeMaxKbResults) { this.freeMaxKbResults = freeMaxKbResults; }
    }

    public static class Output {
        private int maxCharacters = 4000;
        public int getMaxCharacters() { return maxCharacters; }
        public void setMaxCharacters(int maxCharacters) { this.maxCharacters = maxCharacters; }
    }

    public static class Pricing {
        private String provider;
        private String currency = "USD";
        private BigDecimal inputPerMillion = BigDecimal.ZERO;
        private BigDecimal outputPerMillion = BigDecimal.ZERO;
        private BigDecimal cachedInputPerMillion = BigDecimal.ZERO;
        public String getProvider() { return provider; }
        public void setProvider(String provider) { this.provider = provider; }
        public String getCurrency() { return currency; }
        public void setCurrency(String currency) { this.currency = currency; }
        public BigDecimal getInputPerMillion() { return inputPerMillion; }
        public void setInputPerMillion(BigDecimal inputPerMillion) { this.inputPerMillion = inputPerMillion; }
        public BigDecimal getOutputPerMillion() { return outputPerMillion; }
        public void setOutputPerMillion(BigDecimal outputPerMillion) { this.outputPerMillion = outputPerMillion; }
        public BigDecimal getCachedInputPerMillion() { return cachedInputPerMillion; }
        public void setCachedInputPerMillion(BigDecimal cachedInputPerMillion) { this.cachedInputPerMillion = cachedInputPerMillion; }
    }
}
