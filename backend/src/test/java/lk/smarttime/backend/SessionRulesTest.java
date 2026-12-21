package lk.smarttime.backend;

import lk.smarttime.backend.auth.AuthDtos.*;
import lk.smarttime.backend.auth.AuthService;
import lk.smarttime.backend.common.ApiException;
import lk.smarttime.backend.common.ApiExceptionHandler;
import lk.smarttime.backend.config.AppProperties;
import lk.smarttime.backend.finance.FinanceApiController;
import lk.smarttime.backend.integrations.ApiKeyService;
import lk.smarttime.backend.integrations.IntegrationController;
import lk.smarttime.backend.mail.EmailService;
import lk.smarttime.backend.orders.OrderApiController;
import lk.smarttime.backend.security.PasswordService;
import lk.smarttime.backend.security.SessionCookieHelper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.sql.ResultSet;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Two-step verification, temporary passwords and approval, on sign-in and on every private endpoint. The database is mocked. */
class SessionRulesTest {
    private static final UUID USER = UUID.randomUUID(), SHOP = UUID.randomUUID();
    private static final String PASSWORD = "correct horse 1";
    private final JdbcTemplate jdbc = mock(JdbcTemplate.class);
    private final PasswordService passwords = new PasswordService();
    private final SessionCookieHelper cookies = mock(SessionCookieHelper.class);
    private AuthService auth;
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        auth = new AuthService(jdbc, passwords, mock(EmailService.class), new AppProperties("http://localhost:3100", false, "st_session", false, "x", "t"));
        when(jdbc.queryForObject(contains("INSERT INTO rate_limits"), eq(Integer.class), any(Object[].class))).thenReturn(1);
        when(cookies.readToken(any())).thenReturn("token");
        ApiKeyService keys = new ApiKeyService(jdbc, passwords);
        mvc = MockMvcBuilders.standaloneSetup(
                new OrderApiController(jdbc, auth, cookies, keys), new FinanceApiController(jdbc, auth, cookies, keys), new IntegrationController(keys, auth, cookies)
        ).setControllerAdvice(new ApiExceptionHandler()).build();
    }

    private void rows(String sql, ResultSet... rs) {
        when(jdbc.query(contains(sql), any(RowMapper.class), any(Object[].class))).thenAnswer(i -> {
            RowMapper<?> m = i.getArgument(1);
            return Arrays.stream(rs).map(r -> {
                try { return m.mapRow(r, 0); } catch (Exception e) { throw new IllegalStateException(e); }
            }).toList();
        });
    }

    private void account(String role, String shopStatus, boolean mfaVerified, boolean temporaryPassword) throws Exception {
        ResultSet u = mock(ResultSet.class);
        when(u.getObject("id", UUID.class)).thenReturn(USER);
        when(u.getString("status")).thenReturn("active");
        when(u.getString("password_hash")).thenReturn(passwords.hash(PASSWORD));
        when(u.getBoolean("must_change_password")).thenReturn(temporaryPassword);
        when(u.getTimestamp("expires_at")).thenReturn(Timestamp.from(Instant.now().plus(Duration.ofDays(29))));
        when(u.getTimestamp("last_seen_at")).thenReturn(Timestamp.from(Instant.now()));
        if (mfaVerified) when(u.getTimestamp("mfa_verified_at")).thenReturn(Timestamp.from(Instant.now()));
        ResultSet g = mock(ResultSet.class);
        when(g.getString("role")).thenReturn(role);
        if (shopStatus != null) when(g.getObject("shop_id", UUID.class)).thenReturn(SHOP);
        ResultSet s = mock(ResultSet.class);
        when(s.getString("status")).thenReturn(shopStatus);
        rows("FROM users WHERE email", u);
        rows("FROM sessions s", u);
        rows("SELECT role, organization_id", g);
        rows("JOIN shops s", s);
    }

    private void refused(String path, String code) throws Exception {
        mvc.perform(get(path)).andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value(code));
    }

    private SignInResult signIn() {
        return auth.signIn(new SignInRequest("a@b.test", PASSWORD), new RequestMeta("1.1.1.1", "test"));
    }

    @Test
    void anAdminWithOnlyAPasswordReachesNothing() throws Exception {
        account("super_admin", null, false, false);
        assertEquals("enroll", signIn().mfa());
        for (String p : List.of("/api/v1/orders", "/api/v1/finance/summary", "/api/v1/finance/balances", "/api/v1/integrations/keys")) refused(p, "mfa_required");
    }

    @Test
    void anAdminWhoFinishedTwoStepGetsIn() throws Exception {
        account("super_admin", null, true, false);
        mvc.perform(get("/api/v1/orders")).andExpect(status().isOk());
        mvc.perform(get("/api/v1/integrations/keys")).andExpect(status().isOk());
    }

    @Test
    void supportOfficersNeedTwoStepOnlyIfTheyTurnedItOn() throws Exception {
        account("support_officer", null, false, false);
        assertEquals("none", signIn().mfa());
        mvc.perform(get("/api/v1/orders")).andExpect(status().isOk());
    }

    @Test
    void unapprovedResellersCannotSignInOrUseAnOldSession() throws Exception {
        for (String[] c : new String[][]{{"pending_approval", "pending_approval"}, {"rejected", "rejected"}}) {
            account("seller", c[0], false, false);
            assertEquals(c[1], assertThrows(ApiException.class, this::signIn).getCode());
            refused("/api/v1/orders", c[1]);
            refused("/api/v1/finance/balances", c[1]);
        }
        verify(jdbc, never()).update(contains("INSERT INTO sessions"), any(Object[].class));
    }

    @Test
    void approvedResellersGetInOnceTheyChangeATemporaryPassword() throws Exception {
        account("seller", "approved", false, false);
        assertEquals("none", signIn().mfa());
        mvc.perform(get("/api/v1/orders")).andExpect(status().isOk());
        account("seller", "approved", false, true);
        refused("/api/v1/orders", "password_change_required");
    }

    @Test
    void noSessionIsUnauthorized() throws Exception {
        mvc.perform(get("/api/v1/orders")).andExpect(status().isUnauthorized());
    }
}
