# FrameStudio Production Database Guide (MySQL 8.0+)

All schema definitions, constraints, indexes, and backup/recovery tooling for production operation are documented here.

---

## 1. Production Database & Least-Privilege Provisioning

Never connect the running Node.js API server as MySQL `root`. Provision a dedicated application user scoped exclusively to the studio schema:

```sql
CREATE DATABASE framestudio_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER 'framestudio_prod'@'127.0.0.1'
  IDENTIFIED BY '<STRONG_UNIQUE_PASSWORD>';

GRANT SELECT, INSERT, UPDATE, DELETE, EXECUTE
  ON framestudio_db.* TO 'framestudio_prod'@'127.0.0.1';

-- Note: Run schema migrations cleanly with a migration/DBA user (ALTER/CREATE/INDEX rights),
-- not the runtime app account once deployed.
FLUSH PRIVILEGES;
```

---

## 2. Verified Migration Sequence

Execute migrations in deterministic order without overwriting existing tables:

```bash
npm --prefix server run db:migrate
```

Migrations validated cleanly across MySQL `8.4.7`:
1. `001_initial_schema.sql` — 24 core tables + foreign keys + indexes
2. `002_phase2_content.sql` — Public editorial & showcase extensions
3. `003_phase3_auth.sql` — Persistent `user_sessions` & verification audit timestamps
4. `004_phase4_bookings_payments.sql` — Availability locks, quote snapshots, PayHere idempotency keys
5. `005_phase5_galleries_notifications_analytics.sql` — Albums, favorites, downloads, gallery ACLs & notification prefs
6. `006_phase6_admin_rbac.sql` — 5-role ENUM expansion, `refund_requests`, inquiry inbox fields
7. `007_phase7_email_notifications.sql` — `email_templates`, `email_logs`, `email_queue`, `notification_delivery_logs`, expanded preferences

Current schema integrity verified: **38 tables** and **56 foreign key constraints**.

---

## 3. Production Backup Strategy

Run daily transactional snapshots via cron or Windows Task Scheduler (zero table locking on InnoDB):

```bash
npm --prefix server run db:backup
```
Output writes to `database/backups/framestudio_<db>_<timestamp>.sql`. Move completed backups offsite (encrypted S3 / object storage) and prune local archives older than retention window.

---

## 4. Isolated Backup Verification & Recovery

Before trusting any backup archive, validate restoration into an **isolated temporary schema** using DBA credentials (so the primary database is never touched):

```bash
node server/src/db/backupRestore.js verify-isolated --db-user=root --db-password=<DBA_PASS>
```

To restore an explicit backup into a clean staging/recovery database manually:

```bash
node server/src/db/backupRestore.js restore database/backups/your_backup.sql framestudio_recovery_db --db-user=root --db-password=<DBA_PASS>
```
*(Safety lock: `backupRestore.js` refuses to overwrite `env.db.database` unless `--force-overwrite-primary` is explicitly passed.)*
