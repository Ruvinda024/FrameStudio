import { query, withTransaction } from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';
import { logActivity } from './auth.service.js';
import { validateBookingAvailability } from './availability.service.js';
import { sendBookingLifecycleEmail, sendPhotographerAssignmentEmails } from './mail.service.js';
import { emitUserNotification } from './notification.service.js';

const VALID_WORKFLOW_STATUSES = [
  'pending_payment',
  'confirmed',
  'photographer_assigned',
  'event_completed',
  'editing',
  'gallery_delivered',
  'cancelled',
];

export async function listAdminBookings({ search = '', workflowStatus = 'all', paymentStatus = 'all' } = {}) {
  const conditions = ['1 = 1'];
  const params = [];

  if (workflowStatus && workflowStatus !== 'all' && VALID_WORKFLOW_STATUSES.includes(workflowStatus)) {
    conditions.push('b.workflow_status = ?');
    params.push(workflowStatus);
  }

  if (paymentStatus && paymentStatus !== 'all') {
    conditions.push('b.payment_status = ?');
    params.push(paymentStatus);
  }

  if (search && search.trim()) {
    const pattern = `%${search.trim()}%`;
    conditions.push(
      '(b.order_code LIKE ? OR b.contact_name LIKE ? OR b.contact_email LIKE ? OR p.name LIKE ? OR b.event_location LIKE ?)'
    );
    params.push(pattern, pattern, pattern, pattern, pattern);
  }

  const rows = await query(
    `SELECT
       b.id, b.order_code, b.user_id, b.package_id, b.photographer_id,
       b.event_type, DATE_FORMAT(b.event_date, '%Y-%m-%d') AS event_date,
       b.event_start_time, b.event_end_time, b.duration_hours,
       b.event_location, b.contact_name, b.contact_email, b.contact_phone,
       b.total_amount, b.deposit_amount_due, b.amount_paid, b.balance_due,
       b.currency, b.payment_status, b.workflow_status,
       b.cancellation_status, b.cancellation_reason, b.created_at,
       p.name AS package_name, p.service_type,
       ph.display_name AS photographer_name,
       inv.invoice_number
     FROM bookings b
     INNER JOIN packages p ON p.id = b.package_id
     LEFT JOIN photographers ph ON ph.id = b.photographer_id
     LEFT JOIN invoices inv ON inv.booking_id = b.id
     WHERE ${conditions.join(' AND ')}
     ORDER BY b.created_at DESC`,
    params
  );

  return rows.map((r) => ({
    ...r,
    duration_hours: Number(r.duration_hours),
    total_amount: Number(r.total_amount),
    deposit_amount_due: Number(r.deposit_amount_due),
    amount_paid: Number(r.amount_paid),
    balance_due: Number(r.balance_due),
  }));
}

export async function listActivePhotographersForAdmin() {
  return query(
    `SELECT id, slug, display_name, title, specialty, portrait_url
     FROM photographers
     WHERE is_active = TRUE
     ORDER BY display_order ASC`
  );
}

export async function updateAdminBookingStatus(orderCode, { workflowStatus, note = '' }, adminUser, req) {
  if (!VALID_WORKFLOW_STATUSES.includes(workflowStatus)) {
    throw new ApiError(422, 'Invalid workflow status.');
  }

  await withTransaction(async (conn) => {
    const [rows] = await conn.execute(
      `SELECT id, user_id, workflow_status, photographer_id, DATE_FORMAT(event_date, '%Y-%m-%d') AS event_date
       FROM bookings WHERE order_code = ? LIMIT 1 FOR UPDATE`,
      [orderCode]
    );
    if (rows.length === 0) throw new ApiError(404, 'Booking not found.');

    const booking = rows[0];

    await conn.execute(
      `UPDATE bookings SET workflow_status = ? WHERE id = ?`,
      [workflowStatus, booking.id]
    );

    if (workflowStatus === 'cancelled') {
      await conn.execute(`DELETE FROM availability WHERE booking_id = ?`, [booking.id]);
    } else if (workflowStatus === 'confirmed' && booking.photographer_id) {
      await conn.execute(
        `INSERT INTO availability (photographer_id, date_slot, time_period, status, booking_id, reason)
         VALUES (?, ?, 'full_day', 'booked', ?, ?)
         ON DUPLICATE KEY UPDATE status = 'booked', booking_id = VALUES(booking_id), reason = VALUES(reason)`,
        [booking.photographer_id, booking.event_date, booking.id, `Confirmed Booking ${orderCode}`]
      );
    }

    await conn.execute(
      `INSERT INTO booking_status_history (booking_id, changed_by_user_id, from_status, to_status, note)
       VALUES (?, ?, ?, ?, ?)`,
      [
        booking.id,
        adminUser.id,
        booking.workflow_status,
        workflowStatus,
        note?.trim() || `Status updated by admin to ${workflowStatus}.`,
      ]
    );
  });

  const [bInfo] = await query(
    `SELECT b.*, DATE_FORMAT(b.event_date, '%Y-%m-%d') AS event_date_str, p.name AS package_name, inv.invoice_number
     FROM bookings b
     INNER JOIN packages p ON p.id = b.package_id
     LEFT JOIN invoices inv ON inv.booking_id = b.id
     WHERE b.order_code = ?
     LIMIT 1`,
    [orderCode]
  );

  if (bInfo?.user_id) {
    await emitUserNotification({
      userId: bInfo.user_id,
      type: 'booking_status_updated',
      title: `Booking ${orderCode} Updated`,
      message: `Your booking status is now: ${workflowStatus.replace(/_/g, ' ')}.`,
      actionUrl: '/dashboard',
      category: 'booking',
    });
  }

  if (workflowStatus === 'confirmed') {
    await sendBookingLifecycleEmail('booking_confirmation', bInfo, { note: note?.trim() || '' });
  } else if (workflowStatus === 'cancelled') {
    const isRejection = /reject|declin|unavailable/i.test(note || '');
    await sendBookingLifecycleEmail(
      isRejection ? 'booking_rejection' : 'booking_cancellation',
      bInfo,
      { note: note?.trim() || 'Booking status updated by studio desk.' }
    );
  }

  await logActivity({
    actorUserId: adminUser.id,
    action: 'admin.booking_status_updated',
    entityType: 'booking',
    entityId: orderCode,
    req,
    metadata: { workflowStatus, note },
  });
}

export async function assignAdminPhotographer(orderCode, { photographerId, note = '' }, adminUser, req) {
  await withTransaction(async (conn) => {
    const [rows] = await conn.execute(
      `SELECT b.id, b.user_id, b.workflow_status, b.photographer_id,
              DATE_FORMAT(b.event_date, '%Y-%m-%d') AS event_date, p.service_type
       FROM bookings b
       INNER JOIN packages p ON p.id = b.package_id
       WHERE b.order_code = ?
       LIMIT 1 FOR UPDATE`,
      [orderCode]
    );
    if (rows.length === 0) throw new ApiError(404, 'Booking not found.');

    const booking = rows[0];
    if (booking.workflow_status === 'cancelled') {
      throw new ApiError(400, 'Cannot assign a photographer to a cancelled booking.');
    }

    await validateBookingAvailability(
      {
        eventDate: booking.event_date,
        serviceType: booking.service_type,
        photographerId,
        excludeBookingId: booking.id,
      },
      conn
    );

    // Clear old availability lock for this booking and set new one
    await conn.execute(`DELETE FROM availability WHERE booking_id = ?`, [booking.id]);
    await conn.execute(
      `INSERT INTO availability (photographer_id, date_slot, time_period, status, booking_id, reason)
       VALUES (?, ?, 'full_day', 'booked', ?, ?)
       ON DUPLICATE KEY UPDATE status = 'booked', booking_id = VALUES(booking_id), reason = VALUES(reason)`,
      [Number(photographerId), booking.event_date, booking.id, `Assigned Booking ${orderCode}`]
    );

    const nextWorkflow =
      booking.workflow_status === 'confirmed' || booking.workflow_status === 'pending_payment'
        ? 'photographer_assigned'
        : booking.workflow_status;

    await conn.execute(
      `UPDATE bookings SET photographer_id = ?, workflow_status = ? WHERE id = ?`,
      [Number(photographerId), nextWorkflow, booking.id]
    );

    await conn.execute(
      `INSERT INTO booking_status_history (booking_id, changed_by_user_id, from_status, to_status, note)
       VALUES (?, ?, ?, ?, ?)`,
      [
        booking.id,
        adminUser.id,
        booking.workflow_status,
        nextWorkflow,
        note?.trim() || `Assigned photographer #${photographerId}.`,
      ]
    );
  });

  await logActivity({
    actorUserId: adminUser.id,
    action: 'admin.photographer_assigned',
    entityType: 'booking',
    entityId: orderCode,
    req,
    metadata: { photographerId },
  });

  const [info] = await query(
    `SELECT b.user_id AS customer_user_id, b.contact_email, b.contact_name,
            DATE_FORMAT(b.event_date, '%Y-%m-%d') AS event_date_str, b.event_start_time, b.event_location,
            p.name AS package_name,
            ph.user_id AS photographer_user_id, ph.display_name, pu.email AS photographer_email
     FROM bookings b
     INNER JOIN packages p ON p.id = b.package_id
     LEFT JOIN photographers ph ON ph.id = b.photographer_id
     LEFT JOIN users pu ON pu.id = ph.user_id
     WHERE b.order_code = ?
     LIMIT 1`,
    [orderCode]
  );

  if (info?.customer_user_id) {
    await emitUserNotification({
      userId: info.customer_user_id,
      type: 'photographer_assigned',
      title: `Lead Artist Assigned (${orderCode})`,
      message: `${info.display_name || 'Your photographer'} has been assigned to your booking.`,
      actionUrl: '/dashboard',
      category: 'booking',
    });
  }
  if (info?.photographer_user_id) {
    await emitUserNotification({
      userId: info.photographer_user_id,
      type: 'photographer_assigned',
      title: `New Commission Assigned (${orderCode})`,
      message: `You have been assigned to booking ${orderCode}. Open your workspace to prepare the gallery.`,
      actionUrl: '/photographer',
      category: 'booking',
    });
  }

  if (info) {
    await sendPhotographerAssignmentEmails({
      orderCode,
      packageName: info.package_name,
      eventDate: info.event_date_str,
      eventTime: info.event_start_time,
      eventLocation: info.event_location,
      customerUserId: info.customer_user_id,
      customerEmail: info.contact_email,
      customerName: info.contact_name,
      photographerName: info.display_name || 'Assigned Studio Artist',
      photographerEmail: info.photographer_email,
      photographerUserId: info.photographer_user_id,
    });
  }
}

export async function updateAdminBookingSchedule(
  orderCode,
  { eventDate, eventStartTime, eventLocation, note = '' },
  adminUser,
  req
) {
  await withTransaction(async (conn) => {
    const [rows] = await conn.execute(
      `SELECT b.id, b.photographer_id, b.workflow_status, p.service_type
       FROM bookings b
       INNER JOIN packages p ON p.id = b.package_id
       WHERE b.order_code = ?
       LIMIT 1 FOR UPDATE`,
      [orderCode]
    );
    if (rows.length === 0) throw new ApiError(404, 'Booking not found.');

    const booking = rows[0];
    await validateBookingAvailability(
      {
        eventDate,
        serviceType: booking.service_type,
        photographerId: booking.photographer_id,
        excludeBookingId: booking.id,
      },
      conn
    );

    const normalizedStart = eventStartTime.length === 5 ? `${eventStartTime}:00` : eventStartTime;
    await conn.execute(
      `UPDATE bookings SET event_date = ?, event_start_time = ?, event_location = ? WHERE id = ?`,
      [eventDate, normalizedStart, eventLocation.trim(), booking.id]
    );
    await conn.execute(
      `UPDATE booking_events SET event_date = ?, start_time = ?, venue_name = ? WHERE booking_id = ?`,
      [eventDate, normalizedStart, eventLocation.trim(), booking.id]
    );
    if (booking.photographer_id) {
      await conn.execute(
        `UPDATE availability SET date_slot = ? WHERE booking_id = ?`,
        [eventDate, booking.id]
      );
    }

    await conn.execute(
      `INSERT INTO booking_status_history (booking_id, changed_by_user_id, from_status, to_status, note)
       VALUES (?, ?, ?, ?, ?)`,
      [
        booking.id,
        adminUser.id,
        booking.workflow_status,
        booking.workflow_status,
        note?.trim() || `Schedule updated to ${eventDate} at ${eventLocation.trim()}.`,
      ]
    );
  });

  await logActivity({
    actorUserId: adminUser.id,
    action: 'admin.booking_schedule_updated',
    entityType: 'booking',
    entityId: orderCode,
    req,
    metadata: { eventDate, eventStartTime, eventLocation },
  });

  const [bSched] = await query(
    `SELECT b.*, DATE_FORMAT(b.event_date, '%Y-%m-%d') AS event_date_str, p.name AS package_name
     FROM bookings b
     INNER JOIN packages p ON p.id = b.package_id
     WHERE b.order_code = ?
     LIMIT 1`,
    [orderCode]
  );
  if (bSched) {
    await Promise.all([
      emitUserNotification({
        userId: bSched.user_id,
        type: 'booking_rescheduled',
        title: `Schedule Updated (${orderCode})`,
        message: `Updated to ${eventDate} at ${String(eventStartTime).slice(0, 5)} · ${eventLocation}.`,
        actionUrl: '/dashboard',
        category: 'booking',
      }),
      sendBookingLifecycleEmail('booking_reschedule', bSched, {
        note: note?.trim() || 'Schedule details adjusted by studio desk.',
      }),
    ]);
  }
}

export async function reviewAdminCancellation(orderCode, { decision, note = '' }, adminUser, req) {
  if (!['approved', 'rejected'].includes(decision)) {
    throw new ApiError(422, 'Decision must be approved or rejected.');
  }

  await withTransaction(async (conn) => {
    const [rows] = await conn.execute(
      `SELECT id, user_id, workflow_status, cancellation_status FROM bookings WHERE order_code = ? LIMIT 1 FOR UPDATE`,
      [orderCode]
    );
    if (rows.length === 0) throw new ApiError(404, 'Booking not found.');

    const booking = rows[0];
    const nextWorkflow = decision === 'approved' ? 'cancelled' : booking.workflow_status;

    await conn.execute(
      `UPDATE bookings SET cancellation_status = ?, workflow_status = ? WHERE id = ?`,
      [decision, nextWorkflow, booking.id]
    );

    if (decision === 'approved') {
      await conn.execute(`DELETE FROM availability WHERE booking_id = ?`, [booking.id]);
    }

    await conn.execute(
      `INSERT INTO booking_status_history (booking_id, changed_by_user_id, from_status, to_status, note)
       VALUES (?, ?, ?, ?, ?)`,
      [
        booking.id,
        adminUser.id,
        booking.workflow_status,
        nextWorkflow,
        note?.trim() || `Cancellation request ${decision} by admin.`,
      ]
    );
  });

  const [bCancel] = await query(
    `SELECT b.*, DATE_FORMAT(b.event_date, '%Y-%m-%d') AS event_date_str, p.name AS package_name
     FROM bookings b
     INNER JOIN packages p ON p.id = b.package_id
     WHERE b.order_code = ?
     LIMIT 1`,
    [orderCode]
  );

  if (bCancel?.user_id) {
    await emitUserNotification({
      userId: bCancel.user_id,
      type: 'cancellation_reviewed',
      title: `Cancellation Request ${decision.toUpperCase()}`,
      message: `Your cancellation request for ${orderCode} was ${decision}.`,
      actionUrl: '/dashboard',
      category: 'booking',
    });

    if (decision === 'approved') {
      await sendBookingLifecycleEmail('booking_cancellation', bCancel, {
        note: note?.trim() || 'Your cancellation request was approved.',
      });
    }
  }

  await logActivity({
    actorUserId: adminUser.id,
    action: `admin.cancellation_${decision}`,
    entityType: 'booking',
    entityId: orderCode,
    req,
  });
}
