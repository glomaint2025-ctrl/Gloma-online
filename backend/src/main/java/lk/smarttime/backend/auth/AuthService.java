package lk.smarttime.backend.auth;

import lk.smarttime.backend.auth.AuthDtos.*;
import lk.smarttime.backend.common.ApiException;
import lk.smarttime.backend.config.AppProperties;
import lk.smarttime.backend.mail.EmailService;
import lk.smarttime.backend.security.PasswordService;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
public class AuthService {
    private static final Duration SESSION_TTL = Duration.ofDays(30);
    private static final Duration STAFF_SESSION_TTL = Duration.ofHours(12);
    private static final Duration VERIFY_TTL = Duration.ofHours(48);
    private static final Duration RESET_TTL = Duration.ofHours(1);
    private static final Set<String> STAFF_ROLES = Set.of("super_admin", "platform_admin", "finance_officer", "support_officer");
    /** Same rule as MFA_REQUIRED_ROLES in the frontend's rbac.ts. */
    private static final Set<String> MFA_REQUIRED_ROLES = Set.of("super_admin", "platform_admin", "finance_officer");
    private static final Set<String> WAITING_STATUSES = Set.of("pending_approval", "pending_verification", "under_review", "rejected");
    private static final Set<String> RESERVED_HANDLES = Set.of(
            "admin", "api", "seller", "supplier", "shop", "signin", "signup",
            "create-shop", "checkout", "track", "help", "support", "smarttime", "www", "static", "assets"
    );
    private static final String GENERIC_SIGNIN_ERROR = "That email and password don't match. Check them and try again.";

    private final JdbcTemplate jdbc;
    private final PasswordService passwords;
    private final EmailService emailService;
    private final AppProperties app;

    public AuthService(JdbcTemplate jdbc, PasswordService passwords, EmailService emailService, AppProperties app) {
        this.jdbc = jdbc;
        this.passwords = passwords;
        this.emailService = emailService;
        this.app = app;
    }

    public boolean isHandleAvailable(String rawHandle) {
        String handle = rawHandle == null ? "" : rawHandle.trim().toLowerCase();
        if (handle.isBlank() || RESERVED_HANDLES.contains(handle)) return false;
        Integer count = jdbc.queryForObject("SELECT COUNT(*) FROM shops WHERE handle = ?", Integer.class, handle);
        return count == null || count == 0;
    }

    @Transactional
    public UUID registerSeller(RegisterSellerRequest req, RequestMeta meta) {
        Instant now = Instant.now();
        if (!rateLimit("register:ip:" + safeIp(meta), 10, Duration.ofHours(1), now)) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "rate_limited", "Too many sign-ups from this network. Please try again later.");
        }

        String email = normalizeEmail(req.email());
        String handle = req.handle().trim().toLowerCase();

        if (!isHandleAvailable(handle)) {
            throw new ApiException(HttpStatus.CONFLICT, "handle_taken", "That shop link is taken. Try another.", "handle");
        }

        Integer existing = jdbc.queryForObject("SELECT COUNT(*) FROM users WHERE email = ?", Integer.class, email);
        if (existing != null && existing > 0) {
            throw new ApiException(HttpStatus.CONFLICT, "email_taken", "An account with this email already exists. Sign in instead, or reset your password.", "email");
        }

        String passwordHash = passwords.hash(req.password());
        String shopStatus = app.sellerAutoApprove() ? "approved" : "pending_approval";

        UUID userId;
        UUID shopId;
        try {
            userId = jdbc.queryForObject(
                    """
                    INSERT INTO users (email, password_hash, full_name, phone, status)
                    VALUES (?, ?, ?, ?, 'pending_verification'::user_status)
                    RETURNING id
                    """,
                    UUID.class,
                    email, passwordHash, req.fullName().trim(), normalizePhone(req.phone())
            );

            jdbc.update(
                    """
                    INSERT INTO seller_profiles (user_id, district, terms_accepted_at, terms_version)
                    VALUES (?, ?, ?, ?)
                    """,
                    userId, blankToNull(req.district()), Timestamp.from(now), app.termsVersion()
            );

            shopId = jdbc.queryForObject(
                    """
                    INSERT INTO shops (owner_user_id, name, handle, status)
                    VALUES (?, ?, ?, ?::shop_status)
                    RETURNING id
                    """,
                    UUID.class,
                    userId, req.shopName().trim(), handle, shopStatus
            );

            jdbc.update(
                    "INSERT INTO user_roles (user_id, role, shop_id) VALUES (?, 'seller', ?)",
                    userId, shopId
            );
        } catch (DuplicateKeyException ex) {
            String msg = ex.getMessage() != null ? ex.getMessage() : "";
            if (msg.contains("shops_handle_uq")) {
                throw new ApiException(HttpStatus.CONFLICT, "handle_taken", "That shop link is taken. Try another.", "handle");
            }
            throw new ApiException(HttpStatus.CONFLICT, "email_taken", "An account with this email already exists.", "email");
        }

        String token = issueToken(userId, "email_verification", VERIFY_TTL, now);
        String link = app.normalizedFrontendUrl() + "/verify-email?token=" + token;
        emailService.queueAndSend(
                email,
                "Confirm your email for Gloma Online",
                "Hello " + req.fullName().trim() + ",\n\nConfirm your email to open your shop:\n" + link + "\n\nThis link works for 48 hours. If you did not sign up, ignore this email.",
                "verify_email"
        );
        audit(meta, "seller.registered", userId, "shop", shopId.toString());
        return userId;
    }

    @Transactional
    public void verifyEmail(String rawToken, RequestMeta meta) {
        Instant now = Instant.now();
        UUID userId = consumeToken(rawToken, "email_verification", now);
        if (userId == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "invalid_token", "This link is invalid or has expired. Request a new one from the sign-in page.");
        }
        jdbc.update(
                """
                UPDATE users
                SET email_verified_at = ?,
                    status = CASE WHEN status = 'pending_verification' THEN 'active'::user_status ELSE status END,
                    updated_at = ?
                WHERE id = ?
                """,
                Timestamp.from(now), Timestamp.from(now), userId
        );
        audit(meta, "user.email_verified", userId, "user", userId.toString());
    }

    public void resendVerification(String rawEmail, RequestMeta meta) {
        Instant now = Instant.now();
        String email = normalizeEmail(rawEmail);
        if (!rateLimit("verify:email:" + email, 3, Duration.ofHours(1), now)) return;

        List<UUID> ids = jdbc.query(
                "SELECT id FROM users WHERE email = ? AND status = 'pending_verification'",
                (rs, i) -> rs.getObject("id", UUID.class),
                email
        );
        if (ids.isEmpty()) return;

        String token = issueToken(ids.getFirst(), "email_verification", VERIFY_TTL, now);
        String link = app.normalizedFrontendUrl() + "/verify-email?token=" + token;
        emailService.queueAndSend(
                email,
                "Confirm your email for Gloma Online",
                "Confirm your email:\n" + link + "\n\nThis link works for 48 hours.",
                "verify_email"
        );
    }

    public SignInResult signIn(SignInRequest req, RequestMeta meta) {
        Instant now = Instant.now();
        String email = normalizeEmail(req.email());
        Duration window = Duration.ofMinutes(15);
        String emailKey = "signin:email:" + email;

        boolean ipOk = rateLimit("signin:ip:" + safeIp(meta), 30, window, now);
        boolean emailOk = rateLimitHits(emailKey, window, now) < 5;
        if (!ipOk || !emailOk) {
            audit(meta, "auth.signin_rate_limited", null, null, null);
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "rate_limited", "Too many attempts. Wait 15 minutes, or reset your password.");
        }

        List<UserRow> rows = jdbc.query(
                """
                SELECT id, email, password_hash, full_name, phone, status::text AS status,
                       email_verified_at, mfa_enabled_at, must_change_password
                FROM users WHERE email = ?
                """,
                (rs, i) -> new UserRow(
                        rs.getObject("id", UUID.class),
                        rs.getString("email"),
                        rs.getString("password_hash"),
                        rs.getString("full_name"),
                        rs.getString("phone"),
                        rs.getString("status"),
                        toInstant(rs.getTimestamp("email_verified_at")),
                        toInstant(rs.getTimestamp("mfa_enabled_at")),
                        rs.getBoolean("must_change_password")
                ),
                email
        );

        if (rows.isEmpty() || rows.getFirst().passwordHash() == null) {
            passwords.verifyDummy(req.password());
            rateLimit(emailKey, 5, window, now);
            audit(meta, "auth.signin_failed", null, null, null);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "invalid", GENERIC_SIGNIN_ERROR);
        }

        UserRow u = rows.getFirst();
        if (!passwords.verify(req.password(), u.passwordHash())) {
            rateLimit(emailKey, 5, window, now);
            audit(meta, "auth.signin_failed", u.id(), "user", u.id().toString());
            throw new ApiException(HttpStatus.UNAUTHORIZED, "invalid", GENERIC_SIGNIN_ERROR);
        }

        // Resellers and suppliers can sign in only once Gloma Online has approved their shop or business.
        List<GrantDto> grants = grantsOf(u.id());
        String waiting = approvalStatus(u.id(), grants);
        if (waiting != null) {
            audit(meta, "auth.signin_blocked", u.id(), "user", u.id().toString());
            throw notApproved(waiting);
        }
        if ("pending_verification".equals(u.status())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "unverified", "Please confirm your email before signing in.");
        }
        if (!"active".equals(u.status())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "suspended", "This account is currently unavailable. Contact Gloma Online support.");
        }

        if (passwords.needsRehash(u.passwordHash())) {
            jdbc.update("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?",
                    passwords.hash(req.password()), Timestamp.from(now), u.id());
        }

        boolean isStaff = grants.stream().anyMatch(g -> STAFF_ROLES.contains(g.role()));
        Duration ttl = isStaff ? STAFF_SESSION_TTL : SESSION_TTL;
        Instant expiresAt = now.plus(ttl);

        String token = passwords.randomToken();
        String sessionId = passwords.sha256Hex(token);
        jdbc.update(
                """
                INSERT INTO sessions (id, user_id, expires_at, last_seen_at, ip, user_agent)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                sessionId, u.id(), Timestamp.from(expiresAt), Timestamp.from(now), meta.ip(), truncate(meta.userAgent(), 300)
        );
        jdbc.update("UPDATE users SET last_login_at = ?, updated_at = ? WHERE id = ?",
                Timestamp.from(now), Timestamp.from(now), u.id());
        audit(meta, "auth.signin", u.id(), "user", u.id().toString());

        String mfa = u.mfaEnabledAt() != null ? "verify" : (requiresMfa(grants) ? "enroll" : "none");
        UserDto userDto = new UserDto(u.id(), u.email(), u.fullName(), u.phone(), u.status(), u.emailVerifiedAt(), u.mustChangePassword(), grants);
        return new SignInResult(token, expiresAt, mfa, userDto);
    }

    public SessionValidation validateSession(String token) {
        if (token == null || token.isBlank() || token.length() > 200) return null;
        Instant now = Instant.now();
        String id = passwords.sha256Hex(token);

        List<SessionUserRow> rows = jdbc.query(
                """
                SELECT s.expires_at, s.last_seen_at, s.mfa_verified_at,
                       u.id, u.email, u.full_name, u.phone, u.status::text AS status,
                       u.email_verified_at, u.mfa_enabled_at, u.must_change_password
                FROM sessions s
                JOIN users u ON u.id = s.user_id
                WHERE s.id = ?
                """,
                (rs, i) -> new SessionUserRow(
                        toInstant(rs.getTimestamp("expires_at")),
                        toInstant(rs.getTimestamp("last_seen_at")),
                        toInstant(rs.getTimestamp("mfa_verified_at")),
                        rs.getObject("id", UUID.class),
                        rs.getString("email"),
                        rs.getString("full_name"),
                        rs.getString("phone"),
                        rs.getString("status"),
                        toInstant(rs.getTimestamp("email_verified_at")),
                        toInstant(rs.getTimestamp("mfa_enabled_at")),
                        rs.getBoolean("must_change_password")
                ),
                id
        );
        if (rows.isEmpty()) return null;
        SessionUserRow r = rows.getFirst();
        if (!r.expiresAt().isAfter(now) || !"active".equals(r.status())) {
            jdbc.update("DELETE FROM sessions WHERE id = ?", id);
            return null;
        }

        List<GrantDto> grants = grantsOf(r.userId());
        boolean isStaff = grants.stream().anyMatch(g -> STAFF_ROLES.contains(g.role()));
        Duration ttl = isStaff ? STAFF_SESSION_TTL : SESSION_TTL;

        Instant expiresAt = r.expiresAt();
        boolean renewed = false;
        if (Duration.between(now, expiresAt).compareTo(ttl.dividedBy(2)) < 0) {
            expiresAt = now.plus(ttl);
            renewed = true;
            jdbc.update("UPDATE sessions SET expires_at = ?, last_seen_at = ? WHERE id = ?",
                    Timestamp.from(expiresAt), Timestamp.from(now), id);
        } else if (Duration.between(r.lastSeenAt(), now).compareTo(Duration.ofHours(1)) > 0) {
            jdbc.update("UPDATE sessions SET last_seen_at = ? WHERE id = ?", Timestamp.from(now), id);
        }

        boolean mfaVerified = r.mfaVerifiedAt() != null;
        boolean mfaPending = !mfaVerified && (r.mfaEnabledAt() != null || requiresMfa(grants));
        UserDto user = new UserDto(r.userId(), r.email(), r.fullName(), r.phone(), r.status(), r.emailVerifiedAt(), r.mustChangePassword(), grants);
        return new SessionValidation(id, expiresAt, mfaVerified, mfaPending, renewed, user);
    }

    /**
     * The session for a private endpoint. Refuses anyone not fully signed in: two-step verification still to do, a
     * temporary password still to change, or a shop / business Gloma Online has not approved. Every private endpoint
     * must use this; validateSession alone only says who the cookie belongs to.
     */
    public SessionValidation requireSession(String token) {
        SessionValidation session = validateSession(token);
        if (session == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "unauthorized", "Sign in required.");
        }
        if (session.mfaPending()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "mfa_required", "Finish two-step verification on the website first.");
        }
        if (session.user().mustChangePassword()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "password_change_required", "Change your temporary password on the website first.");
        }
        String waiting = approvalStatus(session.user().id(), session.user().grants());
        if (waiting != null) throw notApproved(waiting);
        return session;
    }

    private static boolean requiresMfa(List<GrantDto> grants) {
        return grants.stream().anyMatch(g -> MFA_REQUIRED_ROLES.contains(g.role()));
    }

    /**
     * "pending_approval" / "rejected" when every shop or business of this account is still waiting or was turned down,
     * else null. Staff never wait. Same rule as approvalStatusFor in the frontend's auth service.
     */
    private String approvalStatus(UUID userId, List<GrantDto> grants) {
        if (grants.stream().anyMatch(g -> STAFF_ROLES.contains(g.role()))) return null;
        if (grants.stream().allMatch(g -> g.shopId() == null && g.organizationId() == null)) return null;
        List<String> statuses = jdbc.query(
                """
                SELECT s.status::text AS status FROM user_roles r JOIN shops s ON s.id = r.shop_id WHERE r.user_id = ?
                UNION ALL
                SELECT o.status::text AS status FROM user_roles r JOIN organizations o ON o.id = r.organization_id WHERE r.user_id = ?
                """,
                (rs, i) -> rs.getString("status"),
                userId, userId
        );
        if (statuses.stream().anyMatch(s -> !WAITING_STATUSES.contains(s))) return null;
        return statuses.stream().allMatch("rejected"::equals) ? "rejected" : "pending_approval";
    }

    private static ApiException notApproved(String waiting) {
        return new ApiException(HttpStatus.FORBIDDEN, waiting, "rejected".equals(waiting)
                ? "Gloma Online didn't approve this account. Contact Gloma Online support."
                : "Your account is waiting for Gloma Online to approve it. You can sign in as soon as it is approved.");
    }

    public void signOut(String token, RequestMeta meta) {
        if (token == null || token.isBlank()) return;
        SessionValidation existing = validateSession(token);
        jdbc.update("DELETE FROM sessions WHERE id = ?", passwords.sha256Hex(token));
        if (existing != null) {
            audit(meta, "auth.signout", existing.user().id(), "user", existing.user().id().toString());
        }
    }

    public void requestPasswordReset(String rawEmail, RequestMeta meta) {
        Instant now = Instant.now();
        String email = normalizeEmail(rawEmail);
        if (!rateLimit("reset:email:" + email, 3, Duration.ofHours(1), now)) return;

        List<UUID> ids = jdbc.query(
                "SELECT id FROM users WHERE email = ? AND status IN ('active', 'pending_verification')",
                (rs, i) -> rs.getObject("id", UUID.class),
                email
        );
        if (ids.isEmpty()) return;

        String token = issueToken(ids.getFirst(), "password_reset", RESET_TTL, now);
        String link = app.normalizedFrontendUrl() + "/reset-password?token=" + token;
        emailService.queueAndSend(
                email,
                "Reset your Gloma Online password",
                "Reset your password:\n" + link + "\n\nThis link works for 1 hour and only once. If you did not ask for this, ignore this email; your password stays the same.",
                "password_reset"
        );
        audit(meta, "auth.password_reset_requested", ids.getFirst(), "user", ids.getFirst().toString());
    }

    @Transactional
    public void resetPassword(ResetPasswordRequest req, RequestMeta meta) {
        Instant now = Instant.now();
        UUID userId = consumeToken(req.token(), "password_reset", now);
        if (userId == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "invalid_token", "This reset link is invalid or has expired.");
        }
        jdbc.update(
                "UPDATE users SET password_hash = ?, must_change_password = false, updated_at = ? WHERE id = ?",
                passwords.hash(req.password()), Timestamp.from(now), userId
        );
        jdbc.update("DELETE FROM sessions WHERE user_id = ?", userId);
        audit(meta, "auth.password_reset", userId, "user", userId.toString());
    }

    private List<GrantDto> grantsOf(UUID userId) {
        return jdbc.query(
                "SELECT role, organization_id, shop_id FROM user_roles WHERE user_id = ?",
                (rs, i) -> new GrantDto(
                        rs.getString("role"),
                        rs.getObject("organization_id", UUID.class),
                        rs.getObject("shop_id", UUID.class)
                ),
                userId
        );
    }

    private String issueToken(UUID userId, String purpose, Duration ttl, Instant now) {
        String token = passwords.randomToken();
        String hash = passwords.sha256Hex(token);
        jdbc.update(
                """
                INSERT INTO auth_tokens (user_id, purpose, token_hash, expires_at)
                VALUES (?, ?::token_purpose, ?, ?)
                """,
                userId, purpose, hash, Timestamp.from(now.plus(ttl))
        );
        return token;
    }

    private UUID consumeToken(String rawToken, String purpose, Instant now) {
        if (rawToken == null || rawToken.isBlank()) return null;
        String hash = passwords.sha256Hex(rawToken.trim());
        List<UUID> ids = jdbc.query(
                """
                UPDATE auth_tokens
                SET used_at = ?
                WHERE token_hash = ?
                  AND purpose = ?::token_purpose
                  AND used_at IS NULL
                  AND expires_at > ?
                RETURNING user_id
                """,
                (rs, i) -> rs.getObject("user_id", UUID.class),
                Timestamp.from(now), hash, purpose, Timestamp.from(now)
        );
        return ids.isEmpty() ? null : ids.getFirst();
    }

    private boolean rateLimit(String key, int limit, Duration window, Instant now) {
        long windowMs = window.toMillis();
        Instant windowStart = Instant.ofEpochMilli((now.toEpochMilli() / windowMs) * windowMs);
        Integer hits = jdbc.queryForObject(
                """
                INSERT INTO rate_limits (key, window_start, hits)
                VALUES (?, ?, 1)
                ON CONFLICT (key, window_start)
                DO UPDATE SET hits = rate_limits.hits + 1
                RETURNING hits
                """,
                Integer.class,
                key, Timestamp.from(windowStart)
        );
        return hits != null && hits <= limit;
    }

    private int rateLimitHits(String key, Duration window, Instant now) {
        long windowMs = window.toMillis();
        Instant windowStart = Instant.ofEpochMilli((now.toEpochMilli() / windowMs) * windowMs);
        List<Integer> hits = jdbc.query(
                "SELECT hits FROM rate_limits WHERE key = ? AND window_start = ?",
                (rs, i) -> rs.getInt("hits"),
                key, Timestamp.from(windowStart)
        );
        return hits.isEmpty() ? 0 : hits.getFirst();
    }

    private void audit(RequestMeta meta, String action, UUID actorUserId, String targetType, String targetId) {
        jdbc.update(
                """
                INSERT INTO audit_logs (action, actor_user_id, target_type, target_id, ip, user_agent)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                action, actorUserId, targetType, targetId, meta.ip(), truncate(meta.userAgent(), 300)
        );
    }

    private static String normalizeEmail(String email) {
        return email.trim().toLowerCase();
    }

    private static String normalizePhone(String phone) {
        String d = phone.replaceAll("[\\s-]", "");
        if (d.startsWith("0") && d.length() == 10) return "+94" + d.substring(1);
        return d;
    }

    private static String safeIp(RequestMeta meta) {
        return meta.ip() == null || meta.ip().isBlank() ? "?" : meta.ip();
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private static String truncate(String s, int max) {
        if (s == null) return null;
        return s.length() <= max ? s : s.substring(0, max);
    }

    private static Instant toInstant(Timestamp ts) {
        return ts == null ? null : ts.toInstant();
    }

    private record UserRow(
            UUID id, String email, String passwordHash, String fullName, String phone,
            String status, Instant emailVerifiedAt, Instant mfaEnabledAt, boolean mustChangePassword
    ) {}

    private record SessionUserRow(
            Instant expiresAt, Instant lastSeenAt, Instant mfaVerifiedAt,
            UUID userId, String email, String fullName, String phone,
            String status, Instant emailVerifiedAt, Instant mfaEnabledAt, boolean mustChangePassword
    ) {}
}
