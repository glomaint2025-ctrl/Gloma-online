# Gloma Online Backend (Spring Boot)

Java 21 + Spring Boot 3.4 REST API backend for Gloma Online, connected directly to the Supabase PostgreSQL database and Gmail SMTP.

## Run locally

```bash
cd backend
cp .env.example .env   # fill in DB_URL, DB_USER, DB_PASS, SMTP_*
mvn spring-boot:run
```

Server starts on `http://localhost:8080`.

## REST API Endpoints (`/api/v1`)

| Module | Method & Path | Purpose |
|---|---|---|
| **Health** | `GET /api/v1/health` | Database & email provider health check |
| **Auth** | `GET /api/v1/auth/handle-available?handle=...` | Check shop handle availability |
| **Auth** | `POST /api/v1/auth/register-seller` | Register reseller + shop + send verification email |
| **Auth** | `POST /api/v1/auth/verify-email` | Verify email token |
| **Auth** | `POST /api/v1/auth/resend-verification` | Resend email verification link |
| **Auth** | `POST /api/v1/auth/signin` | Sign in and set HTTP-only `st_session` cookie |
| **Auth** | `POST /api/v1/auth/signout` | Invalidate session and clear cookie |
| **Auth** | `GET /api/v1/auth/me` | Get signed-in user and role grants |
| **Auth** | `POST /api/v1/auth/forgot-password` | Send password reset email |
| **Auth** | `POST /api/v1/auth/reset-password` | Reset password and revoke all sessions |
| **Products** | `GET /api/v1/products`, `GET /api/v1/products/{slug}` | Approved products, variants, prices & live stock (Frontend & OnlineXco) |
| **Inventory** | `GET /api/v1/inventory`, `GET /api/v1/inventory/{sku}` | Real-time available/reserved stock per SKU |
| **Orders** | `GET /api/v1/orders` | List orders (Cookie session or OnlineXco `X-API-Key`) |
| **Tracking** | `GET /api/v1/tracking/{reference}?phone=...` | Order & courier tracking timeline |
| **Couriers** | `GET /api/v1/couriers` | Active courier list |
| **Webhooks** | `POST /api/v1/webhooks/courier/{courierCode}` | Universal incoming courier tracking webhook receiver |
| **Finance** | `GET /api/v1/finance/balances`, `GET /api/v1/finance/summary` | 5-bucket earnings balances & platform financial report |
| **Integrations** | `GET / POST / DELETE /api/v1/integrations/keys` | Manage OnlineXco & partner `X-API-Key` credentials |
