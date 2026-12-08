# FrameStudio HTTPS & SSL/TLS Hardening Guide

FrameStudio requires **HTTPS in production** so `httpOnly`, `SameSite`, and `Secure` authentication cookies, Google OAuth credentials, PayHere callbacks, and private gallery downloads stay encrypted end-to-end.

---

## 1. TLS Termination via Nginx & Certbot (Let's Encrypt)

1. Install Certbot & Nginx plugin on Ubuntu/Debian:
   ```bash
   sudo apt update
   sudo apt install -y nginx certbot python3-certbot-nginx
   ```
2. Copy the provided Nginx configuration:
   ```bash
   sudo cp deploy/nginx.framestudio.conf /etc/nginx/sites-available/framestudio.conf
   sudo ln -s /etc/nginx/sites-available/framestudio.conf /etc/nginx/sites-enabled/
   sudo nginx -t
   ```
3. Obtain TLS certificate and enable auto-renewal:
   ```bash
   sudo certbot --nginx -d framestudio.lk -d www.framestudio.lk
   sudo certbot renew --dry-run
   ```
4. Reload Nginx cleanly:
   ```bash
   sudo systemctl reload nginx
   ```

---

## 2. Backend Reverse Proxy & HTTPS Enforcement

In `server/.env`:
```env
NODE_ENV=production
TRUST_PROXY=1
ENFORCE_HTTPS=true
```

How backend enforcement operates ([app.js](./server/src/app.js)):
- Trusts the `X-Forwarded-Proto` header from Nginx (`app.set('trust proxy', env.trustProxy)`).
- Issues HTTP `301` redirect to `https://` whenever `NODE_ENV=production`, `ENFORCE_HTTPS=true`, and an unencrypted request arrives.
- Enables Helmet `Strict-Transport-Security` (`HSTS` 1 year + subdomains).
- Sets `Secure` + `SameSite=Strict` flags automatically on session JWT and CSRF cookies ([tokens.js](./server/src/utils/tokens.js)).

---

## 3. Verifying HTTPS Readiness

```bash
curl -I https://framestudio.lk/api/health
```
Confirm:
- Status `200 OK`
- `strict-transport-security` header present
- `x-content-type-options: nosniff` present
- Unencrypted `http://` requests receive `301 Moved Permanently` to `https://`
