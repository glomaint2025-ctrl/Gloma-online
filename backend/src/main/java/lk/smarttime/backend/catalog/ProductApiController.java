package lk.smarttime.backend.catalog;

import lk.smarttime.backend.common.ApiException;
import lk.smarttime.backend.integrations.ApiKeyService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Product API (PDF §17): exposes approved Gloma Online catalogue products, variants, prices and live stock
 * for the Next.js frontend and OnlineXco store synchronization. The company price and the lowest allowed price are
 * confidential: they are returned only to partners with an X-API-Key that has products:read.
 */
@RestController
@RequestMapping("/api/v1/products")
public class ProductApiController {
    private final JdbcTemplate jdbc;
    private final ApiKeyService apiKeys;

    public ProductApiController(JdbcTemplate jdbc, ApiKeyService apiKeys) {
        this.jdbc = jdbc;
        this.apiKeys = apiKeys;
    }

    @GetMapping
    public Map<String, Object> listProducts(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String origin,
            @RequestParam(defaultValue = "50") int limit,
            @RequestParam(defaultValue = "0") int offset,
            @RequestHeader(name = "X-API-Key", required = false) String apiKey
    ) {
        boolean partner = apiKeys.isPartner(apiKey, "products:read");
        int safeLimit = Math.min(Math.max(limit, 1), 100);
        int safeOffset = Math.max(offset, 0);
        String search = (q == null || q.isBlank()) ? null : "%" + q.trim() + "%";
        String orgFilter = (origin == null || origin.isBlank()) ? null : origin.trim().toLowerCase();

        List<Map<String, Object>> products = jdbc.queryForList(
                """
                SELECT p.id, p.name, p.slug, p.description, p.brand, p.origin::text AS origin,
                       p.warranty, p.return_policy, p.dispatch_days,
                       c.name AS category_name, c.slug AS category_slug,
                       COALESCE((
                           SELECT SUM(GREATEST(ib.on_hand - ib.reserved, 0))
                           FROM product_variants pv
                           JOIN inventory_balances ib ON ib.variant_id = pv.id
                           JOIN warehouses w ON w.id = ib.warehouse_id AND w.active = true
                           WHERE pv.product_id = p.id AND pv.active = true
                       ), 0)::int AS available_stock,
                       (
                           SELECT MIN(pv.recommended_cents)
                           FROM product_variants pv
                           WHERE pv.product_id = p.id AND pv.active = true AND pv.recommended_cents IS NOT NULL
                       ) AS retail_price_cents,
                       (
                           SELECT MIN(pv.smart_cents)
                           FROM product_variants pv
                           WHERE pv.product_id = p.id AND pv.active = true AND pv.smart_cents IS NOT NULL
                       ) AS company_price_cents
                FROM products p
                LEFT JOIN categories c ON c.id = p.category_id
                WHERE p.status = 'approved'
                  AND (CAST(? AS text) IS NULL OR p.name ILIKE CAST(? AS text) OR p.description ILIKE CAST(? AS text))
                  AND (CAST(? AS text) IS NULL OR p.origin::text = CAST(? AS text))
                ORDER BY p.updated_at DESC
                LIMIT ? OFFSET ?
                """,
                search, search, search, orgFilter, orgFilter, safeLimit, safeOffset
        );

        if (!partner) products.forEach(p -> p.remove("company_price_cents"));
        return Map.of("ok", true, "count", products.size(), "products", products);
    }

    @GetMapping("/{slug}")
    public Map<String, Object> getProduct(@PathVariable String slug, @RequestHeader(name = "X-API-Key", required = false) String apiKey) {
        boolean partner = apiKeys.isPartner(apiKey, "products:read");
        List<Map<String, Object>> rows = jdbc.queryForList(
                """
                SELECT p.id, p.name, p.slug, p.description, p.brand, p.origin::text AS origin,
                       p.warranty, p.return_policy, p.dispatch_days,
                       c.name AS category_name, c.slug AS category_slug
                FROM products p
                LEFT JOIN categories c ON c.id = p.category_id
                WHERE p.slug = ? AND p.status = 'approved'
                """,
                slug.trim().toLowerCase()
        );
        if (rows.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "not_found", "Product not found.");
        }
        Map<String, Object> product = rows.getFirst();
        UUID productId = (UUID) product.get("id");

        List<Map<String, Object>> variants = jdbc.queryForList(
                """
                SELECT pv.id, pv.sku, pv.option_label, pv.smart_cents AS company_price_cents,
                       pv.recommended_cents AS retail_price_cents, pv.min_price_cents, pv.weight_grams,
                       COALESCE(SUM(GREATEST(ib.on_hand - ib.reserved, 0)), 0)::int AS available_stock
                FROM product_variants pv
                LEFT JOIN inventory_balances ib ON ib.variant_id = pv.id
                LEFT JOIN warehouses w ON w.id = ib.warehouse_id AND w.active = true
                WHERE pv.product_id = ? AND pv.active = true
                GROUP BY pv.id
                ORDER BY pv.sku
                """,
                productId
        );

        if (!partner) {
            variants.forEach(v -> {
                v.remove("company_price_cents");
                v.remove("min_price_cents");
            });
        }
        return Map.of("ok", true, "product", product, "variants", variants);
    }
}
