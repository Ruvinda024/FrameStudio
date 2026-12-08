# FrameStudio — Implementation Plan & System Architecture

## 1. Vision & Product Overview
**FrameStudio** is a luxury commercial photography and cinematography studio platform featuring an editorial public showcase, real-time availability checking, multi-step e-commerce package booking, PayHere online payments (deposit & balance support), private client media vaults, real-time Socket.IO notifications, and a comprehensive studio operations admin suite.

---

## 2. Production Folder Structure

```text
framestudio/
├── .env.example                    # Root environment variable template
├── .gitignore                      # Git ignore rules (node_modules, .env, uploads, dist)
├── docker-compose.yml              # Local MySQL 8.0 + phpMyAdmin (optional dev convenience)
├── README.md                       # Setup, credentials, architecture, and run guide
├── docs/
│   ├── IMPLEMENTATION_PLAN.md      # Phased architecture & technical specification
│   ├── API_DOCUMENTATION.md        # REST & Socket.IO endpoint specifications (expanded per phase)
│   ├── GOOGLE_OAUTH_SETUP.md       # Google Cloud Console OAuth 2.0 setup guide
│   ├── PAYHERE_SANDBOX_GUIDE.md    # PayHere merchant sandbox & IPN checksum guide
│   └── TESTING_CHECKLIST.md        # Functional, responsive, and security test matrix
├── database/
│   ├── migrations/
│   │   └── 001_initial_schema.sql  # Normalized MySQL 8.0 schema (21 tables)
│   └── seeds/
│       └── 001_sample_data.sql     # Curated realistic studio packages, artists, portfolio & reviews
├── server/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── app.js                  # Express app, Helmet, CORS, rate-limiting, routes, error handler
│       ├── server.js               # HTTP + Socket.IO server entrypoint
│       ├── config/
│       │   ├── env.js              # Validated environment configuration
│       │   └── db.js               # MySQL2/promise connection pool & query helpers
│       ├── db/
│       │   └── migrate.js          # Idempotent SQL migration & seed CLI runner
│       ├── middleware/
│       │   ├── errorHandler.js     # Centralized operational & validation error formatter
│       │   ├── rateLimiter.js      # Endpoint-specific rate limiters
│       │   ├── validate.js         # Request validation middleware
│       │   ├── auth.js             # (Phase 3) JWT/cookie session & RBAC guards
│       │   └── csrf.js             # (Phase 3) CSRF token verification for state-changing requests
│       ├── routes/
│       │   ├── health.routes.js    # /api/health & DB connectivity check
│       │   └── public.routes.js    # /api/public/* (home data, packages, portfolio, availability, contact)
│       ├── controllers/
│       │   └── public.controller.js
│       ├── services/
│       │   ├── public.service.js   # Parameterized SQL queries for public storefront
│       │   ├── mail.service.js     # (Phase 3) Nodemailer transactional emails
│       │   ├── media.service.js    # (Phase 3) Cloudinary signed upload & private delivery URLs
│       │   └── payhere.service.js  # (Phase 4) Server-side pricing, hash generation & IPN verification
│       └── utils/
│           └── ApiError.js         # Typed HTTP error class
└── client/
    ├── .env.example
    ├── index.html                  # Google Fonts (Playfair Display + Inter) & SEO metadata
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── main.jsx
        ├── App.jsx                 # React Router + MotionConfig + Layout wrapper
        ├── styles/
        │   ├── tokens.css          # Black, Ivory, Champagne Gold & Warm Neutral CSS variables
        │   ├── global.css          # Editorial typography, Bootstrap 5.3 overrides, grain & utilities
        │   └── components.css      # Navbar, Hero, Masonry, Pricing Cards, Modals & Responsive rules
        ├── services/
        │   └── api.js              # Fetch client with structured error handling & base URL config
        ├── hooks/
        │   └── useFetch.js         # Reusable async data hook
        ├── components/
        │   ├── common/
        │   │   ├── GoldButton.jsx
        │   │   ├── SectionHeader.jsx
        │   │   ├── BrandMark.jsx
        │   │   └── ScrollToTop.jsx
        │   ├── layout/
        │   │   ├── Navbar.jsx      # Sticky editorial navbar + mobile offcanvas drawer
        │   │   └── Footer.jsx      # Multi-column luxury footer + direct studio contact links
        │   └── home/
        │       ├── HeroSection.jsx
        │       ├── ServicesShowcase.jsx
        │       ├── PortfolioMasonry.jsx
        │       ├── PackagePreviewModal.jsx
        │       ├── PackagesSection.jsx
        │       ├── AvailabilityWidget.jsx
        │       ├── PhotographersCarousel.jsx
        │       ├── TestimonialsCarousel.jsx
        │       ├── ProcessTimeline.jsx
        │       └── InquirySection.jsx
        └── pages/
            └── HomePage.jsx
```

---

## 3. Phased Delivery Roadmap

### Phase 1: Architecture, Design System, Core Components & Public Homepage (Current)
- Full normalized MySQL schema (`001_initial_schema.sql`) and seed dataset (`001_sample_data.sql`)
- Migration/seed script (`server/src/db/migrate.js`)
- Express API server with Helmet, CORS, rate limiting, and parameterized MySQL queries for:
  - `GET /api/health`
  - `GET /api/public/home`
  - `GET /api/public/packages` & `GET /api/public/packages/:slug`
  - `GET /api/public/portfolio`
  - `GET /api/public/photographers`
  - `GET /api/public/reviews`
  - `GET /api/public/availability/check`
  - `POST /api/public/contact`
- Custom CSS design system over Bootstrap 5.3 (`tokens.css`, `global.css`, `components.css`)
- Reusable UI components (`Navbar`, `Footer`, `SectionHeader`, `GoldButton`, `BrandMark`)
- Complete, responsive Public Homepage with working portfolio category filters, package detail modal, portfolio lightbox, live date availability check, Swiper carousels, Framer Motion choreography, and DB-persisted contact/consultation inquiry form.

### Phase 2: Full Public Multi-Page Website & Content APIs
- Dedicated React Router pages & API endpoints for:
  - About (`/about`)
  - Photography Services (`/services/photography`) & Videography Services (`/services/videography`)
  - Portfolio & Portfolio Categories (`/portfolio`, `/portfolio/:category`)
  - Package Pricing & Package Details (`/packages`, `/packages/:slug`)
  - Photographers (`/photographers`) & Testimonials (`/testimonials`)
  - Contact (`/contact`), FAQ (`/faq`), Privacy Policy (`/privacy`), Terms (`/terms`), Cancellation & Refund Policy (`/refund-policy`)
- Full database-driven `settings` & CMS content integration.

### Phase 3: Authentication, Security & Customer Portal
- Email/password registration with bcrypt (`cost=12`), email verification tokens via Nodemailer, and password reset flow
- Google OAuth 2.0 sign-in / sign-up (`google-auth-library` / Passport)
- HTTP-only secure JWT cookies + refresh rotation + CSRF protection + RBAC (`customer`, `photographer`, `admin`)
- Customer Dashboard: profile management, reference image uploads to Cloudinary/signed storage, booking history & progress tracking, private delivered galleries with time-limited signed photo/video downloads, review submission, and live Socket.IO notifications.

### Phase 4: E-Commerce Booking Engine & PayHere Sandbox
- Full booking flow: Package -> Add-ons -> Event Details -> Availability Validation -> Coupon Code -> Server-Side Order Creation
- Strict server-side price, deposit, and remaining balance calculation (frontend totals are display-only)
- PayHere Sandbox integration: MD5 checkout hash generation, server-side `notify_url` IPN checksum verification, idempotent `payment_events` logging, handling `2` (success), `0` (pending), `-1` (cancelled), `-2` (failed), `-3` (chargedback), and receipt generation.

### Phase 5: Admin Operations Suite, Reports & Production Readiness
- Admin analytics dashboard, Customer & Photographer management, Package/Feature/Add-on CRUD, Booking & Availability calendar management, Refund request handling, Private Gallery media delivery, Coupons, Contact messages, Settings, Activity Logs, CSV/PDF exports, and comprehensive automated & manual test verification.

---

## 4. External Credentials & Account Approvals Required for Production
1. **MySQL 8.0+ Database**: Managed MySQL host (e.g., AWS RDS, PlanetScale/MySQL, DigitalOcean Managed MySQL) or local MySQL server.
2. **Google Cloud Console (OAuth 2.0)**: OAuth consent screen verification (External production app) + Client ID & Client Secret + authorized redirect URIs.
3. **PayHere Merchant Account**:
   - Sandbox account for testing (`PAYHERE_MERCHANT_ID`, `PAYHERE_MERCHANT_SECRET`, `PAYHERE_SANDBOX=true`).
   - Production requires PayHere business verification & domain approval before switching `PAYHERE_SANDBOX=false`.
4. **Cloudinary (or S3-Compatible Private Storage)**: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` with authenticated/signed delivery enabled for private client galleries.
5. **SMTP / Transactional Email Provider**: Gmail App Password / SendGrid / Postmark / AWS SES credentials (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`) with SPF/DKIM domain verification for production deliverability.
