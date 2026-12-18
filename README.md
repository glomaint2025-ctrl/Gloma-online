# Gloma Online

Separated monorepo with a Next.js frontend and a Spring Boot backend.

| Folder | Stack | Local Run |
|---|---|---|
| [`frontend/`](frontend/) | Next.js 16 + React 19 | `cd frontend && npm install && npm run dev` (port `3100`) |
| [`backend/`](backend/) | Java 21 + Spring Boot 3.4 (Maven) | `cd backend && mvn spring-boot:run` (port `8080`) |

## Production VPS Deploy (Docker Compose + Caddy Auto-SSL)

1. Point your domain's `A` record to your VPS IP.
2. Clone the repo on the VPS and copy `.env.prod.example` to `.env` with your real values:
   ```bash
   cp .env.prod.example .env
   ```
3. Build and start all services (`frontend`, `backend`, `caddy` with automatic free HTTPS):
   ```bash
   docker compose -f docker-compose.prod.yml up -d --build
   ```

Caddy routes `/api/*` to Spring Boot (`:8080`) and `/*` to Next.js (`:3100`) on the same domain.

See [`frontend/README.md`](frontend/README.md) and [`backend/README.md`](backend/README.md) for details.
