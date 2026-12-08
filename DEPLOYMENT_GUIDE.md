# FrameStudio Production Deployment Guide

## 1. Pre-Deployment Checklist
Before setting `NODE_ENV=production` and serving real customers:
- [ ] Managed MySQL 8.0+ database provisioned with automated daily backups and TLS connections.
- [ ] Populate `server/.env` using `server/.env.production.example` with unique 64-char cryptographic secrets (`JWT_*`, `COOKIE_SECRET`, `CSRF_SECRET`).
- [ ] Configure Google Cloud Console OAuth authorized origins & callback URLs (`GOOGLE_CLIENT_ID`, `VITE_GOOGLE_CLIENT_ID`).
- [ ] Switch PayHere credentials to live or sandbox merchant keys with public HTTPS `PAYHERE_NOTIFY_URL` (`PAYHERE_SANDBOX=false` for live).
- [ ] Configure Cloudinary (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`) so client galleries and uploads persist independently of container/VM disk.
- [ ] Configure production SMTP relay (`SMTP_HOST`/`PORT` + SPF/DKIM/DMARC records) and verify delivery in `/admin/emails`.

---

## 2. Build Frontend Assets

```powershell
# Ensure client/.env contains production VITE_API_BASE_URL, VITE_SOCKET_URL, VITE_GOOGLE_CLIENT_ID
npm --prefix client ci
npm --prefix client run build
```

Output is written cleanly to `client/dist/` with route-level code splitting (`React.lazy`) and separated vendor chunks (`react-vendor`, `motion-vendor`, `swiper-vendor`).

---

## 3. Run Migrations Safely

```bash
NODE_ENV=production npm --prefix server run db:migrate
```
*(Run `db:seed` only on initial fresh setup — seeds use `INSERT IGNORE` / idempotent guards where applicable, and migrations never drop existing data.)*

---

## 4. Process Management, Error Logging & Background Worker

FrameStudio includes [ecosystem.config.cjs](./ecosystem.config.cjs) for PM2 process supervision:

```bash
pm2 start ecosystem.config.cjs --env production
pm2 save
```

This runs:
- `framestudio-api` (`server/src/server.js`) with graceful `SIGINT`/`SIGTERM` HTTP/Socket.IO/MySQL pool shutdown, `NODE_ENV=production` JSON logging + persistent 5xx errors appended cleanly to `server/logs/error.log`.
- `framestudio-email-worker` (`server/src/workers/email.worker.js`) for reliable queue retries and scheduled reminders.

## 5. Reverse Proxy & HTTPS (Nginx Template)

A complete hardened reference config is included at [deploy/nginx.framestudio.conf](./deploy/nginx.framestudio.conf) covering TLS 1.2/1.3 termination, HSTS, `client_max_body_size 160M`, WebSocket upgrade on `/socket.io/`, and private storage blocking (`/private_storage/` -> `403`). Set `ENFORCE_HTTPS=true` in `server/.env` alongside Nginx TLS termination.

## 6. Post-Deploy Verification

1. Follow every gate in [PRODUCTION_CHECKLIST.md](./PRODUCTION_CHECKLIST.md).
2. Confirm `GET /api/health/readiness` returns HTTP `200` with `databaseConnected: true`, `jwtReady: true`.
3. Sign in to `/admin/emails` as `super_admin`, inspect SMTP handshake (`Connected`), and send a test email.
4. Perform one end-to-end **PayHere Sandbox** checkout (`PAYHERE_SANDBOX=true`) and verify the HTTPS IPN webhook before enabling live charges.
