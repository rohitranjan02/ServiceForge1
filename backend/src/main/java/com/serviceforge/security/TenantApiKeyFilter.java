package com.serviceforge.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.serviceforge.config.SupportProperties;
import com.serviceforge.dto.ApiError;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Map;

@Component
public class TenantApiKeyFilter extends OncePerRequestFilter {
    private static final String PREFIX = "Bearer ";

    private final SupportProperties properties;
    private final ObjectMapper objectMapper;

    public TenantApiKeyFilter(SupportProperties properties, ObjectMapper objectMapper) {
        this.properties = properties;
        this.objectMapper = objectMapper;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getRequestURI().startsWith(request.getContextPath() + "/api/support")
                || "OPTIONS".equalsIgnoreCase(request.getMethod());
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        String header = request.getHeader("Authorization");
        String supplied = header != null && header.startsWith(PREFIX)
                ? header.substring(PREFIX.length())
                : "";
        TenantPrincipal principal = findPrincipal(supplied);
        if (principal == null) {
            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            objectMapper.writeValue(response.getOutputStream(),
                    new ApiError("A valid tenant API key is required."));
            return;
        }
        try {
            TenantContext.set(principal);
            filterChain.doFilter(request, response);
        } finally {
            TenantContext.clear();
        }
    }

    private TenantPrincipal findPrincipal(String supplied) {
        if (supplied.isBlank()) return null;
        for (Map.Entry<String, SupportProperties.Tenant> entry :
                properties.getTenants().entrySet()) {
            SupportProperties.Tenant tenant = entry.getValue();
            if (matches(supplied, tenant.getSupervisorKey())) {
                return new TenantPrincipal(entry.getKey(), normalizeTier(tenant.getTier()), true);
            }
            if (matches(supplied, tenant.getApiKey())) {
                return new TenantPrincipal(entry.getKey(), normalizeTier(tenant.getTier()), false);
            }
        }
        return null;
    }

    private boolean matches(String supplied, String configured) {
        if (configured == null || configured.isBlank()) return false;
        return MessageDigest.isEqual(
                supplied.getBytes(StandardCharsets.UTF_8),
                configured.getBytes(StandardCharsets.UTF_8));
    }

    private String normalizeTier(String tier) {
        return "ENTERPRISE".equalsIgnoreCase(tier) ? "ENTERPRISE" : "FREE";
    }
}
