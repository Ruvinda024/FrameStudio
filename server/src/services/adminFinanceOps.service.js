import { query, withTransaction } from '../config/db.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { logActivity } from './auth.service.js';
import { getMonthlyCalendar } from './availability.service.js';
import { sendPaymentLifecycleEmail } from './mail.service.js';
import { emitUserNotification } from './notification.service.js';
import { clearPublicCatalogCache } from './public.service.js';

// ============================================================
// Payments, Invoices & Refund Request Management
// ============================================================

export async function listAdminPayments({ status = 'all', search = '', page = 1, limit = 20 } = {}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(Math.max(1, Number(limit) || 20), 100);
  const offset = (safePage - 1) * safeLimit;

  const conditions = ['1 = 1'];
  const params = [];

  if (status && status !== 'all') {
    conditions.push('pay.status = ?');
    params.push(status);
  }
  if (search && search.trim()) {
    const p = `%${search.trim()}%`;
    conditions.push(
      '(pay.merchant_order_id LIKE ? OR pay.receipt_number LIKE ? OR b.order_code LIKE ? OR b.contact_email LIKE ?)'
    );
    params.push(p, p, p, p);
  }

  const whereSql = conditions.join(' AND ');

  const [[summaryRow], [countRow], rows, refundRows] = await Promise.all([
    query(
      `SELECT
         COALESCE(SUM(CASE WHEN status = 'succeeded' THEN amount ELSE 0 END), 0) AS totalVerifiedRevenue,
         COALESCE(SUM(CASE WHEN status IN ('initiated','pending') THEN amount ELSE 0 END), 0) AS pendingAmount,
         COALESCE(SUM(CASE WHEN status = 'failed' THEN amount ELSE 0 END), 0) AS failedAmount,
         (SELECT COALESCE(SUM(balance_due), 0) FROM bookings WHERE workflow_status <> 'cancelled') AS totalOutstandingBalances
       FROM payments`
    ),
    query(
      `SELECT COUNT(*) AS total
       FROM payments pay
       INNER JOIN bookings b ON b.id = pay.booking_id
       WHERE ${whereSql}`,
      params
    ),
    query(
      `SELECT
         pay.*, b.order_code, b.contact_name, b.contact_email, b.balance_due, b.total_amount AS booking_total,
         inv.invoice_number
       FROM payments pay
       INNER JOIN bookings b ON b.id = pay.booking_id
       LEFT JOIN invoices inv ON inv.booking_id = b.id
       WHERE ${whereSql}
       ORDER BY pay.created_at DESC
       LIMIT ${safeLimit} OFFSET ${offset}`,
      params
    ),
    query(
      `SELECT
         rr.*, b.order_code, pay.merchant_order_id, pay.receipt_number, pay.currency,
         pr.full_name AS customer_name, u.email AS customer_email
       FROM refund_requests rr
       INNER JOIN payments pay ON pay.id = rr.payment_id
       INNER JOIN bookings b ON b.id = rr.booking_id
       INNER JOIN users u ON u.id = rr.user_id
       LEFT JOIN profiles pr ON pr.user_id = u.id
       ORDER BY rr.created_at DESC`
    ),
  ]);

  const total = Number(countRow?.total || 0);
  return {
    summary: {
      totalVerifiedRevenue: Number(summaryRow?.totalVerifiedRevenue || 0),
      pendingAmount: Number(summaryRow?.pendingAmount || 0),
      failedAmount: Number(summaryRow?.failedAmount || 0),
      totalOutstandingBalances: Number(summaryRow?.totalOutstandingBalances || 0),
    },
    payments: rows.map((r) => ({
      ...r,
      amount: Number(r.amount),
      balance_due: Number(r.balance_due),
      booking_total: Number(r.booking_total),
    })),
    refundRequests: refundRows.map((r) => ({
      ...r,
      requested_amount: Number(r.requested_amount),
    })),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

export async function createRefundRequest(paymentId, { requestedAmount, reason }, actorUser, req) {
  const rows = await query(`SELECT * FROM payments WHERE id = ? LIMIT 1`, [Number(paymentId)]);
  if (rows.length === 0) throw new ApiError(404, 'Payment record not found.');
  const pay = rows[0];

  if (pay.status !== 'succeeded') {
    throw new ApiError(422, 'Only succeeded payments can have a refund request.');
  }

  const amount = Number(requestedAmount || pay.amount);
  if (amount <= 0 || amount > Number(pay.amount)) {
    throw new ApiError(422, 'Refund amount must be positive and not exceed the paid transaction amount.');
  }

  const ins = await query(
    `INSERT INTO refund_requests (payment_id, booking_id, user_id, requested_amount, reason, status)
     VALUES (?, ?, ?, ?, ?, 'pending')`,
    [pay.id, pay.booking_id, pay.user_id, amount, reason.trim()]
  );

  await logActivity({
    actorUserId: actorUser.id,
    action: 'admin.refund_request_created',
    entityType: 'refund_request',
    entityId: ins.insertId,
    req,
    metadata: { paymentId: pay.id, amount },
  });

  return listAdminPayments();
}

export async function reviewRefundRequest(refundId, { status, adminNotes = '' }, adminUser, req) {
  if (!['approved', 'processed', 'rejected'].includes(status)) {
    throw new ApiError(422, 'Invalid refund decision.');
  }

  let notifyUserId = null;
  let bookingOrderCode = null;

  await withTransaction(async (conn) => {
    const [rows] = await conn.execute(
      `SELECT rr.*, b.order_code, b.amount_paid, b.total_amount
       FROM refund_requests rr
       INNER JOIN bookings b ON b.id = rr.booking_id
       WHERE rr.id = ? LIMIT 1 FOR UPDATE`,
      [Number(refundId)]
    );
    if (rows.length === 0) throw new ApiError(404, 'Refund request not found.');
    const rr = rows[0];
    notifyUserId = rr.user_id;
    bookingOrderCode = rr.order_code;

    await conn.execute(
      `UPDATE refund_requests
       SET status = ?, reviewed_by_user_id = ?, admin_notes = ?,
           processed_at = CASE WHEN ? = 'processed' THEN NOW() ELSE processed_at END
       WHERE id = ?`,
      [status, adminUser.id, adminNotes || null, status, rr.id]
    );

    if (status === 'processed') {
      await conn.execute(`UPDATE payments SET status = 'refunded' WHERE id = ?`, [rr.payment_id]);
      const nextPaid = Math.max(0, Number(rr.amount_paid) - Number(rr.requested_amount));
      const nextPayStatus = nextPaid <= 0 ? 'refunded' : 'partially_refunded';
      await conn.execute(
        `UPDATE bookings SET amount_paid = ?, payment_status = ? WHERE id = ?`,
        [nextPaid, nextPayStatus, rr.booking_id]
      );
      await conn.execute(
        `UPDATE invoices SET amount_paid = ?, payment_status = ? WHERE booking_id = ?`,
        [nextPaid, nextPayStatus, rr.booking_id]
      );
    }
  });

  await logActivity({
    actorUserId: adminUser.id,
    action: `admin.refund_${status}`,
    entityType: 'refund_request',
    entityId: refundId,
    req,
    metadata: { adminNotes },
  });

  if (notifyUserId) {
    const [rInfo] = await query(
      `SELECT rr.requested_amount, pay.currency, b.contact_email, b.contact_name
       FROM refund_requests rr
       INNER JOIN payments pay ON pay.id = rr.payment_id
       INNER JOIN bookings b ON b.id = rr.booking_id
       WHERE rr.id = ? LIMIT 1`,
      [Number(refundId)]
    );

    await Promise.all([
      emitUserNotification({
        userId: notifyUserId,
        type: 'refund_updated',
        title: `Refund ${status.toUpperCase()} (${bookingOrderCode})`,
        message: `Your refund request #${refundId} status is now ${status}.`,
        actionUrl: '/dashboard',
        category: 'booking',
      }),
      rInfo?.contact_email
        ? sendPaymentLifecycleEmail('refund_status', {
            to: rInfo.contact_email,
            userId: notifyUserId,
            fullName: rInfo.contact_name,
            orderCode: bookingOrderCode,
            amount: Number(rInfo.requested_amount || 0),
            currency: rInfo.currency || 'LKR',
            status: status.toUpperCase(),
            note: adminNotes || `Refund status updated to ${status}.`,
            idempotencyKey: `refund-${refundId}-${status}`,
          })
        : Promise.resolve(),
    ]);
  }

  return listAdminPayments();
}

// ============================================================
// Availability Blocks & Schedule Management
// ============================================================

export async function getAdminAvailabilityBoard({ year, month, photographerId = '' }) {
  const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

  const [calendar, blocks, scheduledBookings] = await Promise.all([
    getMonthlyCalendar({ year, month, serviceType: 'all', photographerId: photographerId || null }),
    query(
      `SELECT a.id, DATE_FORMAT(a.date_slot, '%Y-%m-%d') AS date_slot,
              a.photographer_id, a.time_period, a.status, a.booking_id, a.reason,
              ph.display_name AS photographer_name
       FROM availability a
       LEFT JOIN photographers ph ON ph.id = a.photographer_id
       WHERE a.date_slot BETWEEN ? AND ?
       ORDER BY a.date_slot ASC`,
      [startDate, endDate]
    ),
    query(
      `SELECT b.order_code, b.event_type, DATE_FORMAT(b.event_date, '%Y-%m-%d') AS event_date,
              b.event_start_time, b.event_location, b.workflow_status,
              ph.display_name AS photographer_name
       FROM bookings b
       LEFT JOIN photographers ph ON ph.id = b.photographer_id
       WHERE b.event_date BETWEEN ? AND ? AND b.workflow_status <> 'cancelled'
       ORDER BY b.event_date ASC`,
      [startDate, endDate]
    ),
  ]);

  return { calendar, blocks, scheduledBookings };
}

export async function createManualAvailabilityBlock({ photographerId = null, dateSlot, timePeriod = 'full_day', reason }, adminUser, req) {
  if (photographerId) {
    const conflicts = await query(
      `SELECT order_code FROM bookings
       WHERE photographer_id = ? AND event_date = ? AND workflow_status <> 'cancelled'
       LIMIT 1`,
      [Number(photographerId), dateSlot]
    );
    if (conflicts.length > 0) {
      throw new ApiError(409, `Photographer already has booking ${conflicts[0].order_code} on ${dateSlot}.`);
    }
  }

  const ins = await query(
    `INSERT INTO availability (photographer_id, date_slot, time_period, status, reason)
     VALUES (?, ?, ?, 'blocked', ?)`,
    [photographerId ? Number(photographerId) : null, dateSlot, timePeriod, reason.trim()]
  );

  await logActivity({
    actorUserId: adminUser.id,
    action: 'admin.availability_blocked',
    entityType: 'availability',
    entityId: ins.insertId,
    req,
    metadata: { photographerId, dateSlot, timePeriod },
  });

  return { id: ins.insertId };
}

export async function deleteAvailabilityBlock(blockId, adminUser, req) {
  const rows = await query(`SELECT id, booking_id FROM availability WHERE id = ? LIMIT 1`, [Number(blockId)]);
  if (rows.length === 0) throw new ApiError(404, 'Availability entry not found.');
  if (rows[0].booking_id) {
    throw new ApiError(400, 'Cannot remove a booking-locked availability slot directly. Cancel or reschedule the booking instead.');
  }
  await query(`DELETE FROM availability WHERE id = ?`, [Number(blockId)]);
  await logActivity({
    actorUserId: adminUser.id,
    action: 'admin.availability_unblocked',
    entityType: 'availability',
    entityId: blockId,
    req,
  });
  return { deleted: true };
}

// ============================================================
// System Settings (Non-secret) & Audit Logs
// ============================================================

export async function getAdminSettingsAndIntegrations() {
  const rows = await query(`SELECT setting_key, setting_group, setting_value, value_type, is_public FROM settings ORDER BY setting_group, setting_key`);
  const settingsMap = rows.reduce((acc, r) => {
    acc[r.setting_key] = r.setting_value;
    return acc;
  }, {});

  return {
    settings: settingsMap,
    integrations: {
      googleOAuthConfigured: env.google.isConfigured,
      smtpConfigured: env.smtp.isConfigured,
      payhereConfigured: env.payhere.isConfigured,
      payhereSandbox: env.payhere.sandbox,
      cloudinaryConfigured: env.cloudinary.isConfigured,
    },
  };
}

export async function updateAdminSettings(updates, adminUser, req) {
  const allowedKeys = [
    ['studio_name', 'brand', 'string', true],
    ['studio_tagline', 'brand', 'string', true],
    ['studio_email', 'contact', 'string', true],
    ['studio_phone', 'contact', 'string', true],
    ['studio_address', 'contact', 'string', true],
    ['galle_atelier_address', 'contact', 'string', true],
    ['studio_hours', 'contact', 'string', true],
    ['default_currency', 'commerce', 'string', true],
    ['default_deposit_percent', 'commerce', 'number', true],
    ['tax_rate_percent', 'commerce', 'number', true],
    ['booking_lead_days', 'commerce', 'number', true],
    ['gallery_default_expiry_days', 'gallery', 'number', false],
    ['admin_alerts_email', 'notifications', 'string', false],
  ];

  await withTransaction(async (conn) => {
    for (const [key, group, type, isPub] of allowedKeys) {
      if (updates[key] === undefined) continue;
      await conn.execute(
        `INSERT INTO settings (setting_key, setting_group, setting_value, value_type, is_public)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
        [key, group, String(updates[key]), type, isPub ? 1 : 0]
      );
    }
  });

  await logActivity({
    actorUserId: adminUser.id,
    action: 'admin.settings_updated',
    entityType: 'settings',
    entityId: 'global',
    req,
  });

  clearPublicCatalogCache();
  return getAdminSettingsAndIntegrations();
}

export async function listAuditLogs({ search = '', action = 'all', page = 1, limit = 25 } = {}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(Math.max(1, Number(limit) || 25), 100);
  const offset = (safePage - 1) * safeLimit;

  const conditions = ['1 = 1'];
  const params = [];

  if (action && action !== 'all') {
    conditions.push('al.action LIKE ?');
    params.push(`${action}%`);
  }
  if (search && search.trim()) {
    const p = `%${search.trim()}%`;
    conditions.push('(al.action LIKE ? OR al.entity_type LIKE ? OR al.entity_id LIKE ? OR u.email LIKE ?)');
    params.push(p, p, p, p);
  }

  const whereSql = conditions.join(' AND ');
  const [[countRow], rows] = await Promise.all([
    query(
      `SELECT COUNT(*) AS total
       FROM activity_logs al
       LEFT JOIN users u ON u.id = al.actor_user_id
       WHERE ${whereSql}`,
      params
    ),
    query(
      `SELECT al.id, al.actor_user_id, al.action, al.entity_type, al.entity_id,
              al.ip_address, al.metadata, al.created_at,
              u.email AS actor_email, u.role AS actor_role, pr.full_name AS actor_name
       FROM activity_logs al
       LEFT JOIN users u ON u.id = al.actor_user_id
       LEFT JOIN profiles pr ON pr.user_id = al.actor_user_id
       WHERE ${whereSql}
       ORDER BY al.created_at DESC, al.id DESC
       LIMIT ${safeLimit} OFFSET ${offset}`,
      params
    ),
  ]);

  const total = Number(countRow?.total || 0);
  return {
    items: rows,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}
