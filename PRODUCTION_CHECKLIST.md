# FrameStudio Production Deployment Checklist

Use this controlled verification gate before exposing FrameStudio to real customers. Do **not** skip credential checks or switch payment/email integrations live until verified in staging first.

---

## 1. Environment & Cryptographic Hygiene
- [ ] Copy `server/.env.production.example` to `server/.env` and populate every placeholder value.
- [ ] Generate unique 64-character hex secrets (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SECRET`, `CSRF_SECRET`).
- [ ] Set `NODE_ENV=production`, `TRUST_PROXY=1`, `ENFORCE_HTTPS=true`, `CLIENT_URL=https://yourdomain.com`.
- [ ] Populate `client/.env` using `client/.env.example` with production `https://` `VITE_API_BASE_URL` and `VITE_SOCKET_URL`.
- [ ] Confirm `server/.env` and `client/.env` are excluded from version control and host backups are encrypted.

## 2. Database Production Verification
- [ ] Create isolated production schema and least-privilege DB user (`CREATE DATABASE ...`, scoped grants).
- [ ] Execute `npm --prefix server run db:migrate` safely (never execute destructive drops).
- [ ] Confirm automated backup cron (`npm --prefix server run db:backup` or `mysqldump --single-transaction`) is active.
- [ ] Test backup recovery into an **isolated temporary schema** cleanly (`DATABASE_PRODUCTION.md`).

## 3. External Service Activation Gate
- [ ] **Google OAuth:** Configure authorized origins + redirect URI in Google Cloud Console; set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `VITE_GOOGLE_CLIENT_ID`; execute a live Sign-In test.
- [ ] **PayHere Gateway:** Set **Sandbox** `PAYHERE_MERCHANT_ID` and `PAYHERE_MERCHANT_SECRET` (`PAYHERE_SANDBOX=true`) with public HTTPS `PAYHERE_NOTIFY_URL`; complete one end-to-end sandbox checkout + IPN receipt verification before requesting PayHere Live switch (`PAYHERE_SANDBOX=false`).
- [ ] **Cloudinary:** Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`; upload a test photo/video in `/photographer`, publish in `/admin/galleries`, and confirm signed customer streaming & ZIP download.
- [ ] **SMTP Relay:** Configure verified domain SMTP (`SPF`, `DKIM`, `DMARC` valid) in `server/.env`; check `SMTP Status: Connected` and trigger a test email in `/admin/emails`.

## 4. Infrastructure, HTTPS & Process Monitoring
- [ ] Provision DNS records per [DOMAIN_SETUP.md](./DOMAIN_SETUP.md) and TLS certificates per [HTTPS_SETUP.md](./HTTPS_SETUP.md).
- [ ] Deploy Nginx using [deploy/nginx.framestudio.conf](./deploy/nginx.framestudio.conf) (`client_max_body_size 160M`, WebSocket upgrade on `/socket.io/`, `deny all` on `/private_storage/`).
- [ ] Build client (`npm --prefix client run build`) and launch API + Email Worker via PM2 ([ecosystem.config.cjs](./ecosystem.config.cjs)).
- [ ] Verify `/api/health/readiness` returns HTTP `200` (`databaseConnected: true`, `jwtReady: true`) and inspect `server/logs/error.log`.

## 5. Final Sign-Off Smoke Test
- [ ] Promote initial administrator to `super_admin` and log in cleanly.
- [ ] Perform final desktop + mobile walkthrough across Home, Packages, Booking, Sandbox Checkout, Customer Dashboard, Private Gallery, and Admin Overview.
