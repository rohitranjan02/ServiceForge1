package com.serviceforge.security;

import org.springframework.stereotype.Component;

@Component
public class TenantContext {
    private static final ThreadLocal<TenantPrincipal> CURRENT = new ThreadLocal<>();

    public TenantPrincipal current() {
        TenantPrincipal principal = CURRENT.get();
        if (principal == null) {
            throw new IllegalStateException("Support API tenant context is unavailable.");
        }
        return principal;
    }

    static void set(TenantPrincipal principal) {
        CURRENT.set(principal);
    }

    static void clear() {
        CURRENT.remove();
    }
}
