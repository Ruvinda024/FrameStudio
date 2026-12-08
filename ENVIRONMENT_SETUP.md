# FrameStudio Environment Setup Guide

FrameStudio strictly separates **server-side secrets** (`server/.env`) from **public frontend configuration** (`client/.env`). Startup environment checks are enforced in [env.js](./server/src/config/env.js).

---

## 1. Server Environment Variables (`server/.env`)

### Runtime & Network
| Variable | Default | Notes |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development`, `test`, or `production`. Production enforces `>=32`-char non-placeholder JWT secrets and `Secure` strict cookies. |
| `PORT` | `5000` | Express + Socket.IO HTTP listen port. |
| `TRUST_PROXY` | `1` | Express proxy hops for accurate client IP rate limiting behind Nginx/Cloudflare. |
| `CLIENT_URL` | `http://localhost:5173` | Primary frontend origin used for CORS and email CTA links. |
| `CLIENT_ORIGINS` | *(optional)* | Comma-separated additional allowed CORS origins in production (e.g., `https://framestudio.lk,https://www.framestudio.lk`). |
| `SERVER_URL` | `http://localhost:5000` | Public API base URL (used in avatar/package upload URLs). |

### MySQL Database
| Variable | Default | Notes |
| --- | --- | --- |
| `DB_HOST` | `127.0.0.1` | MySQL hostname. |
| `DB_PORT` | `3306` | MySQL TCP port. |
| `DB_USER` | `framestudio_user` | Dedicated least-privilege MySQL app user. |
| `DB_PASSWORD` | — | Never commit real password. |
| `DB_NAME` | `framestudio_db` | Primary schema name. |
| `DB_CONNECTION_LIMIT` | `10` | Pool size (`20+` recommended in production). |

### Cryptographic Secrets
- `JWT_ACCESS_SECRET` — Required (`>= 32` random chars; placeholder values fail startup in `production`)
- `JWT_REFRESH_SECRET` — Required (`>= 32` random chars)
- `JWT_ACCESS_TTL` — Access token lifetime (default `15m`)
- `COOKIE_SECRET` / `CSRF_SECRET` — Independent 64-char hex strings

### Google OAuth 2.0
1. Create an **OAuth 2.0 Web Client** in Google Cloud Console.
2. Add Authorized JavaScript origins: `http://localhost:5173` (dev) and `https://framestudio.lk` (prod).
3. Add Authorized Redirect URIs matching `GOOGLE_CALLBACK_URL`.
4. Populate:
   - `server/.env`: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`
   - `client/.env`: `VITE_GOOGLE_CLIENT_ID`

### PayHere Payment Gateway
1. Obtain Merchant ID & Merchant Secret from **PayHere Sandbox** (`https://sandbox.payhere.lk`) or Live dashboard.
2. Whitelist your frontend return/cancel URLs and public `PAYHERE_NOTIFY_URL` webhook endpoint in PayHere Merchant Settings.
3. Configure:
   - `PAYHERE_MERCHANT_ID`
   - `PAYHERE_MERCHANT_SECRET` *(server-only; NEVER place in `client/.env`)*
   - `PAYHERE_SANDBOX=true` (`false` only in live production)
   - `PAYHERE_CURRENCY=LKR`
   - `PAYHERE_NOTIFY_URL=https://<public-domain>/api/payments/payhere/notify`

### Cloudinary Cloud Media Storage
1. Configure `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in `server/.env`.
2. Private galleries upload with `type: 'authenticated'` and stream only via short-lived (`300s`) HMAC-signed URLs. When unconfigured in local dev, files store safely in `server/private_storage/galleries/` outside public static routes.

### SMTP Email & Optional Redis Queue
- Specify either:
  - `SMTP_SERVICE=gmail` + Gmail App Password (`SMTP_USER`, `SMTP_PASS`), **or**
  - `SMTP_HOST`, `SMTP_PORT` (`587` STARTTLS / `465` TLS), `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`.
- Set `EMAIL_FROM="FrameStudio <no-reply@yourdomain.com>"`.
- Optional `REDIS_URL=redis://127.0.0.1:6379` (when omitted, the built-in MySQL `email_queue` + `npm run worker:email` handles reliable retries automatically).

---

## 2. Frontend Variables (`client/.env`)

Only public variables prefixed with `VITE_` are bundled into the browser build:
- `VITE_API_BASE_URL=http://localhost:5000/api`
- `VITE_SOCKET_URL=http://localhost:5000`
- `VITE_GOOGLE_CLIENT_ID=your_google_client_id.apps.googleusercontent.com`
