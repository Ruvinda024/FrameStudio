import crypto from 'node:crypto';
import { query, withTransaction } from '../config/db.js';
import { isStaffRole } from '../middleware/auth.js';
import { ApiError } from '../utils/ApiError.js';
import { logActivity } from './auth.service.js';
import { validateBookingAvailability } from './availability.service.js';
import { emitAdminNotification, emitUserNotification } from './notification.service.js';
import { sendAdminAlertEmails, sendBookingLifecycleEmail } from './mail.service.js';
import { calculateBookingQuote } from './pricing.service.js';

function generateOrderCode() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `FS-${datePart}-${randPart}`;
}

export async function generateInvoiceNumber(conn) {
  const year = new Date().getUTCFullYear();
  const [rows] = await conn.execute(`SELECT COALESCE(MAX(id), 0) + 1 AS nextId FROM invoices`);
  const nextSeq = String(rows[0].nextId).padStart(5, '0');
  return `INV-${year}-${nextSeq}`;
}

function addHoursToTime(startTime, durationHours) {
  const [hStr, mStr] = String(startTime).split(':');
  const startMinutes = Number(hStr || 0) * 60 + Number(mStr || 0);
  const endMinutes = (startMinutes + Math.round(Number(durationHours || 4) * 60)) % (24 * 60);
  const hh = String(Math.floor(endMinutes / 60)).padStart(2, '0');
  const mm = String(endMinutes % 60).padStart(2, '0');
  return `${hh}:${mm}:00`;
}

export async function createCustomerBooking(userId, payload, req) {
  const {
    packageId,
    packageSlug,
    addOns = [],
    couponCode = null,
    eventType,
    eventDate,
    eventStartTime,
    eventLocation,
    durationHours,
    guestCount,
    contactName,
    contactEmail,
    contactPhone,
    specialRequirements,
    acceptTerms,
  } = payload;

  if (!acceptTerms) {
    throw new ApiError(422, 'Please accept the booking Terms and Conditions to proceed.');
  }

  const created = await withTransaction(async (conn) => {
    const quote = await calculateBookingQuote({ packageId, packageSlug, addOns, couponCode }, conn);

    await validateBookingAvailability(
      {
        eventDate,
        serviceType: quote.package.serviceType,
      },
      conn
    );

    const normalizedStart = eventStartTime.length === 5 ? `${eventStartTime}:00` : eventStartTime;
    const effectiveDuration = Number(durationHours || quote.package.durationHours || 4);
    const computedEnd = addHoursToTime(normalizedStart, effectiveDuration);
    const orderCode = generateOrderCode();

    const [bookingRes] = await conn.execute(
      `INSERT INTO bookings (
         order_code, user_id, package_id, coupon_id,
         event_type, event_date, event_start_time, event_end_time, duration_hours,
         event_location, guest_count, contact_name, contact_email, contact_phone,
         special_requirements, package_subtotal, addons_subtotal, discount_amount,
         tax_amount, total_amount, deposit_amount_due, amount_paid, balance_due,
         currency, payment_status, workflow_status, terms_accepted_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0.00, ?, ?, 'unpaid', 'pending_payment', NOW())`,
      [
        orderCode,
        userId,
        quote.package.id,
        quote.coupon?.id || null,
        eventType.trim(),
        eventDate,
        normalizedStart,
        computedEnd,
        effectiveDuration,
        eventLocation.trim(),
        guestCount ? Number(guestCount) : null,
        contactName.trim(),
        contactEmail.trim().toLowerCase(),
        contactPhone.trim(),
        specialRequirements ? specialRequirements.trim() : null,
        quote.packageSubtotal,
        quote.addonsSubtotal,
        quote.discountAmount,
        quote.taxAmount,
        quote.totalAmount,
        quote.depositAmountDue,
        quote.totalAmount,
        quote.currency,
      ]
    );

    const bookingId = bookingRes.insertId;

    // 1. Booking line items (package + add-ons)
    await conn.execute(
      `INSERT INTO booking_items (booking_id, item_type, add_on_id, item_name, unit_price, quantity, line_total)
       VALUES (?, 'package', NULL, ?, ?, 1, ?)`,
      [bookingId, quote.package.name, quote.packageSubtotal, quote.packageSubtotal]
    );

    for (const addOn of quote.addOns) {
      await conn.execute(
        `INSERT INTO booking_items (booking_id, item_type, add_on_id, item_name, unit_price, quantity, line_total)
         VALUES (?, 'add_on', ?, ?, ?, ?, ?)`,
        [bookingId, addOn.id, addOn.name, addOn.unitPrice, addOn.quantity, addOn.lineTotal]
      );

      await conn.execute(
        `INSERT INTO booking_addons (booking_id, add_on_id, addon_name, unit_price, quantity, line_total)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [bookingId, addOn.id, addOn.name, addOn.unitPrice, addOn.quantity, addOn.lineTotal]
      );
    }

    // 2. Booking event schedule row
    await conn.execute(
      `INSERT INTO booking_events (booking_id, event_title, event_date, start_time, end_time, venue_name, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        bookingId,
        `${eventType.trim()} — ${quote.package.name}`,
        eventDate,
        normalizedStart,
        computedEnd,
        eventLocation.trim(),
        specialRequirements ? specialRequirements.trim() : null,
      ]
    );

    // 3. Status history
    await conn.execute(
      `INSERT INTO booking_status_history (booking_id, changed_by_user_id, from_status, to_status, note)
       VALUES (?, ?, NULL, 'pending_payment', 'Booking order created by customer; awaiting deposit payment.')`,
      [bookingId, userId]
    );

    // 4. Initial Invoice
    const invoiceNumber = await generateInvoiceNumber(conn);
    const snapshot = {
      orderCode,
      packageName: quote.package.name,
      addOns: quote.addOns,
      coupon: quote.coupon,
      customer: {
        name: contactName.trim(),
        email: contactEmail.trim().toLowerCase(),
        phone: contactPhone.trim(),
      },
      event: {
        type: eventType.trim(),
        date: eventDate,
        startTime: normalizedStart,
        durationHours: effectiveDuration,
        location: eventLocation.trim(),
      },
    };

    await conn.execute(
      `INSERT INTO invoices (
         invoice_number, booking_id, user_id, subtotal, discount_amount, tax_amount,
         total_amount, amount_paid, balance_due, currency, payment_status, snapshot_json
       ) VALUES (?, ?, ?, ?, ?, ?, ?, 0.00, ?, ?, 'unpaid', ?)`,
      [
        invoiceNumber,
        bookingId,
        userId,
        quote.subtotal,
        quote.discountAmount,
        quote.taxAmount,
        quote.totalAmount,
        quote.totalAmount,
        quote.currency,
        JSON.stringify(snapshot),
      ]
    );

    // 5. Notification for customer
    await conn.execute(
      `INSERT INTO notifications (user_id, type, title, message, action_url)
       VALUES (?, 'booking_created', ?, ?, ?)`,
      [
        userId,
        `Booking ${orderCode} Created`,
        `Complete your ${quote.depositPercentage}% deposit via PayHere to confirm ${eventDate}.`,
        `/checkout/${orderCode}`,
      ]
    );

    return { bookingId, orderCode, invoiceNumber, userId, eventDate };
  });

  await Promise.all([
    logActivity({
      actorUserId: userId,
      action: 'booking.created',
      entityType: 'booking',
      entityId: created.bookingId,
      req,
      metadata: { orderCode: created.orderCode, invoiceNumber: created.invoiceNumber },
    }),
    emitAdminNotification({
      type: 'new_booking',
      title: `New Booking ${created.orderCode}`,
      message: `Customer ${contactName.trim()} created a booking for ${created.eventDate}.`,
      actionUrl: '/admin/bookings',
    }),
    emitUserNotification({
      userId,
      type: 'booking_created_rt',
      title: `Booking ${created.orderCode} Created`,
      message: `Complete your deposit via PayHere to confirm ${created.eventDate}.`,
      actionUrl: `/checkout/${created.orderCode}`,
      category: 'booking',
    }),
  ]);

  const bookingDetail = await getBookingDetailsByOrderCode(created.orderCode, {
    id: userId,
    role: 'customer',
  });

  await Promise.all([
    sendBookingLifecycleEmail(
      'booking_received',
      bookingDetail,
      {},
      {
        idempotencyKey: `booking-recv-${created.orderCode}`,
        ctaUrl: `${process.env.CLIENT_URL || 'http://localhost:5173'}/checkout/${created.orderCode}`,
      }
    ),
    sendAdminAlertEmails({
      alertTitle: `New Booking Request · ${created.orderCode}`,
      alertBody: `Client <strong>${contactName.trim()}</strong> reserved <strong>${bookingDetail.package_name}</strong> for ${created.eventDate}. Total contract: ${bookingDetail.currency} ${Number(bookingDetail.total_amount).toLocaleString()}.`,
      ctaPath: '/admin/bookings',
      idempotencyPrefix: `admin-new-booking-${created.orderCode}`,
    }),
  ]);

  return bookingDetail;
}

export async function getCustomerDashboardData(userId) {
  const rows = await query(
    `SELECT
       b.id, b.order_code, b.event_type,
       DATE_FORMAT(b.event_date, '%Y-%m-%d') AS event_date,
       b.event_start_time, b.event_end_time, b.duration_hours,
       b.event_location, b.total_amount, b.deposit_amount_due,
       b.amount_paid, b.balance_due, b.currency,
       b.payment_status, b.workflow_status, b.cancellation_status, b.created_at,
       p.name AS package_name, p.slug AS package_slug, p.cover_image_url,
       ph.display_name AS photographer_name,
       inv.invoice_number
     FROM bookings b
     INNER JOIN packages p ON p.id = b.package_id
     LEFT JOIN photographers ph ON ph.id = b.photographer_id
     LEFT JOIN invoices inv ON inv.booking_id = b.id
     WHERE b.user_id = ?
     ORDER BY b.created_at DESC`,
    [userId]
  );

  const bookings = rows.map((r) => ({
    ...r,
    duration_hours: Number(r.duration_hours),
    total_amount: Number(r.total_amount),
    deposit_amount_due: Number(r.deposit_amount_due),
    amount_paid: Number(r.amount_paid),
    balance_due: Number(r.balance_due),
  }));

  const todayStr = new Date().toISOString().split('T')[0];

  const stats = {
    total: bookings.length,
    pending: bookings.filter((b) => b.workflow_status === 'pending_payment').length,
    confirmed: bookings.filter((b) =>
      ['confirmed', 'photographer_assigned', 'editing'].includes(b.workflow_status)
    ).length,
    completed: bookings.filter((b) =>
      ['event_completed', 'gallery_delivered'].includes(b.workflow_status)
    ).length,
    cancelled: bookings.filter((b) => b.workflow_status === 'cancelled').length,
  };

  const upcomingEvents = bookings
    .filter((b) => b.event_date >= todayStr && b.workflow_status !== 'cancelled')
    .sort((a, b) => a.event_date.localeCompare(b.event_date));

  return {
    stats,
    upcomingEvents,
    bookings,
  };
}

export async function getBookingDetailsByOrderCode(orderCode, actorUser) {
  const rows = await query(
    `SELECT
       b.*,
       DATE_FORMAT(b.event_date, '%Y-%m-%d') AS event_date_str,
       p.name AS package_name, p.slug AS package_slug, p.service_type,
       p.category AS package_category, p.deposit_percentage, p.cover_image_url,
       ph.display_name AS photographer_name, ph.title AS photographer_title, ph.portrait_url AS photographer_portrait,
       c.code AS coupon_code,
       inv.invoice_number, inv.issued_at AS invoice_issued_at
     FROM bookings b
     INNER JOIN packages p ON p.id = b.package_id
     LEFT JOIN photographers ph ON ph.id = b.photographer_id
     LEFT JOIN coupons c ON c.id = b.coupon_id
     LEFT JOIN invoices inv ON inv.booking_id = b.id
     WHERE b.order_code = ?
     LIMIT 1`,
    [orderCode]
  );

  if (rows.length === 0) {
    throw new ApiError(404, `Booking "${orderCode}" was not found.`);
  }

  const booking = rows[0];
  if (Number(booking.user_id) !== Number(actorUser.id) && !isStaffRole(actorUser.role)) {
    throw new ApiError(403, 'You do not have permission to view this booking.');
  }

  const [items, addons, events, history, payments] = await Promise.all([
    query(`SELECT id, item_type, item_name, unit_price, quantity, line_total FROM booking_items WHERE booking_id = ?`, [booking.id]),
    query(`SELECT id, add_on_id, addon_name, unit_price, quantity, line_total FROM booking_addons WHERE booking_id = ?`, [booking.id]),
    query(`SELECT id, event_title, DATE_FORMAT(event_date, '%Y-%m-%d') AS event_date, start_time, end_time, venue_name, notes FROM booking_events WHERE booking_id = ?`, [booking.id]),
    query(
      `SELECT h.id, h.from_status, h.to_status, h.note, h.created_at, pr.full_name AS actor_name
       FROM booking_status_history h
       LEFT JOIN profiles pr ON pr.user_id = h.changed_by_user_id
       WHERE h.booking_id = ?
       ORDER BY h.created_at ASC, h.id ASC`,
      [booking.id]
    ),
    query(
      `SELECT id, merchant_order_id, gateway, payment_type, gateway_payment_id, amount, currency, status, method_label, receipt_number, paid_at, created_at
       FROM payments
       WHERE booking_id = ?
       ORDER BY created_at DESC`,
      [booking.id]
    ),
  ]);

  return {
    ...booking,
    event_date: booking.event_date_str,
    duration_hours: Number(booking.duration_hours),
    package_subtotal: Number(booking.package_subtotal),
    addons_subtotal: Number(booking.addons_subtotal),
    discount_amount: Number(booking.discount_amount),
    tax_amount: Number(booking.tax_amount),
    total_amount: Number(booking.total_amount),
    deposit_amount_due: Number(booking.deposit_amount_due),
    amount_paid: Number(booking.amount_paid),
    balance_due: Number(booking.balance_due),
    deposit_percentage: Number(booking.deposit_percentage),
    items: items.map((i) => ({ ...i, unit_price: Number(i.unit_price), line_total: Number(i.line_total) })),
    addons: addons.map((a) => ({ ...a, unit_price: Number(a.unit_price), line_total: Number(a.line_total) })),
    events,
    history,
    payments: payments.map((p) => ({ ...p, amount: Number(p.amount) })),
  };
}

export async function requestBookingCancellation(orderCode, userId, reason, req) {
  const rows = await query(
    `SELECT id, user_id, workflow_status, cancellation_status FROM bookings WHERE order_code = ? LIMIT 1`,
    [orderCode]
  );

  if (rows.length === 0) {
    throw new ApiError(404, 'Booking not found.');
  }

  const booking = rows[0];
  if (Number(booking.user_id) !== Number(userId)) {
    throw new ApiError(403, 'You can only request cancellation for your own bookings.');
  }

  if (booking.workflow_status === 'cancelled') {
    throw new ApiError(400, 'This booking is already cancelled.');
  }

  if (booking.cancellation_status === 'requested') {
    throw new ApiError(400, 'A cancellation request for this booking is already under review.');
  }

  await withTransaction(async (conn) => {
    await conn.execute(
      `UPDATE bookings
       SET cancellation_status = 'requested',
           cancellation_reason = ?,
           cancellation_requested_at = NOW()
       WHERE id = ?`,
      [reason.trim(), booking.id]
    );

    await conn.execute(
      `INSERT INTO booking_status_history (booking_id, changed_by_user_id, from_status, to_status, note)
       VALUES (?, ?, ?, ?, ?)`,
      [
        booking.id,
        userId,
        booking.workflow_status,
        booking.workflow_status,
        `Customer requested cancellation: ${reason.trim().slice(0, 180)}`,
      ]
    );
  });

  await Promise.all([
    logActivity({
      actorUserId: userId,
      action: 'booking.cancellation_requested',
      entityType: 'booking',
      entityId: booking.id,
      req,
      metadata: { orderCode },
    }),
    emitAdminNotification({
      type: 'cancellation_requested',
      title: `Cancellation Requested (${orderCode})`,
      message: `Client requested cancellation: ${reason.trim().slice(0, 140)}`,
      actionUrl: '/admin/bookings',
    }),
    sendAdminAlertEmails({
      alertTitle: `Cancellation Request · ${orderCode}`,
      alertBody: `A customer submitted a cancellation request for booking <strong>${orderCode}</strong>.<br />Reason: ${reason.trim()}`,
      ctaPath: '/admin/bookings',
      idempotencyPrefix: `admin-cancel-req-${orderCode}`,
    }),
  ]);

  return getBookingDetailsByOrderCode(orderCode, { id: userId, role: 'customer' });
}
