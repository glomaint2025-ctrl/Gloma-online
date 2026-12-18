package lk.smarttime.backend.integrations;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lk.smarttime.backend.auth.AuthDtos.SessionValidation;
import lk.smarttime.backend.auth.AuthService;
import lk.smarttime.backend.common.ApiException;
import lk.smarttime.backend.security.SessionCookieHelper;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/integrations/keys")
public class IntegrationController {
    private static final Set<String> ADMIN_ROLES = Set.of("super_admin", "platform_admin");

    private final ApiKeyService apiKeyService;
    private final AuthService authService;
    private final SessionCookieHelper cookies;

    public IntegrationController(ApiKeyService apiKeyService, AuthService authService, SessionCookieHelper cookies) {
        this.apiKeyService = apiKeyService;
        this.authService = authService;
        this.cookies = cookies;
    }

    public record CreateKeyRequest(
            @NotBlank(message = "Connection name is required.") String name,
            String partner,
            UUID shopId,
            UUID organizationId,
            String webhookUrl
    ) {}

    @GetMapping
    public Map<String, Object> list(HttpServletRequest request) {
        requireAdmin(request);
        return Map.of("ok", true, "connections", apiKeyService.listKeys());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> create(@Valid @RequestBody CreateKeyRequest req, HttpServletRequest request) {
        SessionValidation session = requireAdmin(request);
        ApiKeyService.CreatedKey created = apiKeyService.createKey(
                req.name(), req.partner(), req.shopId(), req.organizationId(), req.webhookUrl(), session.user().id()
        );
        return Map.of("ok", true, "connection", created);
    }

    @DeleteMapping("/{id}")
    public Map<String, Object> revoke(@PathVariable UUID id, HttpServletRequest request) {
        requireAdmin(request);
        apiKeyService.revokeKey(id);
        return Map.of("ok", true);
    }

    private SessionValidation requireAdmin(HttpServletRequest request) {
        SessionValidation session = authService.validateSession(cookies.readToken(request));
        if (session == null) throw new ApiException(HttpStatus.UNAUTHORIZED, "unauthorized", "Sign in required.");
        boolean allowed = session.user().grants().stream().anyMatch(g -> ADMIN_ROLES.contains(g.role()));
        if (!allowed) throw new ApiException(HttpStatus.FORBIDDEN, "forbidden", "Admin access required.");
        return session;
    }
}
