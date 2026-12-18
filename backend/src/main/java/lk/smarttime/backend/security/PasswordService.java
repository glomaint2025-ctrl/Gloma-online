package lk.smarttime.backend.security;

import org.bouncycastle.crypto.generators.SCrypt;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.text.Normalizer;
import java.util.Base64;
import java.util.HexFormat;

/**
 * Supports both BCrypt ($2a$/$2b$) and the legacy Next.js scrypt format
 * (scrypt$N$r$p$saltB64$hashB64), so accounts created by either backend sign in seamlessly.
 */
@Service
public class PasswordService {
    private static final SecureRandom RANDOM = new SecureRandom();
    private final BCryptPasswordEncoder bcrypt = new BCryptPasswordEncoder(12);
    private final String dummyHash = bcrypt.encode("not-a-real-password");

    public String hash(String rawPassword) {
        return bcrypt.encode(Normalizer.normalize(rawPassword, Normalizer.Form.NFKC));
    }

    public boolean verify(String rawPassword, String storedHash) {
        if (rawPassword == null || storedHash == null || storedHash.isBlank()) {
            bcrypt.matches("dummy", dummyHash);
            return false;
        }
        String normalized = Normalizer.normalize(rawPassword, Normalizer.Form.NFKC);
        if (storedHash.startsWith("$2a$") || storedHash.startsWith("$2b$") || storedHash.startsWith("$2y$")) {
            return bcrypt.matches(normalized, storedHash);
        }
        if (storedHash.startsWith("scrypt$")) {
            return verifyScrypt(normalized, storedHash);
        }
        return false;
    }

    public boolean verifyDummy(String rawPassword) {
        return bcrypt.matches(rawPassword == null ? "" : rawPassword, dummyHash);
    }

    public boolean needsRehash(String storedHash) {
        return storedHash != null && storedHash.startsWith("scrypt$");
    }

    private boolean verifyScrypt(String normalizedPassword, String stored) {
        String[] parts = stored.split("\\$");
        if (parts.length != 6) return false;
        try {
            int n = Integer.parseInt(parts[1]);
            int r = Integer.parseInt(parts[2]);
            int p = Integer.parseInt(parts[3]);
            byte[] salt = Base64.getDecoder().decode(parts[4]);
            byte[] expected = Base64.getDecoder().decode(parts[5]);
            byte[] actual = SCrypt.generate(normalizedPassword.getBytes(StandardCharsets.UTF_8), salt, n, r, p, expected.length);
            return MessageDigest.isEqual(actual, expected);
        } catch (Exception e) {
            return false;
        }
    }

    public String randomToken() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    public String sha256Hex(String value) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
