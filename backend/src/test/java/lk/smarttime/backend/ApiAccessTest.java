package lk.smarttime.backend;

import lk.smarttime.backend.catalog.InventoryApiController;
import lk.smarttime.backend.catalog.ProductApiController;
import lk.smarttime.backend.common.ApiExceptionHandler;
import lk.smarttime.backend.config.AppProperties;
import lk.smarttime.backend.integrations.ApiKeyService;
import lk.smarttime.backend.logistics.TrackingApiController;
import lk.smarttime.backend.security.PasswordService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.sql.ResultSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Who may send courier updates and who may see the company price. The database is mocked; keys are checked for real. */
class ApiAccessTest {
    private static final String BODY = "{\"trackingNumber\":\"TRK-1\",\"status\":\"delivered\"}";
    private final JdbcTemplate jdbc = mock(JdbcTemplate.class);
    private final PasswordService passwords = new PasswordService();
    private MockMvc mvc;

    @BeforeEach
    void setUp() throws Exception {
        key("courier-a-key", "tracking:write:courier-a");
        key("partner-key", "products:read,inventory:read,orders:read");
        when(jdbc.queryForList(contains("FROM shipments s"), any(Object[].class)))
                .thenReturn(List.of(Map.of("id", UUID.randomUUID(), "order_id", UUID.randomUUID(), "current_status", "dispatched")));
        when(jdbc.queryForList(contains("FROM products p"), any(Object[].class))).thenAnswer(i -> List.of(row()));
        when(jdbc.queryForList(contains("FROM product_variants pv"), any(Object[].class))).thenAnswer(i -> List.of(row()));
        when(jdbc.update(contains("INSERT INTO courier_events"), any(Object[].class))).thenReturn(1);

        ApiKeyService keys = new ApiKeyService(jdbc, passwords);
        mvc = MockMvcBuilders.standaloneSetup(
                new TrackingApiController(jdbc, passwords, keys), new ProductApiController(jdbc, keys, new AppProperties("https://shop.test/", true, "c", false, "a@shop.test", "t")), new InventoryApiController(jdbc, keys)
        ).setControllerAdvice(new ApiExceptionHandler()).build();
    }

    private static Map<String, Object> row() {
        return new HashMap<>(Map.of("id", UUID.randomUUID(), "retail_price_cents", 5000, "company_price_cents", 4000, "min_price_cents", 4200));
    }

    private void key(String plain, String scopes) throws Exception {
        ResultSet rs = mock(ResultSet.class);
        when(rs.getString("scopes")).thenReturn(scopes);
        when(jdbc.query(contains("FROM api_connections"), any(RowMapper.class), eq(passwords.sha256Hex(plain))))
                .thenAnswer(i -> List.of(((RowMapper<?>) i.getArgument(1)).mapRow(rs, 0)));
    }

    private static MockHttpServletRequestBuilder webhook(String courier) {
        return post("/api/v1/webhooks/courier/" + courier).contentType(MediaType.APPLICATION_JSON).content(BODY);
    }

    @Test
    void webhookRefusesAnyoneWithoutThatCouriersKeyAndChangesNothing() throws Exception {
        mvc.perform(webhook("courier-a")).andExpect(status().isUnauthorized());
        mvc.perform(webhook("courier-a").header("X-API-Key", "wrong")).andExpect(status().isUnauthorized());
        mvc.perform(webhook("courier-a").header("X-API-Key", "partner-key")).andExpect(status().isForbidden());
        mvc.perform(webhook("courier-b").header("X-API-Key", "courier-a-key")).andExpect(status().isForbidden());
        verify(jdbc, never()).update(anyString(), any(Object[].class));
    }

    @Test
    void webhookAcceptsTheCouriersOwnKey() throws Exception {
        mvc.perform(webhook("courier-a").header("X-API-Key", "courier-a-key")).andExpect(status().isOk());
        verify(jdbc).update(contains("UPDATE orders"), any(Object[].class));
    }

    @Test
    void confidentialPricesAreHiddenWithoutAPartnerKey() throws Exception {
        mvc.perform(get("/api/v1/products")).andExpect(status().isOk())
                .andExpect(jsonPath("$.products[0].retail_price_cents").value(5000))
                .andExpect(jsonPath("$.products[0].company_price_cents").doesNotExist());
        mvc.perform(get("/api/v1/products/lamp")).andExpect(status().isOk())
                .andExpect(jsonPath("$.variants[0].company_price_cents").doesNotExist())
                .andExpect(jsonPath("$.variants[0].min_price_cents").doesNotExist());
        mvc.perform(get("/api/v1/inventory/LAMP")).andExpect(status().isOk())
                .andExpect(jsonPath("$.item.company_price_cents").doesNotExist());
        mvc.perform(get("/api/v1/products").header("X-API-Key", "wrong")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/products").header("X-API-Key", "courier-a-key")).andExpect(status().isForbidden());
    }

    @Test
    void partnersStillSeeTheCompanyPrice() throws Exception {
        mvc.perform(get("/api/v1/products").header("X-API-Key", "partner-key"))
                .andExpect(jsonPath("$.products[0].company_price_cents").value(4000));
        mvc.perform(get("/api/v1/products/lamp").header("X-API-Key", "partner-key"))
                .andExpect(jsonPath("$.variants[0].company_price_cents").value(4000));
        mvc.perform(get("/api/v1/inventory/LAMP").header("X-API-Key", "partner-key"))
                .andExpect(jsonPath("$.item.company_price_cents").value(4000));
    }

    @Test
    void productPhotosAreFullAddresses() throws Exception {
        Map<String, Object> product = row();
        product.put("images", "photo-1,photo-2");
        when(jdbc.queryForList(contains("FROM products p"), any(Object[].class))).thenAnswer(i -> List.of(product));
        mvc.perform(get("/api/v1/products")).andExpect(status().isOk())
                .andExpect(jsonPath("$.products[0].images[0]").value("https://shop.test/media/products/photo-1.webp"))
                .andExpect(jsonPath("$.products[0].images[1]").value("https://shop.test/media/products/photo-2.webp"));
    }
}
