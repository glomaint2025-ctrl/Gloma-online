package lk.smarttime.backend.orders;

import jakarta.servlet.http.HttpServletRequest;
import lk.smarttime.backend.auth.AuthDtos.SessionValidation;
import lk.smarttime.backend.auth.AuthService;
import lk.smarttime.backend.common.ApiException;
import lk.smarttime.backend.integrations.ApiKeyService;
import lk.smarttime.backend.security.SessionCookieHelper;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Order API (PDF §17): supports both browser sessions (HTTP-only cookie) and OnlineXco API keys (X-API-Key).
 */
@RestController
@RequestMapping("/api/v1/orders")
public class OrderApiController {
    private static final Set<String> STAFF_ROLES = Set.of("super_admin", "platform_admin", "finance_officer", "support_officer");

    private final JdbcTemplate jdbc;
    private final AuthService authService;
    private final SessionCookieHelper cookies;
    private final ApiKeyService apiKeys;

    public OrderApiController(JdbcTemplate jdbc, AuthService authService, SessionCookieHelper cookies, ApiKeyService apiKeys) {
        this.jdbc = jdbc;
        this.authService = authService;
        this.cookies = cookies;
        this.apiKeys = apiKeys;
    }

    @GetMapping
    public Map<String, Object> listOrders(
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "50") int limit,
            HttpServletRequest request
    ) {
        int safeLimit = Math.min(Math.max(limit, 1), 100);
        String statusFilter = (status == null || status.isBlank()) ? null : status.trim().toLowerCase();

        // Option 1: External partner (OnlineXco) via X-API-Key
        String apiKeyHeader = request.getHeader("X-API-Key");
        if (apiKeyHeader != null && !apiKeyHeader.isBlank()) {
            ApiKeyService.ApiPrincipal p = apiKeys.authenticate(apiKeyHeader, "orders:read");
            List<Map<String, Object>> orders = p.shopId() != null
                    ? queryShopOrders(p.shopId(), statusFilter, safeLimit)
                    : queryAllOrders(statusFilter, safeLimit);
            return Map.of("ok", true, "count", orders.size(), "orders", orders);
        }

        // Option 2: Signed-in browser session
        SessionValidation session = authService.validateSession(cookies.readToken(request));
        if (session == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "unauthorized", "Sign in or provide X-API-Key.");
        }
        boolean isStaff = session.user().grants().stream().anyMatch(g -> STAFF_ROLES.contains(g.role()));
        if (isStaff) {
            List<Map<String, Object>> orders = queryAllOrders(statusFilter, safeLimit);
            return Map.of("ok", true, "count", orders.size(), "orders", orders);
        }
        UUID shopId = session.user().grants().stream()
                .filter(g -> "seller".equals(g.role()) && g.shopId() != null)
                .map(g -> g.shopId())
                .findFirst()
                .orElse(null);
        if (shopId == null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "forbidden", "No shop or staff access on this account.");
        }
        List<Map<String, Object>> orders = queryShopOrders(shopId, statusFilter, safeLimit);
        return Map.of("ok", true, "count", orders.size(), "orders", orders);
    }

    private List<Map<String, Object>> queryShopOrders(UUID shopId, String status, int limit) {
        return jdbc.queryForList(
                """
                SELECT o.id, o.reference, o.status::text AS status, o.payment_status::text AS payment_status,
                       o.channel::text AS channel, o.customer_name, o.customer_phone, o.city, o.district,
                       o.total_cents, o.cod_amount_cents, o.placed_at, o.updated_at,
                       f.seller_estimated_cents
                FROM orders o
                LEFT JOIN order_financials f ON f.order_id = o.id
                WHERE o.shop_id = ?
                  AND (CAST(? AS text) IS NULL OR o.status::text = CAST(? AS text))
                ORDER BY o.placed_at DESC
                LIMIT ?
                """,
                shopId, status, status, limit
        );
    }

    private List<Map<String, Object>> queryAllOrders(String status, int limit) {
        return jdbc.queryForList(
                """
                SELECT o.id, o.reference, o.shop_id, o.status::text AS status, o.payment_status::text AS payment_status,
                       o.channel::text AS channel, o.customer_name, o.city, o.district,
                       o.total_cents, o.cod_amount_cents, o.placed_at, o.updated_at
                FROM orders o
                WHERE (CAST(? AS text) IS NULL OR o.status::text = CAST(? AS text))
                ORDER BY o.placed_at DESC
                LIMIT ?
                """,
                status, status, limit
        );
    }
}
