-- ============================================================
-- FrameStudio Phase 7 Migration: Automated Email Infrastructure,
-- Templates, Queue, Delivery Logs & Notification Preferences
-- Additive & idempotent — preserves all Phases 1-6 records
-- ============================================================

SET NAMES utf8mb4;

-- 1. Email Templates (Admin-editable + Seeded Defaults)
CREATE TABLE IF NOT EXISTS email_templates (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  template_key VARCHAR(80) NOT NULL,
  name VARCHAR(140) NOT NULL,
  category ENUM('auth', 'booking', 'payment', 'gallery', 'admin') NOT NULL DEFAULT 'booking',
  subject_template VARCHAR(255) NOT NULL,
  eyebrow VARCHAR(120) NOT NULL DEFAULT 'FrameStudio Atelier',
  heading_template VARCHAR(255) NOT NULL,
  body_html_template TEXT NOT NULL,
  cta_label VARCHAR(100) NULL,
  footer_note VARCHAR(255) NULL,
  variables_json JSON NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_system BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_email_templates_key (template_key),
  INDEX idx_email_templates_cat (category, is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Email Delivery Logs
CREATE TABLE IF NOT EXISTS email_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  idempotency_key VARCHAR(180) NULL,
  template_key VARCHAR(80) NOT NULL,
  user_id BIGINT UNSIGNED NULL,
  recipient_email VARCHAR(191) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  body_html MEDIUMTEXT NOT NULL,
  body_text TEXT NULL,
  category ENUM('essential', 'booking', 'payment', 'gallery', 'marketing', 'promotional', 'admin') NOT NULL DEFAULT 'booking',
  status ENUM('pending', 'sent', 'failed') NOT NULL DEFAULT 'pending',
  provider_message_id VARCHAR(255) NULL,
  error_message TEXT NULL,
  attempts INT UNSIGNED NOT NULL DEFAULT 0,
  max_attempts INT UNSIGNED NOT NULL DEFAULT 3,
  has_attachment BOOLEAN NOT NULL DEFAULT FALSE,
  attachment_filename VARCHAR(180) NULL,
  metadata_json JSON NULL,
  last_attempt_at DATETIME NULL,
  sent_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_email_logs_idempotency (idempotency_key),
  INDEX idx_email_logs_status (status, created_at),
  INDEX idx_email_logs_template (template_key, created_at),
  INDEX idx_email_logs_recipient (recipient_email),
  INDEX idx_email_logs_user (user_id),
  CONSTRAINT fk_email_logs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Persistent Email Delivery Queue (MySQL-backed + BullMQ optional adapter)
CREATE TABLE IF NOT EXISTS email_queue (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email_log_id BIGINT UNSIGNED NOT NULL,
  queue_driver ENUM('database', 'bullmq') NOT NULL DEFAULT 'database',
  status ENUM('queued', 'processing', 'completed', 'failed') NOT NULL DEFAULT 'queued',
  attempts INT UNSIGNED NOT NULL DEFAULT 0,
  max_attempts INT UNSIGNED NOT NULL DEFAULT 3,
  next_run_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  locked_at DATETIME NULL,
  worker_id VARCHAR(100) NULL,
  last_error TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_email_queue_log (email_log_id),
  INDEX idx_email_queue_poll (status, next_run_at),
  CONSTRAINT fk_email_queue_log FOREIGN KEY (email_log_id) REFERENCES email_logs(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Expand notification_preferences with granular Phase 7 marketing/reminder flags
SET @np1 := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'notification_preferences' AND COLUMN_NAME = 'booking_reminders');
SET @snp1 := IF(@np1 = 0, 'ALTER TABLE notification_preferences ADD COLUMN booking_reminders BOOLEAN NOT NULL DEFAULT TRUE AFTER booking_updates', 'SELECT 1');
PREPARE pnp1 FROM @snp1; EXECUTE pnp1; DEALLOCATE PREPARE pnp1;

SET @np2 := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'notification_preferences' AND COLUMN_NAME = 'marketing_emails');
SET @snp2 := IF(@np2 = 0, 'ALTER TABLE notification_preferences ADD COLUMN marketing_emails BOOLEAN NOT NULL DEFAULT TRUE AFTER expiration_reminders', 'SELECT 1');
PREPARE pnp2 FROM @snp2; EXECUTE pnp2; DEALLOCATE PREPARE pnp2;

SET @np3 := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'notification_preferences' AND COLUMN_NAME = 'promotional_offers');
SET @snp3 := IF(@np3 = 0, 'ALTER TABLE notification_preferences ADD COLUMN promotional_offers BOOLEAN NOT NULL DEFAULT TRUE AFTER marketing_emails', 'SELECT 1');
PREPARE pnp3 FROM @snp3; EXECUTE pnp3; DEALLOCATE PREPARE pnp3;

-- 5. Real-time & Email Notification Delivery Logs
CREATE TABLE IF NOT EXISTS notification_delivery_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  notification_id BIGINT UNSIGNED NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  channel ENUM('socket', 'in_app', 'email') NOT NULL DEFAULT 'in_app',
  delivery_status ENUM('delivered', 'queued', 'skipped_preference', 'failed') NOT NULL DEFAULT 'delivered',
  error_message VARCHAR(255) NULL,
  delivered_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_notif_deliv_user (user_id, channel, created_at),
  CONSTRAINT fk_notif_deliv_notif FOREIGN KEY (notification_id) REFERENCES notifications(id) ON DELETE CASCADE,
  CONSTRAINT fk_notif_deliv_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Configurable Admin Notification Recipients Setting
INSERT IGNORE INTO settings (setting_key, setting_group, setting_value, value_type, is_public)
VALUES
  ('admin_notification_recipients', 'notifications', '', 'string', FALSE);

-- 7. Seed Default Responsive FrameStudio Email Templates (only if missing)
INSERT IGNORE INTO email_templates
  (template_key, name, category, subject_template, eyebrow, heading_template, body_html_template, cta_label, footer_note, variables_json, is_active, is_system)
VALUES
  (
    'welcome',
    'Customer Welcome',
    'auth',
    'Welcome to the FrameStudio Client Experience',
    'Welcome · FrameStudio Atelier',
    'Welcome to FrameStudio, {{fullName}}',
    '<p>Your FrameStudio client account is active. You can browse curated photography &amp; cinema packages, reserve dates with real-time studio availability, track invoices, and access private digital galleries.</p>',
    'Explore Packages & Studio',
    'FrameStudio · Cinema & Still Photography Atelier · Colombo 07',
    '["fullName","ctaUrl"]',
    TRUE,
    TRUE
  ),
  (
    'email_verification',
    'Email Address Verification',
    'auth',
    'Verify your FrameStudio email address',
    'Email Verification',
    'Confirm Your Email, {{fullName}}',
    '<p>Please verify your email address within <strong>24 hours</strong> to secure your FrameStudio account and unlock automated booking confirmations and private gallery delivery alerts.</p>',
    'Verify Email Address',
    'If you did not create a FrameStudio account, please disregard this message.',
    '["fullName","ctaUrl"]',
    TRUE,
    TRUE
  ),
  (
    'password_reset',
    'Password Reset Link',
    'auth',
    'Reset your FrameStudio password',
    'Account Security',
    'Reset Your Password',
    '<p>Hello {{fullName}}, we received a request to reset the password for your FrameStudio account. This single-use security link remains valid for <strong>60 minutes</strong>.</p><p>No password or account changes occur unless you open the link below.</p>',
    'Set New Password',
    'If you did not request a password reset, you can safely ignore this email.',
    '["fullName","ctaUrl"]',
    TRUE,
    TRUE
  ),
  (
    'password_reset_confirmed',
    'Password Reset Confirmation',
    'auth',
    'Your FrameStudio password was updated',
    'Security Notice',
    'Password Successfully Changed',
    '<p>Hello {{fullName}}, your FrameStudio account password was updated on {{timestamp}}. All prior active sessions have been signed out for your protection.</p><p>If you did not authorize this update, please contact the studio immediately.</p>',
    'Sign In to Your Account',
    'Security confirmation from FrameStudio · No password details are ever included.',
    '["fullName","timestamp","ctaUrl"]',
    TRUE,
    TRUE
  ),
  (
    'booking_received',
    'Booking Request Received',
    'booking',
    'Booking Request Received · {{orderCode}}',
    'Reservation Desk',
    'We Received Your Booking Request',
    '<p>Dear {{fullName}}, thank you for reserving <strong>{{packageName}}</strong> with FrameStudio. Your order summary is below — complete your deposit checkout to confirm your date on our studio calendar.</p><ul><li><strong>Reference:</strong> {{orderCode}}</li><li><strong>Event Type:</strong> {{eventType}}</li><li><strong>Event Date:</strong> {{eventDate}} at {{eventTime}}</li><li><strong>Venue:</strong> {{eventLocation}}</li><li><strong>Total Contract:</strong> {{totalAmount}}</li></ul>',
    'Complete Deposit Checkout',
    'Reservations hold temporarily while deposit verification is pending.',
    '["fullName","orderCode","packageName","eventType","eventDate","eventTime","eventLocation","totalAmount","ctaUrl"]',
    TRUE,
    TRUE
  ),
  (
    'booking_confirmation',
    'Booking Confirmation',
    'booking',
    'Booking Confirmed · {{orderCode}} ({{eventDate}})',
    'Confirmed Reservation',
    'Your Commission Is Confirmed',
    '<p>Dear {{fullName}}, your reservation <strong>{{orderCode}}</strong> is officially confirmed. Our production desk is coordinating your event coverage.</p><ul><li><strong>Package:</strong> {{packageName}}</li><li><strong>Event Date:</strong> {{eventDate}} at {{eventTime}}</li><li><strong>Location:</strong> {{eventLocation}}</li></ul>',
    'View Booking Dashboard',
    'Need timeline adjustments? Contact our concierge desk anytime.',
    '["fullName","orderCode","packageName","eventDate","eventTime","eventLocation","ctaUrl"]',
    TRUE,
    TRUE
  ),
  (
    'booking_rejection',
    'Booking Declined / Rejected',
    'booking',
    'Update Regarding Booking {{orderCode}}',
    'Reservation Update',
    'Booking {{orderCode}} Could Not Be Fulfilled',
    '<p>Dear {{fullName}}, unfortunately your booking request <strong>{{orderCode}}</strong> for {{eventDate}} could not be confirmed at this time.</p><p><strong>Studio Note:</strong> {{note}}</p>',
    'Contact Studio Desk',
    'Please reach out to explore alternative dates or lead artists.',
    '["fullName","orderCode","eventDate","note","ctaUrl"]',
    TRUE,
    TRUE
  ),
  (
    'photographer_assignment',
    'Photographer Assignment',
    'booking',
    'Artist Assigned · {{orderCode}} ({{photographerName}})',
    'Studio Dispatch',
    '{{headline}}',
    '<p>Hello {{recipientName}}, lead artist <strong>{{photographerName}}</strong> is assigned to commission <strong>{{orderCode}}</strong> ({{packageName}}).</p><ul><li><strong>Event Date:</strong> {{eventDate}} at {{eventTime}}</li><li><strong>Venue:</strong> {{eventLocation}}</li></ul>',
    'Open Studio Portal',
    'FrameStudio Creative Team & Production Dispatch',
    '["recipientName","headline","orderCode","packageName","photographerName","eventDate","eventTime","eventLocation","ctaUrl"]',
    TRUE,
    TRUE
  ),
  (
    'booking_reminder',
    'Upcoming Event Reminder',
    'booking',
    'Upcoming Session Reminder · {{orderCode}} on {{eventDate}}',
    'Production Reminder',
    'Your FrameStudio Session Is Approaching',
    '<p>Dear {{fullName}}, this is a friendly reminder for your upcoming event coverage.</p><ul><li><strong>Order Reference:</strong> {{orderCode}}</li><li><strong>Package:</strong> {{packageName}}</li><li><strong>Date &amp; Time:</strong> {{eventDate}} at {{eventTime}}</li><li><strong>Venue:</strong> {{eventLocation}}</li></ul>',
    'Review Booking Timeline',
    'Our team looks forward to creating timeless imagery with you.',
    '["fullName","orderCode","packageName","eventDate","eventTime","eventLocation","ctaUrl"]',
    TRUE,
    TRUE
  ),
  (
    'booking_reschedule',
    'Booking Schedule Updated',
    'booking',
    'Schedule Updated · {{orderCode}} ({{eventDate}})',
    'Schedule Update',
    'Your Event Schedule Was Updated',
    '<p>Dear {{fullName}}, the studio desk has updated the schedule for booking <strong>{{orderCode}}</strong>.</p><ul><li><strong>Updated Date:</strong> {{eventDate}} at {{eventTime}}</li><li><strong>Updated Venue:</strong> {{eventLocation}}</li><li><strong>Note:</strong> {{note}}</li></ul>',
    'View Updated Itinerary',
    'Contact FrameStudio immediately if any further adjustment is needed.',
    '["fullName","orderCode","eventDate","eventTime","eventLocation","note","ctaUrl"]',
    TRUE,
    TRUE
  ),
  (
    'booking_cancellation',
    'Booking Cancellation Confirmation',
    'booking',
    'Booking Cancelled · {{orderCode}}',
    'Cancellation Confirmed',
    'Booking {{orderCode}} Has Been Cancelled',
    '<p>Dear {{fullName}}, booking <strong>{{orderCode}}</strong> ({{packageName}}, scheduled for {{eventDate}}) has been marked as cancelled.</p><p><strong>Note:</strong> {{note}}</p>',
    'Review Cancellation Policy',
    'Eligible refunds follow our published Cancellation and Refund Policy.',
    '["fullName","orderCode","packageName","eventDate","note","ctaUrl"]',
    TRUE,
    TRUE
  ),
  (
    'payment_confirmation',
    'PayHere Payment Confirmation',
    'payment',
    'Payment Verified & Receipt {{receiptNumber}} · {{orderCode}}',
    'Verified Payment Receipt',
    'Thank You — Payment Confirmed',
    '<p>Dear {{fullName}}, we have verified your PayHere payment for booking <strong>{{orderCode}}</strong>. Your official PDF invoice is attached to this email.</p><ul><li><strong>Receipt Number:</strong> {{receiptNumber}}</li><li><strong>Transaction ID:</strong> {{merchantOrderId}}</li><li><strong>Amount Paid:</strong> {{amountPaid}}</li><li><strong>Remaining Balance:</strong> {{balanceDue}}</li></ul>',
    'Download Invoice & View Booking',
    'Official FrameStudio Financial Receipt · Attached PDF Invoice Included',
    '["fullName","orderCode","receiptNumber","merchantOrderId","amountPaid","balanceDue","ctaUrl"]',
    TRUE,
    TRUE
  ),
  (
    'payment_failed',
    'Payment Failed / Cancelled',
    'payment',
    'Payment Unsuccessful · {{orderCode}}',
    'Payment Alert',
    'We Could Not Complete Your Payment',
    '<p>Dear {{fullName}}, your PayHere transaction (<strong>{{merchantOrderId}}</strong>) for booking <strong>{{orderCode}}</strong> ended with status <strong>{{paymentStatus}}</strong> ({{amount}}).</p><p>No charges were finalized for this attempt. You can retry checkout securely from your client dashboard.</p>',
    'Retry Payment Checkout',
    'If your bank debited funds erroneously, contact our billing team immediately.',
    '["fullName","orderCode","merchantOrderId","paymentStatus","amount","ctaUrl"]',
    TRUE,
    TRUE
  ),
  (
    'payment_pending',
    'Payment Pending Verification',
    'payment',
    'Payment Pending Review · {{orderCode}}',
    'Payment Processing',
    'Your Payment Is Awaiting Gateway Confirmation',
    '<p>Dear {{fullName}}, PayHere notified us that transaction <strong>{{merchantOrderId}}</strong> ({{amount}}) for booking <strong>{{orderCode}}</strong> is currently pending verification. You will receive your receipt as soon as confirmation completes.</p>',
    'Check Payment Status',
    'Never submit duplicate payments while a gateway transfer is pending.',
    '["fullName","orderCode","merchantOrderId","amount","ctaUrl"]',
    TRUE,
    TRUE
  ),
  (
    'balance_reminder',
    'Outstanding Balance Reminder',
    'payment',
    'Remaining Balance Reminder · {{orderCode}}',
    'Billing Reminder',
    'Outstanding Balance for {{orderCode}}',
    '<p>Dear {{fullName}}, your session (<strong>{{packageName}}</strong>) on {{eventDate}} has an outstanding contract balance of <strong>{{balanceDue}}</strong>.</p><p>You may settle this balance conveniently via PayHere checkout before your delivery date.</p>',
    'Settle Balance Online',
    'Invoice reference: {{invoiceNumber}}',
    '["fullName","orderCode","packageName","eventDate","balanceDue","invoiceNumber","ctaUrl"]',
    TRUE,
    TRUE
  ),
  (
    'refund_status',
    'Refund Status Notification',
    'payment',
    'Refund Update ({{status}}) · {{orderCode}}',
    'Billing & Refunds',
    'Refund Request Updated: {{status}}',
    '<p>Dear {{fullName}}, your refund request for booking <strong>{{orderCode}}</strong> (amount: <strong>{{amount}}</strong>) is now marked as <strong>{{status}}</strong>.</p><p><strong>Billing Note:</strong> {{note}}</p>',
    'View Payment Ledger',
    'Card and bank settlement timelines vary between 3–10 business days.',
    '["fullName","orderCode","amount","status","note","ctaUrl"]',
    TRUE,
    TRUE
  ),
  (
    'invoice',
    'Official Studio Invoice',
    'payment',
    'FrameStudio Invoice {{invoiceNumber}} · {{orderCode}}',
    'Official Invoice',
    'Invoice {{invoiceNumber}}',
    '<p>Dear {{fullName}}, please find your official FrameStudio invoice attached as a PDF for booking <strong>{{orderCode}}</strong> ({{packageName}}).</p><ul><li><strong>Contract Total:</strong> {{totalAmount}}</li><li><strong>Paid to Date:</strong> {{amountPaid}}</li><li><strong>Balance Due:</strong> {{balanceDue}}</li></ul>',
    'Open Client Dashboard',
    'Thank you for commissioning FrameStudio Atelier.',
    '["fullName","invoiceNumber","orderCode","packageName","totalAmount","amountPaid","balanceDue","ctaUrl"]',
    TRUE,
    TRUE
  ),
  (
    'gallery_delivery',
    'Private Client Gallery Published',
    'gallery',
    'Your Private Gallery Is Live · {{galleryTitle}}',
    'Private Client Vault',
    'Your Photographs & Films Are Ready',
    '<p>Dear {{fullName}}, we are delighted to deliver your private FrameStudio gallery <strong>{{galleryTitle}}</strong> (Commission {{orderCode}}).</p><p>Browse curated albums, mark print favorites, stream films, and download high-resolution archives directly through your protected client portal.</p>',
    'Open Private Gallery',
    'Gallery expires: {{expiresAt}} · Protected private vault access.',
    '["fullName","galleryTitle","orderCode","expiresAt","ctaUrl"]',
    TRUE,
    TRUE
  ),
  (
    'gallery_media_uploaded',
    'New Media Added to Gallery',
    'gallery',
    'New {{mediaKind}} Added · {{galleryTitle}}',
    'Gallery Update',
    'Fresh Media Delivered to Your Vault',
    '<p>Dear {{fullName}}, {{itemCount}} new {{mediaKind}} item(s) have been uploaded and optimized inside your private gallery <strong>{{galleryTitle}}</strong>.</p>',
    'View Updated Gallery',
    'Open your gallery to inspect new arrivals and mark favorites.',
    '["fullName","galleryTitle","mediaKind","itemCount","ctaUrl"]',
    TRUE,
    TRUE
  ),
  (
    'gallery_expiring',
    'Gallery Expiration Reminder',
    'gallery',
    'Action Required: {{galleryTitle}} Archive Expires Soon',
    'Archive Expiration Alert',
    'Download Your Master Archive Before Expiration',
    '<p>Dear {{fullName}}, your private client gallery <strong>{{galleryTitle}}</strong> is scheduled to expire on <strong>{{expiresAt}}</strong>. Please download your high-resolution master ZIP before online access closes.</p>',
    'Download Gallery Now',
    'Need an archive extension? Contact FrameStudio concierge.',
    '["fullName","galleryTitle","expiresAt","ctaUrl"]',
    TRUE,
    TRUE
  ),
  (
    'gallery_expired',
    'Gallery Expired Notice',
    'gallery',
    'Archive Notice: {{galleryTitle}} Online Access Closed',
    'Archive Notice',
    'Your Private Gallery Has Expired',
    '<p>Dear {{fullName}}, the scheduled online delivery window for <strong>{{galleryTitle}}</strong> expired on {{expiresAt}}. Please contact FrameStudio concierge if you require cold-storage archive restoration.</p>',
    'Contact Studio Support',
    'Cold archive restoration fees may apply depending on retention age.',
    '["fullName","galleryTitle","expiresAt","ctaUrl"]',
    TRUE,
    TRUE
  ),
  (
    'admin_alert',
    'Administrator Operational Alert',
    'admin',
    '[FrameStudio Admin] {{alertTitle}}',
    'Executive Studio Alert',
    '{{alertTitle}}',
    '<p>{{alertBody}}</p><p><strong>Timestamp:</strong> {{timestamp}}</p>',
    'Open Admin Console',
    'Automated operational alert sent to configured FrameStudio administrators.',
    '["alertTitle","alertBody","timestamp","ctaUrl"]',
    TRUE,
    TRUE
  );
