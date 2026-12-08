# FrameStudio REST & Socket.IO API Documentation

All endpoints are rooted under `/api` (e.g., `http://localhost:5000/api`).
Authenticated sessions use `httpOnly` cookies (`fs_access_token`, `fs_refresh_token`). All state-changing (`POST`, `PUT`, `PATCH`, `DELETE`) requests from browsers require the double-submit CSRF header `X-CSRF-Token` fetched via `GET /api/auth/csrf-token`.

---

## 1. Health & Readiness
- `GET /api/health` — Basic API & MySQL connectivity probe (`200` / `503`)
- `GET /api/health/readiness` — Detailed non-secret integration readiness matrix

## 2. Public Website API (`/api/public`)
- `GET /api/public/home` — Cached homepage bundle (`settings`, `packages`, `portfolio`, `photographers`, `reviews`, `addOns`)
- `GET /api/public/settings` — Public studio settings
- `GET /api/public/packages` & `GET /api/public/packages/:slug` — Active photography/cinema packages
- `GET /api/public/addons` — Optional enhancements
- `GET /api/public/portfolio` — Filterable portfolio gallery items
- `GET /api/public/photographers` & `GET /api/public/photographers/:slug` — Team showcase & portfolio works
- `GET /api/public/reviews` — Approved client testimonials
- `GET /api/public/faqs` — Categorized FAQ entries
- `GET /api/public/availability/check?date=YYYY-MM-DD&serviceType=...` — Real-time booking date check
- `POST /api/public/contact` — Submit public inquiry (rate-limited)

## 3. Authentication & Profile (`/api/auth`, `/api/profile`)
- `GET /api/auth/csrf-token` — Issue CSRF cookie & token
- `GET /api/auth/config` — Public Google OAuth / SMTP readiness flags
- `POST /api/auth/register` — Customer signup (bcrypt + verification token + welcome email)
- `POST /api/auth/login` — Credential login (`rememberMe` supported)
- `POST /api/auth/google` — Google Identity Services ID token verification
- `POST /api/auth/refresh` — Rotate refresh session & issue new access token
- `POST /api/auth/logout` — Revoke server session & clear cookies (`CSRF`)
- `GET /api/auth/me` — Authenticated safe user profile
- `GET|POST /api/auth/verify-email` & `POST /api/auth/resend-verification`
- `POST /api/auth/forgot-password` & `POST /api/auth/reset-password`
- `GET|PUT /api/profile`, `POST /api/profile/avatar` (magic-byte validated JPG/PNG/WebP), `PUT /api/profile/password`

## 4. Bookings, PayHere Payments & Invoices (`/api/bookings`, `/api/payments`, `/api/invoices`)
- `GET /api/bookings/availability/month?year=&month=&serviceType=` — Monthly availability calendar
- `POST /api/bookings/quote` — Server-side package/add-on/coupon price calculation
- `POST /api/bookings` — Create booking + invoice + availability hold (`CSRF` + `Auth`)
- `GET /api/bookings/my` & `GET /api/bookings/:orderCode` — Customer bookings (owner or staff only)
- `POST /api/bookings/:orderCode/cancel-request` — Request cancellation (`CSRF` + `Auth`)
- `POST /api/payments/payhere/init` — Generate PayHere signed checkout payload (`CSRF` + `Auth`)
- `POST /api/payments/payhere/notify` — Server-to-server PayHere IPN webhook (MD5 checksum verified & idempotent)
- `GET /api/payments/booking/:orderCode` — Payment attempts & receipts (`Auth`)
- `GET /api/invoices/my`, `GET /api/invoices/:invoiceNumber`, `GET /api/invoices/:invoiceNumber/pdf` — PDF invoice download

## 5. Private Galleries, Photographer Portal & Notifications
- `GET /api/galleries/my`, `GET /api/galleries/:slug` — Private client vaults (`Auth` + ACL)
- `POST /api/galleries/:slug/media/:mediaId/favorite` & `POST /api/galleries/:slug/favorites/submit`
- `GET /api/galleries/:slug/media/:mediaId/stream` — Authorized media preview / video Range stream
- `GET /api/galleries/:slug/media/:mediaId/download` & `GET /api/galleries/:slug/download-zip`
- `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`
- `GET|PUT /api/notifications/preferences` — Manage Socket.IO, email, booking reminder, gallery, marketing & promo flags
- `GET /api/photographer/workspace`, `POST /api/photographer/galleries`, `POST /api/photographer/galleries/:slug/albums`, `POST /api/photographer/galleries/:slug/upload`, `DELETE /api/photographer/galleries/:slug/media/:mediaId`, `POST /api/photographer/galleries/:slug/submit-review`

## 6. Admin Console API (`/api/admin/*`)
- **Bookings & Galleries (`manager`, `admin`, `super_admin`):** `/api/admin/bookings/*`, `/api/admin/galleries/*`
- **Operations (`manager+`):** `GET /api/admin/ops/overview`, `GET|POST|DELETE /api/admin/ops/availability*`, `GET|PATCH /api/admin/ops/reviews*`, `GET|PATCH /api/admin/ops/inquiries*`
- **Full Admin (`admin`, `super_admin`):** `/api/admin/ops/customers*`, `/api/admin/ops/photographers*`, `/api/admin/ops/packages*`, `/api/admin/ops/payments*`, `/api/admin/ops/coupons*`, `/api/admin/analytics*` (`GET`, `/export/csv`, `/export/pdf`), `/api/admin/ops/system/settings`, `/api/admin/ops/system/audit-logs`, `/api/admin/ops/system/staff*` (`super_admin` required to promote/demote `admin` or `super_admin`)
- **Email Automation Console (`admin`, `super_admin`):** `/api/admin/ops/emails/dashboard`, `/logs`, `/logs/:id`, `/logs/:id/retry`, `/queue/process`, `/run-reminders`, `/test-smtp`, `/recipients`, `/templates`, `/templates/:key/preview`, `PATCH /templates/:key`

## 7. Real-Time Socket.IO Events
- Connection requires valid `fs_access_token` cookie or `handshake.auth.token`.
- Server emits: `studio:connected`, `notification:new`
- Client emits: `notifications:mark_read` (`{ notificationId }`)
