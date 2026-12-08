-- ============================================================
-- FrameStudio Phase 4 Migration: Bookings, Events, History & Invoices
-- Additive only — preserves all existing tables and data
-- ============================================================

SET NAMES utf8mb4;

-- 1. Add missing booking fields safely if not present
SET @col_dur := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bookings' AND COLUMN_NAME = 'duration_hours');
SET @sql_dur := IF(@col_dur = 0, 'ALTER TABLE bookings ADD COLUMN duration_hours DECIMAL(4,1) NOT NULL DEFAULT 4.0 AFTER event_end_time', 'SELECT 1');
PREPARE s1 FROM @sql_dur; EXECUTE s1; DEALLOCATE PREPARE s1;

SET @col_cname := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bookings' AND COLUMN_NAME = 'contact_name');
SET @sql_cname := IF(@col_cname = 0, 'ALTER TABLE bookings ADD COLUMN contact_name VARCHAR(150) NULL AFTER guest_count', 'SELECT 1');
PREPARE s2 FROM @sql_cname; EXECUTE s2; DEALLOCATE PREPARE s2;

SET @col_cemail := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bookings' AND COLUMN_NAME = 'contact_email');
SET @sql_cemail := IF(@col_cemail = 0, 'ALTER TABLE bookings ADD COLUMN contact_email VARCHAR(191) NULL AFTER contact_name', 'SELECT 1');
PREPARE s3 FROM @sql_cemail; EXECUTE s3; DEALLOCATE PREPARE s3;

SET @col_cphone := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bookings' AND COLUMN_NAME = 'contact_phone');
SET @sql_cphone := IF(@col_cphone = 0, 'ALTER TABLE bookings ADD COLUMN contact_phone VARCHAR(40) NULL AFTER contact_email', 'SELECT 1');
PREPARE s4 FROM @sql_cphone; EXECUTE s4; DEALLOCATE PREPARE s4;

SET @col_tax := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bookings' AND COLUMN_NAME = 'tax_amount');
SET @sql_tax := IF(@col_tax = 0, 'ALTER TABLE bookings ADD COLUMN tax_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00 AFTER discount_amount', 'SELECT 1');
PREPARE s5 FROM @sql_tax; EXECUTE s5; DEALLOCATE PREPARE s5;

SET @col_terms := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bookings' AND COLUMN_NAME = 'terms_accepted_at');
SET @sql_terms := IF(@col_terms = 0, 'ALTER TABLE bookings ADD COLUMN terms_accepted_at DATETIME NULL AFTER cancellation_reason', 'SELECT 1');
PREPARE s6 FROM @sql_terms; EXECUTE s6; DEALLOCATE PREPARE s6;

SET @col_creq := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bookings' AND COLUMN_NAME = 'cancellation_requested_at');
SET @sql_creq := IF(@col_creq = 0, 'ALTER TABLE bookings ADD COLUMN cancellation_requested_at DATETIME NULL AFTER terms_accepted_at', 'SELECT 1');
PREPARE s7 FROM @sql_creq; EXECUTE s7; DEALLOCATE PREPARE s7;

SET @col_cstat := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bookings' AND COLUMN_NAME = 'cancellation_status');
SET @sql_cstat := IF(@col_cstat = 0, "ALTER TABLE bookings ADD COLUMN cancellation_status ENUM('none', 'requested', 'approved', 'rejected') NOT NULL DEFAULT 'none' AFTER cancellation_requested_at", 'SELECT 1');
PREPARE s8 FROM @sql_cstat; EXECUTE s8; DEALLOCATE PREPARE s8;

-- 2. Booking Add-ons (Normalized add-on selection snapshot per booking)
CREATE TABLE IF NOT EXISTS booking_addons (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id BIGINT UNSIGNED NOT NULL,
  add_on_id BIGINT UNSIGNED NULL,
  addon_name VARCHAR(160) NOT NULL,
  unit_price DECIMAL(12,2) NOT NULL,
  quantity SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  line_total DECIMAL(12,2) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_booking_addons_booking (booking_id),
  CONSTRAINT fk_booking_addons_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
  CONSTRAINT fk_booking_addons_addon FOREIGN KEY (add_on_id) REFERENCES add_ons(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Booking Events (Event schedule & location details per booking)
CREATE TABLE IF NOT EXISTS booking_events (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id BIGINT UNSIGNED NOT NULL,
  event_title VARCHAR(180) NOT NULL,
  event_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NULL,
  venue_name VARCHAR(255) NOT NULL,
  notes TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_booking_events_booking_date (booking_id, event_date),
  CONSTRAINT fk_booking_events_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Booking Status History (Audit trail of progress transitions)
CREATE TABLE IF NOT EXISTS booking_status_history (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id BIGINT UNSIGNED NOT NULL,
  changed_by_user_id BIGINT UNSIGNED NULL,
  from_status VARCHAR(60) NULL,
  to_status VARCHAR(60) NOT NULL,
  note VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_booking_history_booking (booking_id, created_at),
  CONSTRAINT fk_booking_history_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
  CONSTRAINT fk_booking_history_actor FOREIGN KEY (changed_by_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Invoices (Official server-generated billing documents)
CREATE TABLE IF NOT EXISTS invoices (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  invoice_number VARCHAR(40) NOT NULL,
  booking_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  payment_id BIGINT UNSIGNED NULL,
  subtotal DECIMAL(12,2) NOT NULL,
  discount_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  tax_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  total_amount DECIMAL(12,2) NOT NULL,
  amount_paid DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  balance_due DECIMAL(12,2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'LKR',
  payment_status ENUM('unpaid', 'deposit_paid', 'paid', 'refunded', 'partially_refunded') NOT NULL DEFAULT 'unpaid',
  issued_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  snapshot_json JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_invoices_number (invoice_number),
  UNIQUE KEY uq_invoices_booking (booking_id),
  INDEX idx_invoices_user (user_id, issued_at),
  CONSTRAINT fk_invoices_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
  CONSTRAINT fk_invoices_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_invoices_payment FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
