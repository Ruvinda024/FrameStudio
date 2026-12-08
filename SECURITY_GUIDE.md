# FrameStudio Security Architecture & Operations Guide

## 1. Authentication & Session Security
- **Password Hashing:** `bcrypt` (cost factor `12`) via `auth.service.js`. Password hashes, reset tokens, and verification tokens are never selected or serialized into API responses.
- **Short-Lived JWTs & Session Revocation:** Access tokens (`15m`) and Refresh tokens (`1d` standard / `30d` remember-me) are stored in `httpOnly` cookies (`SameSite=Strict` + `Secure` in production) alongside SHA-256 hashed rows in `user_sessions`. Logout and password resets revoke all active server sessions immediately.
- **Single-Use Tokens:** Email verification tokens (`24h`) and password reset tokens (`60m`) are stored SHA-256 hashed in MySQL and cleared upon first redemption.
- **Google OAuth Safety:** ID tokens are verified cryptographically via Google's `OAuth2Client.verifyIdToken()` checking `audience` and requiring `payload.email_verified === true`. Never accepts unverified emails or client-side claims.

---

## 2. CSRF, CORS, Headers & Rate Limiting
- **CSRF Defense:** Double-submit cookie (`fs_csrf_token` + `X-CSRF-Token` constant-time `crypto.timingSafeEqual` check via `verifyCsrf`) protects authenticated state-changing endpoints (`POST`, `PUT`, `PATCH`, `DELETE`).
- **Security Headers:** Configured via `helmet` (`X-Content-Type-Options: nosniff`, `X-Frame-Options`, `X-Powered-By` disabled).
- **Rate Limiting (`rateLimiter.js`):** General API (`300 / 15m`), authentication endpoints (`25 / 15m`), verification/reset/SMTP actions (`30 / 15m`), contact form (`10 / 15m`).

---

## 3. 5-Role Access Control Matrix (`middleware/auth.js`)

| Role | Access Scope | Privilege Guardrails |
| --- | --- | --- |
| `customer` | Own bookings, invoices, private galleries, notification prefs, profile | Blocked from `/photographer` and `/admin/*`; strict user ownership checks prevent IDOR |
| `photographer` | Assigned shoots/galleries, media uploads/albums, review submission | Cannot view other customers' unassigned bookings or admin financials |
| `manager` | Bookings desk, availability calendar, galleries, reviews, inquiries, notifications | Blocked (`403`) from Customer PII lists, Packages/Coupons pricing, Payments, Analytics, Email Console, and Settings |
| `admin` | Full operational, financial, analytics, customer, and email console access | Cannot escalate any account to `admin` or `super_admin` |
| `super_admin` | Full platform governance + Admin/Super Admin role management | Audited in `activity_logs` |

---

## 4. Upload, Storage & Export Protections
- **Binary Magic-Byte Validation (`utils/mediaValidation.js`):** Avatars, package covers, and gallery media undergo magic-byte inspection (`JPEG`, `PNG`, `WebP`, `MP4/MOV`, `WebM`) and `sharp().metadata()` dimension verification before storage. Spoofed MIME/HTML files are rejected (`422`).
- **Private Media Isolation:** Raw client gallery files are never placed under static `/uploads/`. Files either stream via authenticated Cloudinary signed URLs (`expires_at = +300s`) or local out-of-webroot `server/private_storage/galleries/` using canonical `path.resolve()` containment checks.
- **CSV & HTML XSS Defense:** Analytics CSV cells neutralize leading formula triggers (`=`, `+`, `-`, `@`, `\t`, `\r`); email template variables are HTML-escaped and edited template bodies strip `<script>`, `<iframe>`, and `on*=` attributes.

---

## 5. Payment Integrity
- **Server-Side Pricing:** Packages, add-ons, coupons, taxes, and deposits compute strictly on the backend (`pricing.service.js`); frontend totals are never trusted.
- **PayHere Verification:** Gateway callbacks verify merchant secret MD5 signatures, exact amount/currency match against server `payments` records inside MySQL `FOR UPDATE` transactions, and deduplicate replays via `payment_events.gateway_event_key`.
