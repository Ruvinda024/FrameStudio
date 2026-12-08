# FrameStudio — Commercial Photography & Cinematography Platform

**FrameStudio** is a full-stack commercial photography and videography web platform with interactive package browsing, multi-step studio bookings, real-time calendar availability, PayHere sandbox/live payment verification, PDF invoice generation, private client photo/video gallery delivery, real-time Socket.IO notifications, email automation, and a 5-role enterprise Admin Studio Console.

---

## Core Architecture

- **Frontend (`client/`):** React 18, Vite, Bootstrap 5.3 grid & utilities with custom black/ivory/champagne-gold design tokens (`Playfair Display` + `Inter`), Bootstrap Icons, Framer Motion, Swiper.js, React Router v6 (`React.lazy` route splitting), and `socket.io-client`.
- **Backend (`server/`):** Node.js (ESM), Express.js, MySQL 8 (`mysql2/promise`), Helmet, strict CORS, double-submit CSRF protection, `express-rate-limit`, Multer + Sharp image optimization & magic-byte validation, PDFKit, Nodemailer (with HTML template sanitization + database retry queue), Socket.IO, Google Auth Library, Cloudinary SDK, and PayHere checksum verification.
- **Database (`database/`):** 7 idempotent migrations (`001`–`007`) and 3 seed scripts (`001`–`003`) with normalized InnoDB schemas, foreign keys, unique constraints, and indexes.

---

## Key Capabilities

1. **Public Luxury Showcase:** Home, About, Photography & Videography Services, Filterable Portfolio + Lightbox, Package Catalog & Details, Photographers, Testimonials, Contact Form, FAQ, and Legal Policies.
2. **Authentication & Security:** Email/password registration, email verification tokens, Google Identity Services OAuth (enforces verified Google email claims), forgot/single-use password reset, `httpOnly` JWT access/refresh session rotation, Remember Me, profile + avatar management, and 5-role RBAC (`customer`, `photographer`, `manager`, `admin`, `super_admin`).
3. **Booking & PayHere Commerce:** Multi-step booking wizard (`BookPage`), server-side pricing/coupon computation, photographer & date conflict checks, PayHere checkout + MD5-verified IPN webhook, idempotency replay protection, downloadable PDF invoices (`INV-YYYY-XXXXX`), and refund request workflows.
4. **Private Client Galleries:** Photographer upload workspace (JPEG/PNG/WebP optimization + MP4/WebM/MOV video), SHA-256 duplicate prevention, Cloudinary signed authenticated delivery or local out-of-webroot private storage, favorites selection, single-file & bulk ZIP downloads.
5. **Email Automation & Real-time Alerts:** 22 seeded responsive HTML templates, Nodemailer delivery logging, automatic retry queue (`npm run worker:email`), admin HTML template editor with Desktop/Mobile live preview, customer notification preference toggles, and authenticated Socket.IO notifications.
6. **Enterprise Admin Studio Console (`/admin`):** Executive KPIs, revenue & booking charts, Customer/Photographer/Package CRUD, Booking & Availability desks, Payments & Refunds, Reviews moderation, Contact Inquiries, Email Automation Console, Audit Logs, and Studio Settings.

---

## Quick Start

```bash
# 1. Configure environments
cp .env.example server/.env
cp client/.env.example client/.env

# 2. Setup database & install dependencies
cd server && npm install && npm run db:setup
cd ../client && npm install

# 3. Run API, background email worker, and Vite dev server
cd ../server && npm run dev
cd ../server && npm run worker:email
cd ../client && npm run dev
```

---

## Documentation Index

- [INSTALLATION.md](./INSTALLATION.md) — Windows, WAMP/MySQL 8.0, Docker, and local dev setup
- [ENVIRONMENT_SETUP.md](./ENVIRONMENT_SETUP.md) — Complete development and production `.env` variables
- [DATABASE_SETUP.md](./DATABASE_SETUP.md) — Migrations, seeds, backups, and isolated test restore instructions
- [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) — REST endpoints, authentication, CSRF, and RBAC reference
- [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) — Production build, reverse proxy, HTTPS, workers, and monitoring
- [SECURITY_GUIDE.md](./SECURITY_GUIDE.md) — Cryptographic hygiene, upload defense, webhooks, and OWASP controls
