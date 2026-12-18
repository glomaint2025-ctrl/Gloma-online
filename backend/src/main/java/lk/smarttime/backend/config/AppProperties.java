package lk.smarttime.backend.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app")
public record AppProperties(
        String frontendUrl,
        boolean cookieSecure,
        String cookieName,
        boolean sellerAutoApprove,
        String emailFrom,
        String termsVersion
) {
    public String normalizedFrontendUrl() {
        if (frontendUrl == null || frontendUrl.isBlank()) return "http://localhost:3100";
        return frontendUrl.endsWith("/") ? frontendUrl.substring(0, frontendUrl.length() - 1) : frontendUrl;
    }
}
