# Gloma Online Backend (Spring Boot)

Java 21 + Spring Boot 3.4 REST API backend for Gloma Online, connected directly to the Supabase PostgreSQL database and Gmail SMTP.

## Run locally

```bash
cd backend
cp .env.example .env   # fill in DB_URL, DB_USER, DB_PASS, SMTP_*
mvn spring-boot:run
```

Server starts on `http://localhost:8080`.

## Phase 1 Endpoints (`/api/v1`)

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/v1/health` | Database & email provider health check |
| `GET` | `/api/v1/auth/handle-available?handle=...` | Check shop handle availability |
| `POST` | `/api/v1/auth/register-seller` | Register reseller + shop + send verification email |
| `POST` | `/api/v1/auth/verify-email` | Verify email token |
| `POST` | `/api/v1/auth/resend-verification` | Resend email verification link |
| `POST` | `/api/v1/auth/signin` | Sign in and set HTTP-only `st_session` cookie |
| `POST` | `/api/v1/auth/signout` | Invalidate session and clear cookie |
| `GET` | `/api/v1/auth/me` | Get signed-in user and role grants |
| `POST` | `/api/v1/auth/forgot-password` | Send password reset email |
| `POST` | `/api/v1/auth/reset-password` | Reset password and revoke all sessions |
