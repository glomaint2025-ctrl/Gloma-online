package lk.smarttime.backend.catalog;

import lk.smarttime.backend.common.ApiException;
import lk.smarttime.backend.integrations.ApiKeyService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * Inventory API (PDF §17): live stock synchronization (available / reserved / on-hand) per SKU
 * for OnlineXco and external storefronts. The company price is returned only with an X-API-Key that has products:read.
 */
@RestController
@RequestMapping("/api/v1/inventory")
public class InventoryApiController {
    private final JdbcTemplate jdbc;
    private final ApiKeyService apiKeys;

    public InventoryApiController(JdbcTemplate jdbc, ApiKeyService apiKeys) {
        this.jdbc = jdbc;
        this.apiKeys = apiKeys;
    }

    @GetMapping
    public Map<String, Object> listStock(@RequestParam(defaultValue = "100") int limit) {
        int safeLimit = Math.min(Math.max(limit, 1), 250);
        List<Map<String, Object>> items = jdbc.queryForList(
                """
                SELECT pv.id AS variant_id, pv.sku, pv.option_label, p.name AS product_name, p.slug,
                       COALESCE(SUM(ib.on_hand), 0)::int AS on_hand,
                       COALESCE(SUM(ib.reserved), 0)::int AS reserved,
                       COALESCE(SUM(GREATEST(ib.on_hand - ib.reserved, 0)), 0)::int AS available
                FROM product_variants pv
                JOIN products p ON p.id = pv.product_id
                LEFT JOIN inventory_balances ib ON ib.variant_id = pv.id
                LEFT JOIN warehouses w ON w.id = ib.warehouse_id AND w.active = true
                WHERE p.status = 'approved' AND pv.active = true
                GROUP BY pv.id, p.name, p.slug
                ORDER BY pv.sku
                LIMIT ?
                """,
                safeLimit
        );
        return Map.of("ok", true, "count", items.size(), "inventory", items);
    }

    @GetMapping("/{sku}")
    public Map<String, Object> stockBySku(@PathVariable String sku, @RequestHeader(name = "X-API-Key", required = false) String apiKey) {
        boolean partner = apiKeys.isPartner(apiKey, "products:read");
        List<Map<String, Object>> rows = jdbc.queryForList(
                """
                SELECT pv.id AS variant_id, pv.sku, pv.option_label, p.name AS product_name, p.slug,
                       pv.smart_cents AS company_price_cents, pv.recommended_cents AS retail_price_cents,
                       COALESCE(SUM(ib.on_hand), 0)::int AS on_hand,
                       COALESCE(SUM(ib.reserved), 0)::int AS reserved,
                       COALESCE(SUM(GREATEST(ib.on_hand - ib.reserved, 0)), 0)::int AS available
                FROM product_variants pv
                JOIN products p ON p.id = pv.product_id
                LEFT JOIN inventory_balances ib ON ib.variant_id = pv.id
                LEFT JOIN warehouses w ON w.id = ib.warehouse_id AND w.active = true
                WHERE upper(pv.sku) = upper(?) AND p.status = 'approved' AND pv.active = true
                GROUP BY pv.id, p.name, p.slug
                """,
                sku.trim()
        );
        if (rows.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "not_found", "SKU not found.");
        }
        Map<String, Object> item = rows.getFirst();
        if (!partner) item.remove("company_price_cents");
        return Map.of("ok", true, "item", item);
    }
}
