package lk.smarttime.backend.common;

import lk.smarttime.backend.mail.EmailService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class HealthController {
    private final JdbcTemplate jdbc;
    private final EmailService emailService;

    public HealthController(JdbcTemplate jdbc, EmailService emailService) {
        this.jdbc = jdbc;
        this.emailService = emailService;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        Integer one = jdbc.queryForObject("SELECT 1", Integer.class);
        return Map.of(
                "ok", Integer.valueOf(1).equals(one),
                "service", "gloma-online-backend",
                "database", "connected",
                "emailProvider", emailService.isSmtpConfigured() ? "smtp" : "dev-outbox"
        );
    }
}
