-- ============================================================
-- FrameStudio Phase 5 Migration: Private Galleries, Media,
-- Favorites, Downloads, Access, Notification Prefs
-- Additive only — preserves all existing data
-- ============================================================

SET NAMES utf8mb4;

-- 1. Expand galleries table safely
SET @c1 := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'galleries' AND COLUMN_NAME = 'photographer_id');
SET @s1 := IF(@c1 = 0, 'ALTER TABLE galleries ADD COLUMN photographer_id BIGINT UNSIGNED NULL AFTER user_id', 'SELECT 1');
PREPARE p1 FROM @s1; EXECUTE p1; DEALLOCATE PREPARE p1;

SET @c2 := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'galleries' AND COLUMN_NAME = 'event_date');
SET @s2 := IF(@c2 = 0, 'ALTER TABLE galleries ADD COLUMN event_date DATE NULL AFTER title', 'SELECT 1');
PREPARE p2 FROM @s2; EXECUTE p2; DEALLOCATE PREPARE p2;

SET @c3 := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'galleries' AND COLUMN_NAME = 'delivery_date');
SET @s3 := IF(@c3 = 0, 'ALTER TABLE galleries ADD COLUMN delivery_date DATE NULL AFTER event_date', 'SELECT 1');
PREPARE p3 FROM @s3; EXECUTE p3; DEALLOCATE PREPARE p3;

SET @c4 := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'galleries' AND COLUMN_NAME = 'description');
SET @s4 := IF(@c4 = 0, 'ALTER TABLE galleries ADD COLUMN description TEXT NULL AFTER delivery_date', 'SELECT 1');
PREPARE p4 FROM @s4; EXECUTE p4; DEALLOCATE PREPARE p4;

SET @c5 := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'galleries' AND COLUMN_NAME = 'review_status');
SET @s5 := IF(@c5 = 0, "ALTER TABLE galleries ADD COLUMN review_status ENUM('draft','submitted_for_review','approved','changes_requested','published','archived') NOT NULL DEFAULT 'draft' AFTER status", 'SELECT 1');
PREPARE p5 FROM @s5; EXECUTE p5; DEALLOCATE PREPARE p5;

SET @c6 := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'galleries' AND COLUMN_NAME = 'favorites_submitted_at');
SET @s6 := IF(@c6 = 0, 'ALTER TABLE galleries ADD COLUMN favorites_submitted_at DATETIME NULL AFTER published_at', 'SELECT 1');
PREPARE p6 FROM @s6; EXECUTE p6; DEALLOCATE PREPARE p6;

SET @c7 := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'galleries' AND COLUMN_NAME = 'favorites_note');
SET @s7 := IF(@c7 = 0, 'ALTER TABLE galleries ADD COLUMN favorites_note TEXT NULL AFTER favorites_submitted_at', 'SELECT 1');
PREPARE p7 FROM @s7; EXECUTE p7; DEALLOCATE PREPARE p7;

-- Foreign key on galleries.photographer_id if missing
SET @fk_g_ph := (
  SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'galleries' AND CONSTRAINT_NAME = 'fk_galleries_photographer'
);
SET @sql_fk_g_ph := IF(@fk_g_ph = 0,
  'ALTER TABLE galleries ADD CONSTRAINT fk_galleries_photographer FOREIGN KEY (photographer_id) REFERENCES photographers(id) ON DELETE SET NULL',
  'SELECT 1'
);
PREPARE pfk1 FROM @sql_fk_g_ph; EXECUTE pfk1; DEALLOCATE PREPARE pfk1;

-- 2. Gallery Albums
CREATE TABLE IF NOT EXISTS gallery_albums (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  gallery_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(140) NOT NULL,
  description VARCHAR(255) NULL,
  display_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_gallery_albums_gallery (gallery_id, display_order),
  CONSTRAINT fk_gallery_albums_gallery FOREIGN KEY (gallery_id) REFERENCES galleries(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Expand gallery_media table safely
SET @m1 := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'gallery_media' AND COLUMN_NAME = 'album_id');
SET @ms1 := IF(@m1 = 0, 'ALTER TABLE gallery_media ADD COLUMN album_id BIGINT UNSIGNED NULL AFTER gallery_id', 'SELECT 1');
PREPARE mp1 FROM @ms1; EXECUTE mp1; DEALLOCATE PREPARE mp1;

SET @m2 := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'gallery_media' AND COLUMN_NAME = 'caption');
SET @ms2 := IF(@m2 = 0, 'ALTER TABLE gallery_media ADD COLUMN caption TEXT NULL AFTER title', 'SELECT 1');
PREPARE mp2 FROM @ms2; EXECUTE mp2; DEALLOCATE PREPARE mp2;

SET @m3 := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'gallery_media' AND COLUMN_NAME = 'category_label');
SET @ms3 := IF(@m3 = 0, 'ALTER TABLE gallery_media ADD COLUMN category_label VARCHAR(80) NULL AFTER caption', 'SELECT 1');
PREPARE mp3 FROM @ms3; EXECUTE mp3; DEALLOCATE PREPARE mp3;

SET @m4 := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'gallery_media' AND COLUMN_NAME = 'file_hash_sha256');
SET @ms4 := IF(@m4 = 0, 'ALTER TABLE gallery_media ADD COLUMN file_hash_sha256 CHAR(64) NULL AFTER file_size_bytes', 'SELECT 1');
PREPARE mp4 FROM @ms4; EXECUTE mp4; DEALLOCATE PREPARE mp4;

SET @m5 := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'gallery_media' AND COLUMN_NAME = 'storage_provider');
SET @ms5 := IF(@m5 = 0, "ALTER TABLE gallery_media ADD COLUMN storage_provider ENUM('cloudinary','local_private') NOT NULL DEFAULT 'local_private' AFTER storage_public_id", 'SELECT 1');
PREPARE mp5 FROM @ms5; EXECUTE mp5; DEALLOCATE PREPARE mp5;

SET @m6 := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'gallery_media' AND COLUMN_NAME = 'mime_type');
SET @ms6 := IF(@m6 = 0, 'ALTER TABLE gallery_media ADD COLUMN mime_type VARCHAR(80) NULL AFTER file_hash_sha256', 'SELECT 1');
PREPARE mp6 FROM @ms6; EXECUTE mp6; DEALLOCATE PREPARE mp6;

SET @fk_gm_alb := (
  SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'gallery_media' AND CONSTRAINT_NAME = 'fk_gallery_media_album'
);
SET @sql_fk_gm_alb := IF(@fk_gm_alb = 0,
  'ALTER TABLE gallery_media ADD CONSTRAINT fk_gallery_media_album FOREIGN KEY (album_id) REFERENCES gallery_albums(id) ON DELETE SET NULL',
  'SELECT 1'
);
PREPARE pfk2 FROM @sql_fk_gm_alb; EXECUTE pfk2; DEALLOCATE PREPARE pfk2;

SET @idx_gm_hash := (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'gallery_media' AND INDEX_NAME = 'uq_gallery_media_hash'
);
SET @sql_idx_hash := IF(@idx_gm_hash = 0,
  'ALTER TABLE gallery_media ADD UNIQUE KEY uq_gallery_media_hash (gallery_id, file_hash_sha256)',
  'SELECT 1'
);
PREPARE pidx1 FROM @sql_idx_hash; EXECUTE pidx1; DEALLOCATE PREPARE pidx1;

-- 4. Customer Media Favorites
CREATE TABLE IF NOT EXISTS media_favorites (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  gallery_id BIGINT UNSIGNED NOT NULL,
  media_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  note VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_media_favorites_user (media_id, user_id),
  INDEX idx_media_favorites_gallery (gallery_id, user_id),
  CONSTRAINT fk_media_fav_gallery FOREIGN KEY (gallery_id) REFERENCES galleries(id) ON DELETE CASCADE,
  CONSTRAINT fk_media_fav_media FOREIGN KEY (media_id) REFERENCES gallery_media(id) ON DELETE CASCADE,
  CONSTRAINT fk_media_fav_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Gallery Download History
CREATE TABLE IF NOT EXISTS gallery_downloads (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  gallery_id BIGINT UNSIGNED NOT NULL,
  media_id BIGINT UNSIGNED NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  download_type ENUM('single', 'bulk_zip', 'favorites_zip') NOT NULL DEFAULT 'single',
  item_count INT UNSIGNED NOT NULL DEFAULT 1,
  ip_address VARCHAR(64) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_gallery_downloads_gallery (gallery_id, created_at),
  INDEX idx_gallery_downloads_user (user_id, created_at),
  CONSTRAINT fk_gallery_dl_gallery FOREIGN KEY (gallery_id) REFERENCES galleries(id) ON DELETE CASCADE,
  CONSTRAINT fk_gallery_dl_media FOREIGN KEY (media_id) REFERENCES gallery_media(id) ON DELETE SET NULL,
  CONSTRAINT fk_gallery_dl_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Gallery Explicit Access Control
CREATE TABLE IF NOT EXISTS gallery_access (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  gallery_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  access_role ENUM('owner', 'photographer', 'admin') NOT NULL DEFAULT 'owner',
  can_download BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_gallery_access_user (gallery_id, user_id),
  CONSTRAINT fk_gallery_acc_gallery FOREIGN KEY (gallery_id) REFERENCES galleries(id) ON DELETE CASCADE,
  CONSTRAINT fk_gallery_acc_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Gallery Activity Log
CREATE TABLE IF NOT EXISTS gallery_activity (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  gallery_id BIGINT UNSIGNED NOT NULL,
  actor_user_id BIGINT UNSIGNED NULL,
  action VARCHAR(100) NOT NULL,
  details_json JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_gallery_activity_gallery (gallery_id, created_at),
  CONSTRAINT fk_gallery_act_gallery FOREIGN KEY (gallery_id) REFERENCES galleries(id) ON DELETE CASCADE,
  CONSTRAINT fk_gallery_act_actor FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Notification Preferences
CREATE TABLE IF NOT EXISTS notification_preferences (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  email_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  realtime_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  booking_updates BOOLEAN NOT NULL DEFAULT TRUE,
  gallery_updates BOOLEAN NOT NULL DEFAULT TRUE,
  expiration_reminders BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_notif_pref_user (user_id),
  CONSTRAINT fk_notif_pref_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
