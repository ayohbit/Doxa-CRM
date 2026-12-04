package com.doxa.crm.security;

import org.springframework.http.HttpMethod;
import org.springframework.util.AntPathMatcher;

import java.util.Map;

public final class ApiTokenScopePolicy {

    private static final AntPathMatcher PATH_MATCHER = new AntPathMatcher();
    private static final Map<String, String> FIXED_SCOPES = Map.ofEntries(
            Map.entry("GET /api/pipelines/board", "opportunities:read"),
            Map.entry("GET /api/dashboard/**", "dashboard:read"),
            Map.entry("PUT /api/dashboard/layout", "dashboard:write"),
            Map.entry("POST /api/dashboard/widgets", "dashboard:write"),
            Map.entry("DELETE /api/dashboard/widgets/*", "dashboard:write"),
            Map.entry("GET /api/reports", "reports:read"),
            Map.entry("GET /api/reports/**", "reports:read"),
            Map.entry("POST /api/reports/preview", "reports:read"),
            Map.entry("POST /api/reports", "reports:write"),
            Map.entry("PUT /api/reports/*", "reports:write"),
            Map.entry("DELETE /api/reports/*", "reports:write"),
            Map.entry("GET /api/integrations/status", "integrations:read"),
            Map.entry("GET /api/integrations/google/auth-url", "integrations:write"),
            Map.entry("POST /mcp", "mcp:access"),
            Map.entry("GET /mcp", "mcp:access")
    );

    private ApiTokenScopePolicy() {
    }

    public static String requiredScope(String method, String path) {
        String scope = FIXED_SCOPES.entrySet().stream()
                .filter(entry -> entry.getKey().startsWith(method + " "))
                .filter(entry -> PATH_MATCHER.match(entry.getKey().substring(method.length() + 1), path))
                .map(Map.Entry::getValue)
                .findFirst()
                .orElse(null);
        if (scope != null) {
            return scope;
        }
        if (PATH_MATCHER.match("/api/contacts/*/timeline", path)) {
            return "contacts:read";
        }
        if (PATH_MATCHER.match("/api/contacts/*/email/send", path)) {
            return "integrations:write";
        }
        if (PATH_MATCHER.match("/api/contacts", path) || PATH_MATCHER.match("/api/contacts/**", path)) {
            return isRead(method) ? "contacts:read" : "contacts:write";
        }
        if (PATH_MATCHER.match("/api/opportunities", path) || PATH_MATCHER.match("/api/opportunities/**", path)) {
            return isRead(method) ? "opportunities:read" : "opportunities:write";
        }
        return null;
    }

    private static boolean isRead(String method) {
        return HttpMethod.GET.matches(method) || HttpMethod.HEAD.matches(method);
    }
}
