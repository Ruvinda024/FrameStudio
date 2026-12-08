# FrameStudio Installation Guide (Windows, WAMP & Local MySQL)

## 1. System Prerequisites

- **Node.js:** `v20.x` or `v22+` (verified on Node `v24.18.0`) with `npm` `10+`
- **MySQL Server:** `MySQL 8.0+` or `8.4+` (WAMP64 `mysql8.4.7`, standalone MySQL Installer, or Docker Desktop)
- **Git / PowerShell / Terminal**

---

## 2. Option A: Windows with WAMP64 MySQL Setup

1. Launch **WAMP Server** and confirm the tray icon is **Green** (`MySQL` running on `127.0.0.1:3306`).
2. Open **MySQL Console** (or phpMyAdmin) as `root` and create the dedicated least-privilege studio database & user:

```sql
CREATE DATABASE IF NOT EXISTS framestudio_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'framestudio_user'@'localhost' IDENTIFIED BY 'replace_with_strong_db_password';
CREATE USER IF NOT EXISTS 'framestudio_user'@'127.0.0.1' IDENTIFIED BY 'replace_with_strong_db_password';

GRANT ALL PRIVILEGES ON framestudio_db.* TO 'framestudio_user'@'localhost';
GRANT ALL PRIVILEGES ON framestudio_db.* TO 'framestudio_user'@'127.0.0.1';
FLUSH PRIVILEGES;
```

3. *(Optional)* To test `mysqldump` or `mysql` CLI directly in PowerShell without passing full path:
   Add `C:\wamp64\bin\mysql\mysql8.4.7\bin` (or your installed WAMP MySQL version folder) to your Windows User `PATH` or rely on `server/src/db/backupRestore.js`, which auto-discovers WAMP MySQL binaries.

---

## 3. Option B: Docker Desktop MySQL Setup

From `d:\Projects\framestudio`:

```powershell
docker compose up -d
```

Wait ~10 seconds until `mysql` passes its health check cleanly.

---

## 4. Install Dependencies & Configure Environment

1. Create server environment file:
   ```powershell
   Copy-Item .env.example server\.env
   Copy-Item client\.env.example client\.env
   ```
2. Edit `server\.env`:
   - Set `DB_HOST=127.0.0.1`, `DB_PORT=3306`, `DB_USER=framestudio_user`, `DB_PASSWORD`, `DB_NAME=framestudio_db`.
   - Generate 4 unique high-entropy secrets (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SECRET`, `CSRF_SECRET`):
     ```powershell
     node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
     ```
3. Install npm packages:
   ```powershell
   npm --prefix server install
   npm --prefix client install
   ```

---

## 5. Run Database Migrations & Seeds

```powershell
npm --prefix server run db:setup
```

This runs all ordered SQL migrations (`database/migrations/001_*.sql` .. `007_*.sql`) and sample studio seeds (`database/seeds/001_*.sql` .. `003_*.sql`).

---

## 6. Start Local Development Servers

Run in separate terminals:

```powershell
# Terminal 1: Backend API + Socket.IO (http://localhost:5000)
npm --prefix server run dev

# Terminal 2: Standalone Email Queue & Reminder Worker (optional; server also polls in dev/prod)
npm --prefix server run worker:email

# Terminal 3: React + Vite Frontend (http://localhost:5173)
npm --prefix client run dev
```

Verify API & database health in your browser or curl:
- `http://localhost:5000/api/health`
- `http://localhost:5000/api/health/readiness`
- `http://localhost:5173`

---

## 7. Creating an Initial Super Admin Account (Local Setup)

Register a normal account via `http://localhost:5173/register` first, then promote it safely in MySQL Console:

```sql
UPDATE users
SET role = 'super_admin', is_email_verified = 1
WHERE email = 'your-admin-email@example.com';
```

Sign out and sign back in to access `/admin`.
