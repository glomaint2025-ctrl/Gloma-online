package lk.smarttime.backend.integrations;

import lk.smarttime.backend.common.ApiException;
import lk.smarttime.backend.security.PasswordService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
public class ApiKeyService {
    private final JdbcTemplate jdbc;
    private final PasswordService passwords;

    public ApiKeyService(JdbcTemplate jdbc, PasswordService passwords) {
        this.jdbc = jdbc;
        this.passwords = passwords;
    }

    public record ApiPrincipal(UUID connectionId, String name, String partner, UUID shopId, UUID organizationId, Set<String> scopes) {
        public boolean hasScope(String scope) {
            return scopes.contains(scope) || scopes.contains("*");
        }
    }

    public record CreatedKey(UUID id, String name, String partner, String keyPrefix, String plainKey, String scopes) {}

    public ApiPrincipal authenticate(String rawKey, String requiredScope) {
        if (rawKey == null || rawKey.isBlank()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "missing_api_key", "Provide a valid X-API-Key header.");
        }
        String hash = passwords.sha256Hex(rawKey.trim());
        List<ApiPrincipal> rows = jdbc.query(
                """
                SELECT id, name, partner, shop_id, organization_id, scopes
                FROM api_connections
                WHERE key_hash = ? AND active = true
                """,
                (rs, i) -> new ApiPrincipal(
                        rs.getObject("id", UUID.class),
                        rs.getString("name"),
                        rs.getString("partner"),
                        rs.getObject("shop_id", UUID.class),
                        rs.getObject("organization_id", UUID.class),
                        Set.of(rs.getString("scopes").split(","))
                ),
                hash
        );
        if (rows.isEmpty()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "invalid_api_key", "API key is invalid or revoked.");
        }
        ApiPrincipal p = rows.getFirst();
        if (requiredScope != null && !p.hasScope(requiredScope)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "insufficient_scope", "API key lacks scope: " + requiredScope);
        }
        jdbc.update("UPDATE api_connections SET last_used_at = ? WHERE id = ?", Timestamp.from(Instant.now()), p.connectionId());
        return p;
    }

    public CreatedKey createKey(String name, String partner, UUID shopId, UUID orgId, String webhookUrl, UUID createdBy) {
        String plain = "gloma_live_" + passwords.randomToken();
        String prefix = plain.substring(0, 18);
        String hash = passwords.sha256Hex(plain);
        String scopes = "products:read,inventory:read,orders:read,orders:write,tracking:read,finance:read";
        UUID id = jdbc.queryForObject(
                """
                INSERT INTO api_connections (name, partner, shop_id, organization_id, key_prefix, key_hash, scopes, webhook_url, created_by)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                RETURNING id
                """,
                UUID.class,
                name.trim(),
                (partner == null || partner.isBlank()) ? "onlinexco" : partner.trim().toLowerCase(),
                shopId, orgId, prefix, hash, scopes,
                (webhookUrl == null || webhookUrl.isBlank()) ? null : webhookUrl.trim(),
                createdBy
        );
        return new CreatedKey(id, name.trim(), partner, prefix, plain, scopes);
    }

    public List<java.util.Map<String, Object>> listKeys() {
        return jdbc.queryForList(
                """
                SELECT id, name, partner, shop_id, organization_id, key_prefix, scopes, webhook_url, active, last_used_at, created_at
                FROM api_connections
                ORDER BY created_at DESC
                LIMIT 50
                """
        );
    }

    public void revokeKey(UUID id) {
        int updated = jdbc.update("UPDATE api_connections SET active = false, updated_at = ? WHERE id = ?", Timestamp.from(Instant.now()), id);
        if (updated == 0) throw new ApiException(HttpStatus.NOT_FOUND, "not_found", "API connection not found.");
    }
}
