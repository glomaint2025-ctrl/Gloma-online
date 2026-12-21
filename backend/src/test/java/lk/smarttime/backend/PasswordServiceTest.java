package lk.smarttime.backend;

import lk.smarttime.backend.security.PasswordService;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;


import static org.junit.jupiter.api.Assertions.*;

/** The website and this backend share the users table, so each must accept the passwords the other saves. */
class PasswordServiceTest {
    private static final String PASSWORD = "Sinhala ශ්‍රී ﬁ 2026!";
    /** Made by hashPassword in frontend/src/server/lib/crypto.ts. */
    private static final String FROM_WEBSITE = "scrypt$131072$8$1$aRBnQX2FRO5M2VLBeJvoLg==$g6D4jSC3H+U8nd4Fl5hc4kJvpOgrYcWvegTR5wU0J89lnWz5DJi4DYrDzQM9gQlSl5VLxkI07BOLnvk4UBweuw==";
    private final PasswordService passwords = new PasswordService();

    @Test
    void acceptsAndKeepsThePasswordsTheWebsiteSaves() {
        assertTrue(passwords.verify(PASSWORD, FROM_WEBSITE));
        assertFalse(passwords.verify("wrong", FROM_WEBSITE));
        assertFalse(passwords.needsRehash(FROM_WEBSITE)); // signing in here must not rewrite it
    }

    @Test
    void savesTheWebsitesFormat() {
        String saved = passwords.hash(PASSWORD);
        assertTrue(saved.matches("scrypt\\$131072\\$8\\$1\\$[A-Za-z0-9+/]{22}==\\$[A-Za-z0-9+/]{86}=="), saved);
        assertTrue(passwords.verify(PASSWORD, saved));
        assertNotEquals(saved, passwords.hash(PASSWORD));
    }

    @Test
    void replacesOldBcryptPasswordsAtTheNextSignIn() {
        String old = new BCryptPasswordEncoder(4).encode("old password 1");
        assertTrue(passwords.verify("old password 1", old));
        assertTrue(passwords.needsRehash(old));
    }
}
