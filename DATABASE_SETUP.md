# FrameStudio Database Setup, Backup & Recovery Guide

## 1. Schema & Migrations Overview

Migrations are stored in `database/migrations/` and executed sequentially by `server/src/db/migrate.js`:

| Migration File | Purpose |
| --- | --- |
| `001_initial_schema.sql` | Core tables: `users`, `profiles`, `photographers`, `packages`, `package_features`, `add_ons`, `coupons`, `bookings`, `booking_items`, `booking_addons`, `booking_events`, `booking_status_history`, `payments`, `payment_events`, `invoices`, `galleries`, `gallery_media`, `reviews`, `notifications`, `contact_messages`, `settings`, `activity_logs`, `portfolio_categories`, `portfolio_items` |
| `002_phase2_content.sql` | Editorial content expansions, FAQs, portfolio taxonomy |
| `003_phase3_auth.sql` | `user_sessions` (remember-me & revocation), verification/terms timestamps |
| `004_phase4_bookings_payments.sql` | Availability blocks, booking snapshots, PayHere idempotent ledger fields |
| `005_phase5_galleries_notifications_analytics.sql` | `gallery_albums`, `media_favorites`, `gallery_downloads`, `gallery_access`, `gallery_activity`, `notification_preferences` |
| `006_phase6_admin_rbac.sql` | Expanded 5-role `users.role` ENUM (`customer`, `photographer`, `manager`, `admin`, `super_admin`), `refund_requests`, inquiry tracking, settings seeds |
| `007_phase7_email_notifications.sql` | `email_templates`, `email_logs`, `email_queue`, expanded `notification_preferences`, `notification_delivery_logs` |

Run migrations + idempotent sample seeds:
```powershell
npm --prefix server run db:migrate
npm --prefix server run db:seed
# Or both:
npm --prefix server run db:setup
```

---

## 2. Database Backup Procedures

### Using FrameStudio Node CLI (Auto-discovers WAMP/MySQL `mysqldump`)
```powershell
npm --prefix server run db:backup
```
Creates a transactional snapshot inside `database/backups/framestudio_<db>_<timestamp>.sql` using `--single-transaction --routines --triggers`.

### Using Windows / WAMP `mysqldump.exe` Directly
```powershell
C:\wamp64\bin\mysql\mysql8.4.7\bin\mysqldump.exe `
  --host=127.0.0.1 --port=3306 --user=framestudio_user -p `
  --single-transaction --routines --triggers framestudio_db > backup.sql
```

---

## 3. Isolated Backup Restoration Testing

> **CRITICAL:** Never restore directly over your active production database while verifying a backup. Always test into an isolated temporary schema first.

Using FrameStudio's isolated verifier (requires DBA account flags `--db-user` / `--db-password` since `framestudio_user` is scoped strictly to `framestudio_db`):
```powershell
node server/src/db/backupRestore.js verify-isolated --db-user=root --db-password=
```

What this performs safely:
1. Creates a fresh transactional dump via `mysqldump`.
2. Creates a temporary isolated database (`framestudio_db_restore_qa_<timestamp>`).
3. Restores the dump into that isolated database via `mysql`.
4. Compares table counts, foreign key constraint counts, and row counts against the primary database.
5. Drops the temporary database cleanly and deletes the temporary QA dump file.

---

## 4. Production Disaster Restore Runbook

To restore into a clean target schema manually:
```powershell
C:\wamp64\bin\mysql\mysql8.4.7\bin\mysql.exe -h 127.0.0.1 -P 3306 -u root -p -e "CREATE DATABASE IF NOT EXISTS framestudio_restore CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
C:\wamp64\bin\mysql\mysql8.4.7\bin\mysql.exe -h 127.0.0.1 -P 3306 -u root -p framestudio_restore < database\backups\your_backup.sql
```
Only swap `DB_NAME` (or rename schemas during maintenance mode) after verifying application `/api/health/readiness` and admin data integrity against the restored database.
