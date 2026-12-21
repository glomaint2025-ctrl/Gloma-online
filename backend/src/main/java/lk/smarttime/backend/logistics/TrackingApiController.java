package lk.smarttime.backend.logistics;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lk.smarttime.backend.common.ApiException;
import lk.smarttime.backend.integrations.ApiKeyService;
import lk.smarttime.backend.security.PasswordService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Tracking & Universal Courier Webhook API (PDF §10, §11, §17):
 * - Customer / OnlineXco order tracking lookup
 * - Active courier list
 * - Incoming courier tracking webhook receiver (Fardar, Koombiyo, Royal Express, Domex, Trans Express)
 */
@RestController
@RequestMapping("/api/v1")
public class TrackingApiController {
    private static final Set<String> VALID_STATUSES = Set.of(
            "booked", "dispatched", "in_transit", "out_for_delivery", "delivered", "failed_attempt", "returning"
    );

    private final JdbcTemplate jdbc;
    private final PasswordService passwords;
    private final ApiKeyService apiKeys;

    public TrackingApiController(JdbcTemplate jdbc, PasswordService passwords, ApiKeyService apiKeys) {
        this.jdbc = jdbc;
        this.passwords = passwords;
        this.apiKeys = apiKeys;
    }

    @GetMapping("/couriers")
    public Map<String, Object> listCouriers() {
        List<Map<String, Object>> rows = jdbc.queryForList(
                """
                SELECT id, code, name, kind::text AS kind, active, tracking_url, phone
                FROM courier_providers
                WHERE active = true
                ORDER BY name
                """
        );
        return Map.of("ok", true, "couriers", rows);
    }

    @GetMapping("/tracking/{reference}")
    public Map<String, Object> trackOrder(@PathVariable String reference, @RequestParam String phone) {
        String ref = reference.trim().toUpperCase();
        String normPhone = normalizePhone(phone);

        List<Map<String, Object>> orders = jdbc.queryForList(
                """
                SELECT id, reference, status::text AS status, payment_status::text AS payment_status,
                       total_cents, cod_amount_cents, customer_name, city, district, placed_at, updated_at
                FROM orders
                WHERE reference = ?
                  AND (customer_phone = ? OR customer_phone2 = ?)
                """,
                ref, normPhone, normPhone
        );
        if (orders.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "not_found", "No order matched that reference and phone number.");
        }
        Map<String, Object> order = orders.getFirst();
        UUID orderId = (UUID) order.get("id");

        List<Map<String, Object>> shipments = jdbc.queryForList(
                """
                SELECT s.id, s.tracking_number, s.status::text AS status, s.dispatched_at, s.delivered_at, s.last_event_at,
                       cp.code AS courier_code, cp.name AS courier_name, cp.tracking_url
                FROM shipments s
                JOIN courier_providers cp ON cp.id = s.provider_id
                WHERE s.order_id = ? AND s.status <> 'cancelled'
                ORDER BY s.booked_at DESC
                """,
                orderId
        );

        List<Map<String, Object>> events = jdbc.queryForList(
                """
                SELECT ce.status::text AS status, ce.occurred_at, ce.location, ce.note, s.tracking_number
                FROM courier_events ce
                JOIN shipments s ON s.id = ce.shipment_id
                WHERE s.order_id = ?
                ORDER BY ce.occurred_at DESC
                LIMIT 30
                """,
                orderId
        );

        return Map.of("ok", true, "order", order, "shipments", shipments, "events", events);
    }

    public record CourierWebhookPayload(
            @NotBlank String trackingNumber,
            @NotBlank String status,
            String location,
            String note,
            String receivedBy,
            Instant occurredAt
    ) {}

    /**
     * Universal Courier Webhook endpoint: receives real-time status pushes from connected Sri Lankan couriers
     * idempotently and updates shipment + order status. Needs that courier's own X-API-Key (Admin > Integrations),
     * because a "delivered" update marks the order's cash as collected.
     */
    @PostMapping("/webhooks/courier/{courierCode}")
    @Transactional
    public Map<String, Object> courierWebhook(
            @PathVariable String courierCode,
            @RequestHeader(name = "X-API-Key", required = false) String apiKey,
            @Valid @RequestBody CourierWebhookPayload payload
    ) {
        apiKeys.authenticate(apiKey, ApiKeyService.courierScope(courierCode));
        String status = payload.status().trim().toLowerCase();
        if (!VALID_STATUSES.contains(status)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "invalid_status", "Unsupported shipment status: " + status);
        }

        List<Map<String, Object>> rows = jdbc.queryForList(
                """
                SELECT s.id, s.order_id, s.status::text AS current_status
                FROM shipments s
                JOIN courier_providers cp ON cp.id = s.provider_id
                WHERE cp.code = ? AND s.tracking_number = ? AND s.status <> 'cancelled'
                """,
                courierCode.trim().toLowerCase(), payload.trackingNumber().trim().toUpperCase()
        );
        if (rows.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "shipment_not_found", "Active shipment not found for courier/tracking number.");
        }

        UUID shipmentId = (UUID) rows.getFirst().get("id");
        UUID orderId = (UUID) rows.getFirst().get("order_id");
        Instant occurred = payload.occurredAt() != null ? payload.occurredAt() : Instant.now();
        String dedupeKey = passwords.sha256Hex(shipmentId + ":" + status + ":" + occurred.getEpochSecond());

        int inserted = jdbc.update(
                """
                INSERT INTO courier_events (shipment_id, status, occurred_at, location, note, source, dedupe_key, applied)
                VALUES (?, ?::shipment_status, ?, ?, ?, 'system'::courier_event_source, ?, true)
                ON CONFLICT (shipment_id, dedupe_key) DO NOTHING
                """,
                shipmentId, status, Timestamp.from(occurred), payload.location(), payload.note(), dedupeKey
        );

        if (inserted > 0) {
            Instant now = Instant.now();
            jdbc.update(
                    """
                    UPDATE shipments
                    SET status = ?::shipment_status,
                        last_event_at = ?,
                        delivered_at = CASE WHEN ? = 'delivered' THEN ? ELSE delivered_at END,
                        received_by = COALESCE(?, received_by),
                        updated_at = ?
                    WHERE id = ?
                    """,
                    status, Timestamp.from(occurred), status, Timestamp.from(occurred),
                    payload.receivedBy(), Timestamp.from(now), shipmentId
            );

            String orderStatus = switch (status) {
                case "in_transit" -> "in_transit";
                case "out_for_delivery" -> "out_for_delivery";
                case "delivered" -> "delivered";
                case "failed_attempt" -> "delivery_failed";
                case "returning" -> "returning";
                default -> null;
            };
            if (orderStatus != null) {
                jdbc.update(
                        """
                        UPDATE orders
                        SET status = ?::order_status,
                            payment_status = CASE WHEN ? = 'delivered' THEN 'cod_collected'::payment_status ELSE payment_status END,
                            updated_at = ?
                        WHERE id = ?
                        """,
                        orderStatus, orderStatus, Timestamp.from(now), orderId
                );
            }
        }

        return Map.of("ok", true, "duplicate", inserted == 0, "shipmentId", shipmentId);
    }

    private static String normalizePhone(String phone) {
        String d = phone == null ? "" : phone.replaceAll("[\\s-]", "");
        if (d.startsWith("0") && d.length() == 10) return "+94" + d.substring(1);
        return d;
    }
}
