package lk.smarttime.backend.auth;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class AuthDtos {
    private AuthDtos() {}

    public record RequestMeta(String ip, String userAgent) {}

    public record GrantDto(String role, UUID organizationId, UUID shopId) {}

    public record UserDto(
            UUID id,
            String email,
            String fullName,
            String phone,
            String status,
            Instant emailVerifiedAt,
            boolean mustChangePassword,
            List<GrantDto> grants
    ) {}

    public record SessionValidation(
            String sessionId,
            Instant expiresAt,
            boolean mfaVerified,
            boolean mfaPending,
            boolean renewed,
            UserDto user
    ) {}

    public record RegisterSellerRequest(
            @NotBlank(message = "Enter your full name.")
            @Size(min = 2, max = 120)
            String fullName,

            @NotBlank(message = "Enter your email address.")
            @Email(message = "Enter a valid email address.")
            String email,

            @NotBlank(message = "Enter your mobile number.")
            @Size(min = 9, max = 20)
            String phone,

            @NotBlank(message = "Choose a password.")
            @Size(min = 10, max = 128, message = "Password must be at least 10 characters.")
            String password,

            @NotBlank(message = "Enter your shop name.")
            @Size(min = 2, max = 80)
            String shopName,

            @NotBlank(message = "Choose a shop link.")
            @Pattern(regexp = "^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$", message = "Use 3–40 lowercase letters, numbers, or hyphens.")
            String handle,

            String district,

            @AssertTrue(message = "Please accept the reseller terms to continue.")
            boolean acceptTerms
    ) {}

    public record SignInRequest(
            @NotBlank(message = "Enter your email address.")
            @Email(message = "Enter a valid email address.")
            String email,

            @NotBlank(message = "Enter your password.")
            String password
    ) {}

    public record SignInResult(
            String token,
            Instant expiresAt,
            String mfa,
            UserDto user
    ) {}

    public record TokenRequest(
            @NotBlank(message = "Verification token is required.")
            String token
    ) {}

    public record EmailRequest(
            @NotBlank(message = "Enter your email address.")
            @Email(message = "Enter a valid email address.")
            String email
    ) {}

    public record ResetPasswordRequest(
            @NotBlank(message = "Reset token is required.")
            String token,

            @NotBlank(message = "Choose a new password.")
            @Size(min = 10, max = 128, message = "Password must be at least 10 characters.")
            String password
    ) {}
}
