package com.serviceforge.security;

public record TenantPrincipal(String tenantId, String tier, boolean supervisor) {
}
