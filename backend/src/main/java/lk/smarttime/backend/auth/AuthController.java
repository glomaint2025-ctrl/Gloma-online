package lk.smarttime.backend.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lk.smarttime.backend.auth.AuthDtos.*;
import lk.smarttime.backend.security.SessionCookieHelper;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {
    private final AuthService authService;
    private final SessionCookieHelper cookies;

    public AuthController(AuthService authService, SessionCookieHelper cookies) {
        this.authService = authService;
        this.cookies = cookies;
    }

    @GetMapping("/handle-available")
    public Map<String, Object> checkHandle(@RequestParam String handle) {
        boolean ok = authService.isHandleAvailable(handle);
        return Map.of(
                "ok", ok,
                "message", ok ? "This link is free." : "That link is taken. Try another."
        );
    }

    @PostMapping("/register-seller")
    public ResponseEntity<Map<String, Object>> registerSeller(
            @Valid @RequestBody RegisterSellerRequest req,
            HttpServletRequest request
    ) {
        UUID userId = authService.registerSeller(req, meta(request));
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "ok", true,
                "userId", userId,
                "message", "Verification email sent."
        ));
    }

    @PostMapping("/verify-email")
    public Map<String, Object> verifyEmail(@Valid @RequestBody TokenRequest req, HttpServletRequest request) {
        authService.verifyEmail(req.token(), meta(request));
        return Map.of("ok", true);
    }

    @PostMapping("/resend-verification")
    public Map<String, Object> resendVerification(@Valid @RequestBody EmailRequest req, HttpServletRequest request) {
        authService.resendVerification(req.email(), meta(request));
        return Map.of("ok", true);
    }

    @PostMapping("/signin")
    public Map<String, Object> signIn(
            @Valid @RequestBody SignInRequest req,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        SignInResult result = authService.signIn(req, meta(request));
        cookies.setCookie(response, result.token(), result.expiresAt());
        return Map.of(
                "ok", true,
                "mfa", result.mfa(),
                "user", result.user()
        );
    }

    @PostMapping("/signout")
    public Map<String, Object> signOut(HttpServletRequest request, HttpServletResponse response) {
        String token = cookies.readToken(request);
        authService.signOut(token, meta(request));
        cookies.clearCookie(response);
        return Map.of("ok", true);
    }

    @GetMapping("/me")
    public ResponseEntity<Map<String, Object>> me(HttpServletRequest request, HttpServletResponse response) {
        String token = cookies.readToken(request);
        SessionValidation session = authService.validateSession(token);
        if (session == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("ok", false, "code", "unauthorized"));
        }
        if (session.renewed()) {
            cookies.setCookie(response, token, session.expiresAt());
        }
        return ResponseEntity.ok(Map.of(
                "ok", true,
                "mfaPending", session.mfaPending(),
                "user", session.user()
        ));
    }

    @PostMapping("/forgot-password")
    public Map<String, Object> forgotPassword(@Valid @RequestBody EmailRequest req, HttpServletRequest request) {
        authService.requestPasswordReset(req.email(), meta(request));
        return Map.of("ok", true);
    }

    @PostMapping("/reset-password")
    public Map<String, Object> resetPassword(
            @Valid @RequestBody ResetPasswordRequest req,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        authService.resetPassword(req, meta(request));
        cookies.clearCookie(response);
        return Map.of("ok", true);
    }

    private static RequestMeta meta(HttpServletRequest req) {
        String fwd = req.getHeader("X-Forwarded-For");
        String ip = (fwd != null && !fwd.isBlank()) ? fwd.split(",")[0].trim() : req.getRemoteAddr();
        return new RequestMeta(ip, req.getHeader("User-Agent"));
    }
}
