package lk.smarttime.backend.mail;

import lk.smarttime.backend.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;

@Service
public class EmailService {
    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    private final JdbcTemplate jdbc;
    private final JavaMailSender mailSender;
    private final AppProperties app;
    private final String smtpHost;

    public EmailService(
            JdbcTemplate jdbc,
            JavaMailSender mailSender,
            AppProperties app,
            @Value("${spring.mail.host:}") String smtpHost
    ) {
        this.jdbc = jdbc;
        this.mailSender = mailSender;
        this.app = app;
        this.smtpHost = smtpHost;
    }

    public boolean isSmtpConfigured() {
        return smtpHost != null && !smtpHost.isBlank();
    }

    /**
     * Records every outgoing email in Supabase email_outbox and sends it via SMTP when configured.
     */
    public void queueAndSend(String to, String subject, String body, String template) {
        String provider = isSmtpConfigured() ? "smtp" : "dev-outbox";
        UUID id = jdbc.queryForObject(
                """
                INSERT INTO email_outbox (to_address, subject, body_text, template, provider)
                VALUES (?, ?, ?, ?, ?)
                RETURNING id
                """,
                UUID.class,
                to, subject, body, template, provider
        );

        if (!isSmtpConfigured()) {
            return;
        }

        try {
            SimpleMailMessage msg = new SimpleMailMessage();
            msg.setFrom(app.emailFrom());
            msg.setTo(to);
            msg.setSubject(subject);
            msg.setText(body);
            mailSender.send(msg);

            jdbc.update(
                    "UPDATE email_outbox SET sent_at = ?, error = NULL WHERE id = ?",
                    Timestamp.from(Instant.now()), id
            );
        } catch (Exception ex) {
            String message = ex.getMessage() != null ? ex.getMessage() : ex.getClass().getSimpleName();
            if (message.length() > 1000) message = message.substring(0, 1000);
            log.error("[email:smtp] Failed sending {} to {}: {}", template, to, message);
            jdbc.update("UPDATE email_outbox SET error = ? WHERE id = ?", message, id);
        }
    }
}
