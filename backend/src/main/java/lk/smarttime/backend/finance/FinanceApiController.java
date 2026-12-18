package lk.smarttime.backend.finance;

import jakarta.servlet.http.HttpServletRequest;
import lk.smarttime.backend.auth.AuthDtos.SessionValidation;
import lk.smarttime.backend.auth.AuthService;
import lk.smarttime.backend.common.ApiException;
import lk.smarttime.backend.integrations.ApiKeyService;
import lk.smarttime.backend.security.SessionCookieHelper;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Finance API (PDF §14, §17): exposes real 5-bucket earnings balances (pending, available, hold,
 * withdrawal_requested, withdrawn) and platform financial summaries.
 */
@RestController
@RequestMapping("/api/v1/finance")
public class FinanceApiController {
    private static final Set<String> FINANCE_ROLES = Set.of("super_admin", "finance_officer");

    private final JdbcTemplate jdbc;
    private final AuthService authService;
    private final SessionCookieHelper cookies;
    private final ApiKeyService apiKeys;

    public FinanceApiController(JdbcTemplate jdbc, AuthService authService, SessionCookieHelper cookies, ApiKeyService apiKeys) {
        this.jdbc = jdbc;
        this.authService = authService;
        this.cookies = cookies;
        this.apiKeys = apiKeys;
    }

    @GetMapping("/balances")
    public Map<String, Object> myBalances(HttpServletRequest request) {
        String apiKeyHeader = request.getHeader("X-API-Key");
        if (apiKeyHeader != null && !apiKeyHeader.isBlank()) {
            ApiKeyService.ApiPrincipal p = apiKeys.authenticate(apiKeyHeader, "finance:read");
            if (p.shopId() != null) return Map.of("ok", true, "ownerType", "shop", "balances", loadBalances("shop", p.shopId()));
            if (p.organizationId() != null) return Map.of("ok", true, "ownerType", "organization", "balances", loadBalances("organization", p.organizationId()));
            throw new ApiException(HttpStatus.BAD_REQUEST, "no_owner", "API key is not scoped to a shop or supplier.");
        }

        SessionValidation session = authService.validateSession(cookies.readToken(request));
        if (session == null) throw new ApiException(HttpStatus.UNAUTHORIZED, "unauthorized", "Sign in required.");

        UUID shopId = session.user().grants().stream()
                .filter(g -> "seller".equals(g.role()) && g.shopId() != null)
                .map(g -> g.shopId())
                .findFirst().orElse(null);
        if (shopId != null) {
            return Map.of("ok", true, "ownerType", "shop", "balances", loadBalances("shop", shopId));
        }
        UUID orgId = session.user().grants().stream()
                .filter(g -> g.organizationId() != null)
                .map(g -> g.organizationId())
                .findFirst().orElse(null);
        if (orgId != null) {
            return Map.of("ok", true, "ownerType", "organization", "balances", loadBalances("organization", orgId));
        }
        throw new ApiException(HttpStatus.FORBIDDEN, "forbidden", "No seller or supplier balance account found.");
    }

    @GetMapping("/summary")
    public Map<String, Object> platformSummary(HttpServletRequest request) {
        SessionValidation session = authService.validateSession(cookies.readToken(request));
        if (session == null) throw new ApiException(HttpStatus.UNAUTHORIZED, "unauthorized", "Sign in required.");
        boolean allowed = session.user().grants().stream().anyMatch(g -> FINANCE_ROLES.contains(g.role()));
        if (!allowed) throw new ApiException(HttpStatus.FORBIDDEN, "forbidden", "Finance Officer or Super Admin access required.");

        Map<String, Object> ordersSummary = jdbc.queryForMap(
                """
                SELECT
                  COUNT(*) FILTER (WHERE status = 'delivered' AND payment_status <> 'cod_reconciled')::int AS awaiting_reconciliation_count,
                  COALESCE(SUM(cod_amount_cents) FILTER (WHERE status = 'delivered' AND payment_status <> 'cod_reconciled'), 0)::bigint AS awaiting_cod_cents,
                  COUNT(*) FILTER (WHERE payment_status = 'cod_reconciled')::int AS settled_orders_count,
                  COALESCE(SUM(total_cents) FILTER (WHERE payment_status = 'cod_reconciled'), 0)::bigint AS settled_sales_cents
                FROM orders
                """
        );
        Long platformFeeCents = jdbc.queryForObject(
                "SELECT COALESCE(SUM(amount_cents), 0)::bigint FROM ledger_entries WHERE owner_type = 'platform' AND bucket = 'available'",
                Long.class
        );
        Map<String, Object> wdSummary = jdbc.queryForMap(
                """
                SELECT
                  COUNT(*) FILTER (WHERE status IN ('pending_review', 'reviewed'))::int AS open_withdrawals_count,
                  COALESCE(SUM(amount_cents) FILTER (WHERE status IN ('pending_review', 'reviewed')), 0)::bigint AS open_withdrawals_cents,
                  COALESCE(SUM(amount_cents) FILTER (WHERE status = 'paid'), 0)::bigint AS paid_withdrawals_cents
                FROM withdrawal_requests
                """
        );

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("ok", true);
        result.putAll(ordersSummary);
        result.put("platformRevenueCents", platformFeeCents != null ? platformFeeCents : 0L);
        result.putAll(wdSummary);
        return result;
    }

    private Map<String, Long> loadBalances(String ownerType, UUID ownerId) {
        List<Map<String, Object>> rows = jdbc.queryForList(
                """
                SELECT bucket::text AS bucket, COALESCE(SUM(amount_cents), 0)::bigint AS total
                FROM ledger_entries
                WHERE owner_type = ?::finance_owner_type AND owner_id = ?
                GROUP BY bucket
                """,
                ownerType, ownerId
        );
        Map<String, Long> map = new LinkedHashMap<>();
        map.put("pendingCents", 0L);
        map.put("availableCents", 0L);
        map.put("holdCents", 0L);
        map.put("withdrawalRequestedCents", 0L);
        map.put("withdrawnCents", 0L);

        for (Map<String, Object> r : rows) {
            String b = String.valueOf(r.get("bucket"));
            long total = ((Number) r.get("total")).longValue();
            switch (b) {
                case "available" -> map.put("availableCents", total);
                case "hold" -> map.put("holdCents", total);
                case "withdrawal_requested" -> map.put("withdrawalRequestedCents", total);
                case "withdrawn" -> map.put("withdrawnCents", total);
                default -> {}
            }
        }

        Long pending = "shop".equals(ownerType)
                ? jdbc.queryForObject(
                        """
                        SELECT COALESCE(SUM(f.seller_estimated_cents), 0)::bigint
                        FROM orders o JOIN order_financials f ON f.order_id = o.id
                        WHERE o.shop_id = ? AND o.status = 'delivered' AND o.payment_status <> 'cod_reconciled'
                        """,
                        Long.class, ownerId)
                : jdbc.queryForObject(
                        """
                        SELECT COALESCE(SUM(oi.unit_cost_cents * oi.qty), 0)::bigint
                        FROM order_items oi
                        JOIN fulfilment_groups fg ON fg.id = oi.group_id
                        JOIN orders o ON o.id = oi.order_id
                        WHERE fg.organization_id = ? AND o.status = 'delivered' AND o.payment_status <> 'cod_reconciled'
                        """,
                        Long.class, ownerId);
        map.put("pendingCents", Math.max(0L, pending != null ? pending : 0L));
        return map;
    }
}
