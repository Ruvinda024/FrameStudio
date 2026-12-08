-- ============================================================
-- FrameStudio Phase 3 Migration: Sessions & Auth Audit Fields
-- Additive only — preserves all existing tables and data
-- ============================================================

SET NAMES utf8mb4;

-- Add terms acceptance & verification rate-limit timestamps to users (if not present)
SET @col_terms := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'terms_accepted_at'
);
SET @sql_terms := IF(@col_terms = 0,
  'ALTER TABLE users ADD COLUMN terms_accepted_at DATETIME NULL AFTER status',
  'SELECT 1'
);
PREPARE stmt_terms FROM @sql_terms;
EXECUTE stmt_terms;
DEALLOCATE PREPARE stmt_terms;

SET @col_sent := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'email_verification_sent_at'
);
SET @sql_sent := IF(@col_sent = 0,
  'ALTER TABLE users ADD COLUMN email_verification_sent_at DATETIME NULL AFTER email_verification_expires_at',
  'SELECT 1'
);
PREPARE stmt_sent FROM @sql_sent;
EXECUTE stmt_sent;
DEALLOCATE PREPARE stmt_sent;

-- Persistent Refresh / Remember-Me Sessions Table
CREATE TABLE IF NOT EXISTS user_sessions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,
  remember_me BOOLEAN NOT NULL DEFAULT FALSE,
  user_agent VARCHAR(255) NULL,
  ip_address VARCHAR(64) NULL,
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_sessions_token_hash (token_hash),
  INDEX idx_user_sessions_user_active (user_id, revoked_at, expires_at),
  CONSTRAINT fk_user_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
