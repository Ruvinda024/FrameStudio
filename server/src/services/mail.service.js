import nodemailer from 'nodemailer';
import { query } from '../config/db.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { renderTemplateByKey } from './emailTemplate.service.js';
import { generateInvoicePdfBuffer } from './invoice.service.js';
import { getNotificationPreferences } from './notification.service.js';
import { logActivity } from './auth.service.js';

let cachedTransporter = null;

function createTransporterFromEnv() {
  if (!env.smtp.isConfigured) return null;
  const transportOpts = env.smtp.service
    ? {
        service: env.smtp.service,
        auth: { user: env.smtp.user, pass: env.smtp.pass },
      }
    : {
        host: env.smtp.host,
        port: env.smtp.port,
        secure: env.smtp.secure,
        tls: { rejectUnauthorized: env.smtp.host !== '127.0.0.1' && env.smtp.host !== 'localhost' },
        auth: { user: env.smtp.user, pass: env.smtp.pass },
      };
  return nodemailer.createTransport(transportOpts);
}

export function getTransporter() {
  if (!env.smtp.isConfigured) return null;
  if (!cachedTransporter) {
    cachedTransporter = createTransporterFromEnv();
  }
  return cachedTransporter;
}

export function resetMailTransporter() {
  cachedTransporter = null;
}

export function getQueueDriverName() {
  return env.redis.isConfigured ? 'bullmq_redis' : 'database_worker';
}

export async function verifySmtpConnection() {
  const transporter = getTransporter();
  const baseInfo = {
    configured: env.smtp.isConfigured,
    host: env.smtp.service ? `service:${env.smtp.service}` : env.smtp.host || 'not_set',
    port: env.smtp.port,
    secure: env.smtp.secure,
    from: env.smtp.from,
    queueDriver: getQueueDriverName(),
  };

  if (!transporter) {
    return {
      ...baseInfo,
      connected: false,
      message: 'SMTP credentials are not configured in server/.env.',
    };
  }

  try {
    await transporter.verify();
    return {
      ...baseInfo,
      connected: true,
      message: 'SMTP handshake verified cleanly.',
    };
  } catch (err) {
    return {
      ...baseInfo,
      connected: false,
      message: err.message || 'SMTP connection verification failed.',
    };
  }
}

function isPreferenceAllowed(prefs, category) {
  if (category === 'essential' || category === 'admin') return true;
  if (!prefs.emailEnabled) return false;
  if (category === 'booking') return Boolean(prefs.bookingUpdates);
  if (category === 'gallery') return Boolean(prefs.galleryUpdates);
  if (category === 'marketing') return Boolean(prefs.marketingEmails);
  if (category === 'promotional') return Boolean(prefs.promotionalOffers);
  return true;
}

async function resolveAttachments(metadata = {}) {
  if (metadata?.attachmentType === 'invoice' && metadata.invoiceNumber) {
    try {
      const pdfBuffer = await generateInvoicePdfBuffer(metadata.invoiceNumber, {
        id: metadata.bookingUserId || 0,
        role: 'admin',
      });
      return [
        {
          filename: `FrameStudio-${metadata.invoiceNumber}.pdf`,
          content: pdfBuffer,
          contentType: 'application/pdf',
        },
      ];
    } catch (err) {
      console.error('[mail] Invoice attachment generation failed:', err.message);
      return [];
    }
  }
  return [];
}

/**
 * Attempt live SMTP delivery for an existing email_logs row & update queue/delivery state.
 */
export async function deliverEmailLogById(emailLogId, workerId = 'inline') {
  const rows = await query(`SELECT * FROM email_logs WHERE id = ? LIMIT 1`, [Number(emailLogId)]);
  if (rows.length === 0) {
    return { sent: false, reason: 'Email log not found.' };
  }

  const logRow = rows[0];
  if (logRow.status === 'sent') {
    return { sent: true, deduplicated: true, emailLogId: logRow.id, messageId: logRow.provider_message_id };
  }

  const nextAttempts = Number(logRow.attempts || 0) + 1;
  const maxAttempts = Number(logRow.max_attempts || 3);
  const transporter = getTransporter();

  let metadata = {};
  try {
    metadata =
      typeof logRow.metadata_json === 'string'
        ? JSON.parse(logRow.metadata_json || '{}')
        : logRow.metadata_json || {};
  } catch {
    metadata = {};
  }

  if (!transporter) {
    const errMsg = 'SMTP email credentials are not configured in server/.env.';
    const finalStatus = 'failed';
    await query(
      `UPDATE email_logs
       SET status = ?, error_message = ?, attempts = ?, last_attempt_at = NOW()
       WHERE id = ?`,
      [finalStatus, errMsg, nextAttempts, logRow.id]
    );
    await query(
      `UPDATE email_queue
       SET status = ?, attempts = ?, last_error = ?, worker_id = ?, locked_at = NOW()
       WHERE email_log_id = ?`,
      [nextAttempts >= maxAttempts ? 'failed' : 'queued', nextAttempts, errMsg, workerId, logRow.id]
    );
    return {
      sent: false,
      configured: false,
      emailLogId: logRow.id,
      reason: errMsg,
    };
  }

  try {
    await query(
      `UPDATE email_queue SET status = 'processing', locked_at = NOW(), worker_id = ? WHERE email_log_id = ?`,
      [workerId, logRow.id]
    );

    const attachments = await resolveAttachments(metadata);
    const info = await transporter.sendMail({
      from: env.smtp.from,
      to: logRow.recipient_email,
      subject: logRow.subject,
      html: logRow.body_html,
      text: logRow.body_text || undefined,
      attachments,
    });

    await query(
      `UPDATE email_logs
       SET status = 'sent', provider_message_id = ?, error_message = NULL,
           attempts = ?, last_attempt_at = NOW(), sent_at = NOW()
       WHERE id = ?`,
      [info.messageId || null, nextAttempts, logRow.id]
    );
    await query(
      `UPDATE email_queue
       SET status = 'completed', attempts = ?, last_error = NULL, worker_id = ?
       WHERE email_log_id = ?`,
      [nextAttempts, workerId, logRow.id]
    );

    if (logRow.user_id) {
      await query(
        `INSERT INTO notification_delivery_logs (notification_id, user_id, channel, delivery_status)
         VALUES (NULL, ?, 'email', 'delivered')`,
        [logRow.user_id]
      ).catch(() => {});
    }

    return {
      sent: true,
      configured: true,
      emailLogId: logRow.id,
      messageId: info.messageId,
    };
  } catch (err) {
    const errMsg = String(err.message || 'SMTP send failed').slice(0, 1000);
    const exhausted = nextAttempts >= maxAttempts;

    await query(
      `UPDATE email_logs
       SET status = ?, error_message = ?, attempts = ?, last_attempt_at = NOW()
       WHERE id = ?`,
      [exhausted ? 'failed' : 'pending', errMsg, nextAttempts, logRow.id]
    );

    await query(
      `UPDATE email_queue
       SET status = ?, attempts = ?, last_error = ?, worker_id = ?,
           next_run_at = DATE_ADD(NOW(), INTERVAL ? SECOND)
       WHERE email_log_id = ?`,
      [exhausted ? 'failed' : 'queued', nextAttempts, errMsg, workerId, nextAttempts * 120, logRow.id]
    );

    if (logRow.user_id && exhausted) {
      await query(
        `INSERT INTO notification_delivery_logs (notification_id, user_id, channel, delivery_status, error_message)
         VALUES (NULL, ?, 'email', 'failed', ?)`,
        [logRow.user_id, errMsg.slice(0, 250)]
      ).catch(() => {});
    }

    return {
      sent: false,
      configured: true,
      emailLogId: logRow.id,
      attempts: nextAttempts,
      queuedForRetry: !exhausted,
      reason: errMsg,
    };
  }
}

/**
 * Render, deduplicate, respect preferences, log in MySQL, enqueue & attempt delivery.
 */
export async function queueAndSendEmail({
  to,
  userId = null,
  templateKey,
  variables = {},
  overrides = {},
  category = 'essential',
  idempotencyKey = null,
  attachmentMetadata = null,
  deferToWorker = false,
  maxAttempts = 3,
}) {
  if (!to || !String(to).includes('@')) {
    return { sent: false, skipped: true, reason: 'Invalid recipient email address.' };
  }

  const recipientEmail = String(to).trim().toLowerCase();

  // Check duplicate prevention via idempotencyKey
  if (idempotencyKey) {
    const existing = await query(
      `SELECT id, status, provider_message_id FROM email_logs WHERE idempotency_key = ? LIMIT 1`,
      [idempotencyKey]
    );
    if (existing.length > 0) {
      return {
        sent: existing[0].status === 'sent',
        deduplicated: true,
        emailLogId: existing[0].id,
        status: existing[0].status,
        messageId: existing[0].provider_message_id || null,
      };
    }
  }

  // Respect user notification preferences for non-essential categories
  if (userId && category !== 'essential' && category !== 'admin') {
    const prefs = await getNotificationPreferences(userId);
    if (
      (category === 'booking' && variables.__isReminder && !prefs.bookingReminders) ||
      (category === 'gallery' && variables.__isExpiration && !prefs.expirationReminders) ||
      !isPreferenceAllowed(prefs, category)
    ) {
      await query(
        `INSERT INTO notification_delivery_logs (notification_id, user_id, channel, delivery_status)
         VALUES (NULL, ?, 'email', 'skipped_preference')`,
        [userId]
      ).catch(() => {});
      return { sent: false, skippedByPreference: true };
    }
  }

  const rendered = await renderTemplateByKey(templateKey, variables, overrides);
  if (!rendered.isActive) {
    return { sent: false, skipped: true, reason: `Template "${templateKey}" is disabled.` };
  }

  const hasAttachment = Boolean(attachmentMetadata?.attachmentType);
  const attachmentFilename =
    attachmentMetadata?.attachmentType === 'invoice' && attachmentMetadata.invoiceNumber
      ? `FrameStudio-${attachmentMetadata.invoiceNumber}.pdf`
      : null;

  let emailLogId;
  try {
    const ins = await query(
      `INSERT INTO email_logs
         (idempotency_key, template_key, user_id, recipient_email, subject, body_html, body_text,
          category, status, max_attempts, has_attachment, attachment_filename, metadata_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)`,
      [
        idempotencyKey || null,
        templateKey,
        userId || null,
        recipientEmail,
        rendered.subject,
        rendered.html,
        rendered.text,
        category,
        maxAttempts,
        hasAttachment ? 1 : 0,
        attachmentFilename,
        attachmentMetadata ? JSON.stringify(attachmentMetadata) : null,
      ]
    );
    emailLogId = ins.insertId;
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY' && idempotencyKey) {
      const [dup] = await query(
        `SELECT id, status, provider_message_id FROM email_logs WHERE idempotency_key = ? LIMIT 1`,
        [idempotencyKey]
      );
      return {
        sent: dup?.status === 'sent',
        deduplicated: true,
        emailLogId: dup?.id || null,
      };
    }
    throw err;
  }

  await query(
    `INSERT INTO email_queue (email_log_id, queue_driver, status, max_attempts, next_run_at)
     VALUES (?, ?, 'queued', ?, NOW())`,
    [emailLogId, env.redis.isConfigured ? 'bullmq' : 'database', maxAttempts]
  );

  if (deferToWorker) {
    return { sent: false, queued: true, emailLogId };
  }

  return deliverEmailLogById(emailLogId, 'inline');
}

// ============================================================
// Background Queue & Retry Processing
// ============================================================

export async function processEmailQueueBatch(limit = 20, workerId = 'db-worker') {
  const safeLimit = Math.min(Math.max(1, Number(limit) || 20), 100);
  const dueJobs = await query(
    `SELECT eq.email_log_id
     FROM email_queue eq
     INNER JOIN email_logs el ON el.id = eq.email_log_id
     WHERE eq.status = 'queued'
       AND eq.next_run_at <= NOW()
       AND el.status <> 'sent'
     ORDER BY eq.next_run_at ASC, eq.id ASC
     LIMIT ${safeLimit}`
  );

  const results = [];
  for (const job of dueJobs) {
    const r = await deliverEmailLogById(job.email_log_id, workerId);
    results.push(r);
  }
  return { processed: results.length, results };
}

export async function retryEmailLogById(emailLogId, actorUser, req) {
  const rows = await query(`SELECT id, status, attempts, max_attempts FROM email_logs WHERE id = ? LIMIT 1`, [
    Number(emailLogId),
  ]);
  if (rows.length === 0) throw new ApiError(404, 'Email log not found.');

  const row = rows[0];
  if (row.status === 'sent') {
    throw new ApiError(400, 'This email was already delivered successfully.');
  }

  const nextMax = Math.max(Number(row.max_attempts || 3), Number(row.attempts || 0) + 1);
  await query(`UPDATE email_logs SET status = 'pending', max_attempts = ? WHERE id = ?`, [nextMax, row.id]);
  await query(
    `UPDATE email_queue
     SET status = 'queued', max_attempts = ?, next_run_at = NOW(), last_error = NULL
     WHERE email_log_id = ?`,
    [nextMax, row.id]
  );

  const result = await deliverEmailLogById(row.id, `admin-retry-${actorUser?.id || 0}`);

  if (actorUser) {
    await logActivity({
      actorUserId: actorUser.id,
      action: 'admin.email_retried',
      entityType: 'email_log',
      entityId: row.id,
      req,
      metadata: { sent: result.sent, reason: result.reason || null },
    });
  }

  return result;
}

// ============================================================
// Lifecycle Email Helpers (Auth, Bookings, Payments, Galleries)
// ============================================================

export async function sendWelcomeEmail({ to, fullName, userId = null }) {
  return queueAndSendEmail({
    to,
    userId,
    templateKey: 'welcome',
    category: 'essential',
    idempotencyKey: userId ? `welcome-${userId}` : null,
    variables: {
      fullName: fullName || 'Valued Client',
      ctaUrl: `${env.clientUrl}/packages`,
    },
  });
}

export async function sendVerificationEmail({ to, fullName, token, userId = null }) {
  const verifyUrl = `${env.clientUrl}/verify-email?token=${encodeURIComponent(token)}`;
  return queueAndSendEmail({
    to,
    userId,
    templateKey: 'email_verification',
    category: 'essential',
    variables: {
      fullName: fullName || 'Valued Client',
      ctaUrl: verifyUrl,
    },
  });
}

export async function sendPasswordResetEmail({ to, fullName, token, userId = null }) {
  const resetUrl = `${env.clientUrl}/reset-password?token=${encodeURIComponent(token)}`;
  return queueAndSendEmail({
    to,
    userId,
    templateKey: 'password_reset',
    category: 'essential',
    variables: {
      fullName: fullName || 'Valued Client',
      ctaUrl: resetUrl,
    },
  });
}

export async function sendPasswordResetConfirmedEmail({ to, fullName, userId = null }) {
  return queueAndSendEmail({
    to,
    userId,
    templateKey: 'password_reset_confirmed',
    category: 'essential',
    variables: {
      fullName: fullName || 'Valued Client',
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
      ctaUrl: `${env.clientUrl}/login`,
    },
  });
}

export async function sendBookingLifecycleEmail(templateKey, booking, extraVars = {}, opts = {}) {
  if (!booking?.contact_email) return null;
  const currency = booking.currency || 'LKR';
  const fmt = (n) => `${currency} ${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;

  return queueAndSendEmail({
    to: booking.contact_email,
    userId: booking.user_id || null,
    templateKey,
    category: opts.category || (templateKey === 'booking_reminder' ? 'booking' : 'essential'),
    idempotencyKey: opts.idempotencyKey || null,
    variables: {
      fullName: booking.contact_name || 'Valued Client',
      orderCode: booking.order_code,
      packageName: booking.package_name || 'FrameStudio Package',
      eventType: booking.event_type || 'Session',
      eventDate: booking.event_date || booking.event_date_str || '',
      eventTime: String(booking.event_start_time || '').slice(0, 5),
      eventLocation: booking.event_location || '',
      totalAmount: fmt(booking.total_amount),
      balanceDue: fmt(booking.balance_due),
      invoiceNumber: booking.invoice_number || '',
      ctaUrl: opts.ctaUrl || `${env.clientUrl}/dashboard`,
      ...extraVars,
    },
  });
}

export async function sendPhotographerAssignmentEmails({
  orderCode,
  packageName,
  eventDate,
  eventTime,
  eventLocation,
  customerUserId,
  customerEmail,
  customerName,
  photographerName,
  photographerEmail,
  photographerUserId,
}) {
  const tasks = [];
  if (customerEmail) {
    tasks.push(
      queueAndSendEmail({
        to: customerEmail,
        userId: customerUserId || null,
        templateKey: 'photographer_assignment',
        category: 'booking',
        variables: {
          recipientName: customerName || 'Valued Client',
          headline: `Lead Artist Assigned to ${orderCode}`,
          orderCode,
          packageName: packageName || 'Studio Commission',
          photographerName,
          eventDate,
          eventTime: String(eventTime || '').slice(0, 5),
          eventLocation,
          ctaUrl: `${env.clientUrl}/dashboard`,
        },
      })
    );
  }
  if (photographerEmail) {
    tasks.push(
      queueAndSendEmail({
        to: photographerEmail,
        userId: photographerUserId || null,
        templateKey: 'photographer_assignment',
        category: 'essential',
        variables: {
          recipientName: photographerName,
          headline: `New Shooting Commission Assigned (${orderCode})`,
          orderCode,
          packageName: packageName || 'Studio Commission',
          photographerName,
          eventDate,
          eventTime: String(eventTime || '').slice(0, 5),
          eventLocation,
          ctaUrl: `${env.clientUrl}/photographer`,
        },
      })
    );
  }
  return Promise.all(tasks);
}

export async function sendPaymentLifecycleEmail(
  templateKey,
  {
    to,
    userId,
    fullName,
    orderCode,
    merchantOrderId,
    receiptNumber = '',
    invoiceNumber = '',
    amount = 0,
    balanceDue = 0,
    currency = 'LKR',
    paymentStatus = '',
    status = '',
    note = '',
    idempotencyKey = null,
    attachInvoicePdf = false,
  }
) {
  const fmt = (n) => `${currency} ${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
  return queueAndSendEmail({
    to,
    userId,
    templateKey,
    category: 'essential',
    idempotencyKey,
    attachmentMetadata:
      attachInvoicePdf && invoiceNumber
        ? { attachmentType: 'invoice', invoiceNumber, bookingUserId: userId }
        : null,
    variables: {
      fullName: fullName || 'Valued Client',
      orderCode,
      merchantOrderId: merchantOrderId || '',
      receiptNumber: receiptNumber || '',
      invoiceNumber: invoiceNumber || '',
      amountPaid: fmt(amount),
      amount: fmt(amount),
      balanceDue: fmt(balanceDue),
      paymentStatus,
      status,
      note,
      ctaUrl: `${env.clientUrl}/dashboard`,
    },
  });
}

export async function sendGalleryLifecycleEmail(templateKey, gallery, extraVars = {}, opts = {}) {
  if (!gallery?.customer_email) return null;
  return queueAndSendEmail({
    to: gallery.customer_email,
    userId: gallery.user_id || null,
    templateKey,
    category: 'gallery',
    idempotencyKey: opts.idempotencyKey || null,
    variables: {
      fullName: gallery.customer_name || 'Valued Client',
      galleryTitle: gallery.title,
      orderCode: gallery.order_code || '',
      expiresAt: gallery.expires_at ? new Date(gallery.expires_at).toISOString().slice(0, 10) : 'No expiration date set',
      ctaUrl: `${env.clientUrl}/galleries/${gallery.slug}`,
      __isExpiration: templateKey === 'gallery_expiring' || templateKey === 'gallery_expired',
      ...extraVars,
    },
  });
}

export async function getConfiguredAdminRecipients() {
  const [settingsRows, adminUsers] = await Promise.all([
    query(`SELECT setting_value FROM settings WHERE setting_key IN ('admin_notification_recipients', 'admin_alerts_email')`),
    query(`SELECT email FROM users WHERE role IN ('admin', 'super_admin') AND status = 'active'`),
  ]);

  const set = new Set();
  for (const s of settingsRows) {
    const raw = String(s.setting_value || '');
    for (const part of raw.split(',')) {
      const cleaned = part.trim().toLowerCase();
      if (cleaned && cleaned.includes('@')) set.add(cleaned);
    }
  }
  for (const a of adminUsers) {
    if (a.email) set.add(String(a.email).trim().toLowerCase());
  }
  return [...set];
}

export async function sendAdminAlertEmails({
  alertTitle,
  alertBody,
  ctaPath = '/admin',
  idempotencyPrefix = null,
}) {
  const recipients = await getConfiguredAdminRecipients();
  if (recipients.length === 0) return [];

  const timestamp = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  const results = [];
  for (const email of recipients) {
    const r = await queueAndSendEmail({
      to: email,
      templateKey: 'admin_alert',
      category: 'admin',
      idempotencyKey: idempotencyPrefix ? `${idempotencyPrefix}-${email}` : null,
      variables: {
        alertTitle,
        alertBody,
        timestamp,
        ctaUrl: `${env.clientUrl}${ctaPath}`,
      },
    });
    results.push(r);
  }
  return results;
}

// ============================================================
// Scheduled Reminders Sweep (Bookings + Balances + Expiring Galleries)
// ============================================================

export async function runScheduledEmailReminders() {
  const summary = { bookingReminders: 0, balanceReminders: 0, galleryExpiring: 0, galleryExpired: 0 };

  const [upcomingBookings, expiringGalleries, expiredGalleries] = await Promise.all([
    query(
      `SELECT b.*, DATE_FORMAT(b.event_date, '%Y-%m-%d') AS event_date_str,
              p.name AS package_name, inv.invoice_number
       FROM bookings b
       INNER JOIN packages p ON p.id = b.package_id
       LEFT JOIN invoices inv ON inv.booking_id = b.id
       WHERE b.workflow_status IN ('confirmed', 'photographer_assigned')
         AND b.event_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 2 DAY)`
    ),
    query(
      `SELECT g.*, b.order_code, pr.full_name AS customer_name, u.email AS customer_email
       FROM galleries g
       INNER JOIN bookings b ON b.id = g.booking_id
       INNER JOIN users u ON u.id = g.user_id
       LEFT JOIN profiles pr ON pr.user_id = u.id
       WHERE g.review_status = 'published'
         AND g.expires_at IS NOT NULL
         AND g.expires_at > NOW()
         AND g.expires_at <= DATE_ADD(NOW(), INTERVAL 3 DAY)`
    ),
    query(
      `SELECT g.*, b.order_code, pr.full_name AS customer_name, u.email AS customer_email
       FROM galleries g
       INNER JOIN bookings b ON b.id = g.booking_id
       INNER JOIN users u ON u.id = g.user_id
       LEFT JOIN profiles pr ON pr.user_id = u.id
       WHERE g.review_status = 'published'
         AND g.expires_at IS NOT NULL
         AND g.expires_at <= NOW()`
    ),
  ]);

  for (const b of upcomingBookings) {
    const r1 = await sendBookingLifecycleEmail(
      'booking_reminder',
      b,
      { __isReminder: true },
      { idempotencyKey: `booking-rem-${b.order_code}-${b.event_date_str}` }
    );
    if (r1?.sent || r1?.queuedForRetry || r1?.emailLogId) summary.bookingReminders += 1;

    if (Number(b.balance_due) > 0) {
      const r2 = await sendBookingLifecycleEmail(
        'balance_reminder',
        b,
        {},
        { idempotencyKey: `balance-rem-${b.order_code}-${b.event_date_str}`, category: 'essential' }
      );
      if (r2?.emailLogId) summary.balanceReminders += 1;
    }
  }

  for (const g of expiringGalleries) {
    const expStr = new Date(g.expires_at).toISOString().slice(0, 10);
    const r = await sendGalleryLifecycleEmail(
      'gallery_expiring',
      g,
      {},
      { idempotencyKey: `gal-expiring-${g.id}-${expStr}` }
    );
    if (r?.emailLogId) summary.galleryExpiring += 1;
  }

  for (const g of expiredGalleries) {
    const r = await sendGalleryLifecycleEmail(
      'gallery_expired',
      g,
      { ctaUrl: `${env.clientUrl}/contact` },
      { idempotencyKey: `gal-expired-${g.id}` }
    );
    if (r?.emailLogId) summary.galleryExpired += 1;
  }

  return summary;
}

// ============================================================
// Admin Dashboard Metrics, Logs & Recipient Configuration
// ============================================================

export async function getAdminEmailDashboardData() {
  const [[stats], trendRows, failedRecent, smtpStatus, recipients] = await Promise.all([
    query(
      `SELECT
         COUNT(*) AS totalEmails,
         SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END) AS sentCount,
         SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failedCount,
         SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pendingCount
       FROM email_logs`
    ),
    query(
      `SELECT
         DATE_FORMAT(created_at, '%Y-%m-%d') AS day,
         SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END) AS sentCount,
         SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failedCount
       FROM email_logs
       WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 14 DAY)
       GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d')
       ORDER BY day ASC`
    ),
    query(
      `SELECT id, template_key, recipient_email, subject, error_message, attempts, max_attempts, last_attempt_at, created_at
       FROM email_logs
       WHERE status = 'failed'
       ORDER BY created_at DESC
       LIMIT 10`
    ),
    verifySmtpConnection(),
    getConfiguredAdminRecipients(),
  ]);

  const [settingRow] = await query(
    `SELECT setting_value FROM settings WHERE setting_key = 'admin_notification_recipients' LIMIT 1`
  );

  return {
    metrics: {
      totalEmails: Number(stats?.totalEmails || 0),
      sentCount: Number(stats?.sentCount || 0),
      failedCount: Number(stats?.failedCount || 0),
      pendingCount: Number(stats?.pendingCount || 0),
    },
    trends: trendRows.map((t) => ({
      day: t.day,
      sentCount: Number(t.sentCount || 0),
      failedCount: Number(t.failedCount || 0),
    })),
    failedRecent,
    smtpStatus,
    recipientsConfig: {
      customRecipientsCsv: settingRow?.setting_value || '',
      effectiveRecipients: recipients,
    },
  };
}

export async function listAdminEmailLogs({ status = 'all', category = 'all', search = '', page = 1, limit = 15 } = {}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(Math.max(1, Number(limit) || 15), 100);
  const offset = (safePage - 1) * safeLimit;

  const conditions = ['1 = 1'];
  const params = [];

  if (status && status !== 'all') {
    conditions.push('el.status = ?');
    params.push(status);
  }
  if (category && category !== 'all') {
    conditions.push('el.category = ?');
    params.push(category);
  }
  if (search && search.trim()) {
    const p = `%${search.trim()}%`;
    conditions.push('(el.recipient_email LIKE ? OR el.subject LIKE ? OR el.template_key LIKE ?)');
    params.push(p, p, p);
  }

  const whereSql = conditions.join(' AND ');

  const [[countRow], rows] = await Promise.all([
    query(`SELECT COUNT(*) AS total FROM email_logs el WHERE ${whereSql}`, params),
    query(
      `SELECT el.id, el.template_key, el.user_id, el.recipient_email, el.subject, el.category,
              el.status, el.provider_message_id, el.error_message, el.attempts, el.max_attempts,
              el.has_attachment, el.attachment_filename, el.last_attempt_at, el.sent_at, el.created_at
       FROM email_logs el
       WHERE ${whereSql}
       ORDER BY el.created_at DESC, el.id DESC
       LIMIT ${safeLimit} OFFSET ${offset}`,
      params
    ),
  ]);

  const total = Number(countRow?.total || 0);
  return {
    items: rows.map((r) => ({ ...r, has_attachment: Boolean(r.has_attachment) })),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

export async function getAdminEmailLogDetail(id) {
  const rows = await query(`SELECT * FROM email_logs WHERE id = ? LIMIT 1`, [Number(id)]);
  if (rows.length === 0) throw new ApiError(404, 'Email log not found.');
  return { ...rows[0], has_attachment: Boolean(rows[0].has_attachment) };
}

export async function updateAdminNotificationRecipients(csvString, actorUser, req) {
  const cleanedList = String(csvString || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s && s.includes('@'));

  const normalizedCsv = [...new Set(cleanedList)].join(', ');
  await query(
    `INSERT INTO settings (setting_key, setting_group, setting_value, value_type, is_public)
     VALUES ('admin_notification_recipients', 'notifications', ?, 'string', FALSE)
     ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
    [normalizedCsv]
  );

  await logActivity({
    actorUserId: actorUser.id,
    action: 'admin.email_recipients_updated',
    entityType: 'settings',
    entityId: 'admin_notification_recipients',
    req,
    metadata: { count: cleanedList.length },
  });

  return {
    customRecipientsCsv: normalizedCsv,
    effectiveRecipients: await getConfiguredAdminRecipients(),
  };
}

export async function sendAdminSmtpTestEmail(recipientEmail, actorUser, req) {
  const result = await queueAndSendEmail({
    to: recipientEmail,
    templateKey: 'admin_alert',
    category: 'admin',
    variables: {
      alertTitle: 'SMTP Delivery Verification Test',
      alertBody: `This test email was triggered from FrameStudio Admin Console by ${actorUser.email} to confirm SMTP connectivity and template rendering.`,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
      ctaUrl: `${env.clientUrl}/admin/emails`,
    },
  });

  await logActivity({
    actorUserId: actorUser.id,
    action: 'admin.smtp_test_sent',
    entityType: 'email_log',
    entityId: result.emailLogId || null,
    req,
    metadata: { recipientEmail, sent: result.sent },
  });

  return result;
}
