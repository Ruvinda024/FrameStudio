# FrameStudio Custom Domain & DNS Configuration Guide

This guide covers configuring a custom production domain (example: `framestudio.lk`, `www.framestudio.lk`, and optional `api.framestudio.lk`) across DNS, CORS, OAuth, and PayHere.

---

## 1. Recommended Topology

- **Unified Reverse Proxy Domain (Recommended):**
  - Serve React SPA (`client/dist`), Express API (`/api/*`), and Socket.IO (`/socket.io/*`) under `https://framestudio.lk`.
  - Eliminates cross-origin cookie friction on iOS Safari / strict privacy browsers because cookies stay first-party (`SameSite=Strict`).
- **Separate API Subdomain Option:**
  - Frontend: `https://framestudio.lk` (`CLIENT_URL=https://framestudio.lk`)
  - Backend: `https://api.framestudio.lk` (`SERVER_URL=https://api.framestudio.lk`, `CLIENT_ORIGINS=https://framestudio.lk,https://www.framestudio.lk`).

---

## 2. DNS Records

Add these records at your DNS provider (Cloudflare, Route53, Namecheap, etc.):

| Type | Name / Host | Value / Target | Notes |
| --- | --- | --- | --- |
| `A` | `@` (`framestudio.lk`) | `<YOUR_SERVER_PUBLIC_IPV4>` | Apex root domain |
| `A` / `CNAME` | `www` | `<YOUR_SERVER_PUBLIC_IPV4>` or `@` | Redirected canonical `www` traffic |
| `A` *(optional)* | `api` | `<YOUR_SERVER_PUBLIC_IPV4>` | If hosting dedicated API subdomain |

*(If fronting with Cloudflare CDN Proxy, set SSL/TLS encryption mode to **Full (Strict)**.)*

---

## 3. Application Configuration Updates

Update `server/.env` and `client/.env` **before rebuilding the client bundle**:

```env
# server/.env
CLIENT_URL=https://framestudio.lk
CLIENT_ORIGINS=https://framestudio.lk,https://www.framestudio.lk
SERVER_URL=https://framestudio.lk
GOOGLE_CALLBACK_URL=https://framestudio.lk/api/auth/google/callback
PAYHERE_NOTIFY_URL=https://framestudio.lk/api/payments/payhere/notify
```

```env
# client/.env
VITE_API_BASE_URL=https://framestudio.lk/api
VITE_SOCKET_URL=https://framestudio.lk
VITE_GOOGLE_CLIENT_ID=<your-client-id>.apps.googleusercontent.com
```

Update external whitelists to match the live domain:
- **Google Cloud Console:** Authorized JavaScript Origins (`https://framestudio.lk`, `https://www.framestudio.lk`) and Redirect URIs.
- **PayHere Merchant Dashboard:** Registered Website Domain / Return / Cancel / IPN Notify URLs.
