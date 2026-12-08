-- ============================================================
-- FrameStudio Phase 6 Migration: Granular RBAC, Refund Requests,
-- Inquiry Read Tracking & Audit Indexes
-- Additive only — preserves all existing data
-- ============================================================

SET NAMES utf8mb4;

-- 1. Expand users.role ENUM to support 5 granular roles
ALTER TABLE users
  MODIFY COLUMN role ENUM('customer', 'photographer', 'manager', 'admin', 'super_admin')
  NOT NULL DEFAULT 'customer';

-- 2. Refund Requests Table
CREATE TABLE IF NOT EXISTS refund_requests (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  payment_id BIGINT UNSIGNED NOT NULL,
  booking_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  requested_amount DECIMAL(12,2) NOT NULL,
  reason TEXT NOT NULL,
  status ENUM('pending', 'approved', 'processed', 'rejected') NOT NULL DEFAULT 'pending',
  reviewed_by_user_id BIGINT UNSIGNED NULL,
  admin_notes TEXT NULL,
  processed_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_refund_requests_status (status, created_at),
  INDEX idx_refund_requests_booking (booking_id),
  CONSTRAINT fk_refund_payment FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE CASCADE,
  CONSTRAINT fk_refund_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
  CONSTRAINT fk_refund_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_refund_reviewer FOREIGN KEY (reviewed_by_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Contact Messages read/replied tracking columns
SET @cm1 := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'contact_messages' AND COLUMN_NAME = 'is_read');
SET @cms1 := IF(@cm1 = 0, 'ALTER TABLE contact_messages ADD COLUMN is_read BOOLEAN NOT NULL DEFAULT FALSE AFTER status', 'SELECT 1');
PREPARE cp1 FROM @cms1; EXECUTE cp1; DEALLOCATE PREPARE cp1;

SET @cm2 := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'contact_messages' AND COLUMN_NAME = 'replied_at');
SET @cms2 := IF(@cm2 = 0, 'ALTER TABLE contact_messages ADD COLUMN replied_at DATETIME NULL AFTER admin_notes', 'SELECT 1');
PREPARE cp2 FROM @cms2; EXECUTE cp2; DEALLOCATE PREPARE cp2;

-- 4. Index on activity_logs(action, created_at) for fast audit filtering
SET @al_idx := (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'activity_logs' AND INDEX_NAME = 'idx_activity_logs_action');
SET @al_sql := IF(@al_idx = 0, 'ALTER TABLE activity_logs ADD INDEX idx_activity_logs_action (action, created_at)', 'SELECT 1');
PREPARE ap1 FROM @al_sql; EXECUTE ap1; DEALLOCATE PREPARE ap1;

-- 5. Seed default Phase 6 operational settings safely
INSERT INTO settings (setting_key, setting_group, setting_value, value_type, is_public) VALUES
  ('gallery_default_expiry_days', 'gallery', '365', 'number', FALSE),
  ('booking_lead_days', 'commerce', '2', 'number', TRUE),
  ('admin_alerts_email', 'notifications', 'concierge@framestudio.lk', 'string', FALSE)
ON DUPLICATE KEY UPDATE setting_key = VALUES(setting_key);
