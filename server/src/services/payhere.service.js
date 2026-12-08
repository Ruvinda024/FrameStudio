import crypto from 'node:crypto';
import { query, withTransaction } from '../config/db.js';
import { env } from '../config/env.js';
import { isStaffRole } from '../middleware/auth.js';
import { ApiError } from '../utils/ApiError.js';
import { sha256 } from '../utils/tokens.js';
import { logActivity } from './auth.service.js';
import { validateBookingAvailability } from './availability.service.js';
import { emitAdminNotification, emitUserNotification } from './notification.service.js';
import { sendAdminAlertEmails, sendPaymentLifecycleEmail } from './mail.service.js';

function isPlaceholderVal(val) {
  if (!val) return true;
  const s = String(val).trim();
  return !s || s.startsWith('your_') || s.startsWith('replace_with_');
}

export function getPayHereConfig() {
  const merchantId = process.env.PAYHERE_MERCHANT_ID || env.payhere.merchantId;
  const merchantSecret = process.env.PAYHERE_MERCHANT_SECRET || env.payhere.merchantSecret;
  const sandbox = process.env.PAYHERE_SANDBOX !== 'false';
  const currency = process.env.PAYHERE_CURRENCY || env.payhere.currency || 'LKR';
  const notifyUrl = process.env.PAYHERE_NOTIFY_URL || env.payhere.notifyUrl;

  return {
    merchantId,
    merchantSecret,
    sandbox,
    currency,
    notifyUrl,
    checkoutUrl: sandbox
      ? 'https://sandbox.payhere.lk/pay/checkout'
      : 'https://www.payhere.lk/pay/checkout',
    isConfigured: !isPlaceholderVal(merchantId) && !isPlaceholderVal(merchantSecret),
  };
}

function md5Upper(input) {
  return crypto.createHash('md5').update(String(input)).digest('hex').toUpperCase();
}

/**
 * Official PayHere Checkout Hash:
 * UPPERCASE(MD5(merchant_id + order_id + amount_formatted + currency + UPPERCASE(MD5(merchant_secret))))
 */
export function generatePayHereCheckoutHash({ merchantId, orderId, amount, currency, merchantSecret }) {
  const amountFormatted = Number(amount).toFixed(2);
  const hashedSecret = md5Upper(merchantSecret);
  return md5Upper(`${merchantId}${orderId}${amountFormatted}${currency}${hashedSecret}`);
}

/**
 * Official PayHere Notify Checksum:
 * UPPERCASE(MD5(merchant_id + order_id + payhere_amount + payhere_currency + status_code + UPPERCASE(MD5(merchant_secret))))
 */
export function verifyPayHereNotifySignature({
  merchantId,
  orderId,
  payhereAmount,
  payhereCurrency,
  statusCode,
  md5sig,
  merchantSecret,
}) {
  if (!md5sig) return false;
  const hashedSecret = md5Upper(merchantSecret);
  const expected = md5Upper(
    `${merchantId}${orderId}${payhereAmount}${payhereCurrency}${statusCode}${hashedSecret}`
  );
  const provided = String(md5sig).trim().toUpperCase();
  const expectedBuf = Buffer.from(expected);
  const providedBuf = Buffer.from(provided);
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

/**
 * Initialize a PayHere Sandbox payment session for a booking deposit or remaining balance.
 */
export async function initializePayHereCheckout(userId, { orderCode, paymentMode = 'deposit' }, req) {
  const cfg = getPayHereConfig();
  if (!cfg.isConfigured) {
    throw new ApiError(
      503,
      'PayHere Sandbox credentials are not configured. Set PAYHERE_MERCHANT_ID and PAYHERE_MERCHANT_SECRET in server/.env.'
    );
  }

  const bookingRows = await query(
    `SELECT
       b.*, DATE_FORMAT(b.event_date, '%Y-%m-%d') AS event_date_str,
       p.name AS package_name, p.service_type,
       pr.full_name AS profile_name, pr.phone AS profile_phone,
       pr.address_line1, pr.city, pr.country,
       u.email AS user_email
     FROM bookings b
     INNER JOIN packages p ON p.id = b.package_id
     INNER JOIN users u ON u.id = b.user_id
     LEFT JOIN profiles pr ON pr.user_id = u.id
     WHERE b.order_code = ?
     LIMIT 1`,
    [orderCode]
  );

  if (bookingRows.length === 0) {
    throw new ApiError(404, 'Booking not found.');
  }

  const booking = bookingRows[0];
  if (Number(booking.user_id) !== Number(userId)) {
    throw new ApiError(403, 'You can only pay for your own booking.');
  }
  if (booking.workflow_status === 'cancelled') {
    throw new ApiError(400, 'Cancelled bookings cannot be paid.');
  }
  if (Number(booking.balance_due) <= 0 || booking.payment_status === 'paid') {
    throw new ApiError(400, 'This booking has already been paid in full.');
  }

  // Re-validate availability right before payment initialization
  await validateBookingAvailability({
    eventDate: booking.event_date_str,
    serviceType: booking.service_type,
    photographerId: booking.photographer_id,
    excludeBookingId: booking.id,
  });

  // Authoritative server-side amount determination
  const remainingDeposit = Math.max(0, Number(booking.deposit_amount_due) - Number(booking.amount_paid));
  let paymentType = paymentMode;
  let chargeAmount;

  if (paymentMode === 'deposit' && remainingDeposit > 0) {
    chargeAmount = remainingDeposit;
    paymentType = 'deposit';
  } else {
    chargeAmount = Number(booking.balance_due);
    paymentType = Number(booking.amount_paid) > 0 ? 'balance' : 'full';
  }

  chargeAmount = Math.round((chargeAmount + Number.EPSILON) * 100) / 100;
  if (chargeAmount <= 0) {
    throw new ApiError(400, 'No payable amount remaining on this booking.');
  }

  const merchantOrderId = `PH-${booking.id}-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const currency = booking.currency || cfg.currency;

  await query(
    `INSERT INTO payments (booking_id, user_id, merchant_order_id, gateway, payment_type, amount, currency, status)
     VALUES (?, ?, ?, 'payhere', ?, ?, ?, 'initiated')`,
    [booking.id, userId, merchantOrderId, paymentType, chargeAmount, currency]
  );

  const hash = generatePayHereCheckoutHash({
    merchantId: cfg.merchantId,
    orderId: merchantOrderId,
    amount: chargeAmount,
    currency,
    merchantSecret: cfg.merchantSecret,
  });

  const fullName = (booking.contact_name || booking.profile_name || 'FrameStudio Client').trim();
  const [firstName, ...restNames] = fullName.split(/\s+/);
  const lastName = restNames.join(' ') || 'Client';

  const fields = {
    merchant_id: cfg.merchantId,
    return_url: `${env.clientUrl}/payments/return?orderCode=${encodeURIComponent(booking.order_code)}&merchantOrderId=${encodeURIComponent(merchantOrderId)}`,
    cancel_url: `${env.clientUrl}/payments/cancel?orderCode=${encodeURIComponent(booking.order_code)}&merchantOrderId=${encodeURIComponent(merchantOrderId)}`,
    notify_url: cfg.notifyUrl,
    order_id: merchantOrderId,
    items: `${booking.package_name} (${paymentType.toUpperCase()})`,
    currency,
    amount: chargeAmount.toFixed(2),
    first_name: firstName,
    last_name: lastName,
    email: booking.contact_email || booking.user_email,
    phone: booking.contact_phone || booking.profile_phone || '+94112849200',
    address: booking.address_line1 || booking.event_location,
    city: booking.city || 'Colombo',
    country: booking.country || 'Sri Lanka',
    hash,
    custom_1: booking.order_code,
    custom_2: paymentType,
  };

  await logActivity({
    actorUserId: userId,
    action: 'payment.payhere_initialized',
    entityType: 'booking',
    entityId: booking.id,
    req,
    metadata: { merchantOrderId, paymentType, amount: chargeAmount, sandbox: cfg.sandbox },
  });

  return {
    checkoutUrl: cfg.checkoutUrl,
    sandbox: cfg.sandbox,
    merchantOrderId,
    bookingOrderCode: booking.order_code,
    paymentType,
    amount: chargeAmount,
    currency,
    fields,
  };
}

/**
 * Idempotent PayHere IPN / notify_url processor.
 * Verifies official MD5 checksum before updating payments, bookings, availability, and invoices.
 */
export async function processPayHereNotify(payload, req = null) {
  const cfg = getPayHereConfig();
  if (!cfg.isConfigured) {
    throw new ApiError(503, 'PayHere credentials are not configured on the server.');
  }

  const {
    merchant_id: merchantId,
    order_id: merchantOrderId,
    payment_id: gatewayPaymentId,
    payhere_amount: payhereAmount,
    payhere_currency: payhereCurrency,
    status_code: statusCodeRaw,
    md5sig,
    method: methodLabel,
  } = payload || {};

  if (!merchantId || !merchantOrderId || !payhereAmount || !payhereCurrency || statusCodeRaw === undefined || !md5sig) {
    throw new ApiError(400, 'Incomplete PayHere notification payload.');
  }

  const statusCode = String(statusCodeRaw);
  const checksumVerified =
    String(merchantId) === String(cfg.merchantId) &&
    verifyPayHereNotifySignature({
      merchantId,
      orderId: merchantOrderId,
      payhereAmount,
      payhereCurrency,
      statusCode,
      md5sig,
      merchantSecret: cfg.merchantSecret,
    });

  const eventKey = sha256(
    `${merchantOrderId}:${gatewayPaymentId || 'none'}:${statusCode}:${payhereAmount}:${payhereCurrency}:${md5sig}`
  );

  if (!checksumVerified) {
    // Log rejected tampered notification without mutating payment/booking state
    await query(
      `INSERT IGNORE INTO payment_events (merchant_order_id, gateway_event_key, status_code, checksum_verified, raw_payload)
       VALUES (?, ?, ?, FALSE, ?)`,
      [merchantOrderId, eventKey, statusCode, JSON.stringify(payload)]
    );
    throw new ApiError(400, 'Invalid PayHere checksum signature.');
  }

  const outcome = await withTransaction(async (conn) => {
    // Idempotency check
    const [existingEvent] = await conn.execute(
      `SELECT id, processed_at FROM payment_events WHERE gateway_event_key = ? LIMIT 1 FOR UPDATE`,
      [eventKey]
    );
    if (existingEvent.length > 0 && existingEvent[0].processed_at) {
      return {
        idempotentReplay: true,
        merchantOrderId,
        statusCode,
      };
    }

    const [payRows] = await conn.execute(
      `SELECT * FROM payments WHERE merchant_order_id = ? LIMIT 1 FOR UPDATE`,
      [merchantOrderId]
    );

    if (payRows.length === 0) {
      throw new ApiError(404, `Payment record for order "${merchantOrderId}" was not found.`);
    }

    const payment = payRows[0];

    // Verify amount & currency match server-initiated record
    if (
      Math.abs(Number(payhereAmount) - Number(payment.amount)) > 0.01 ||
      String(payhereCurrency).toUpperCase() !== String(payment.currency).toUpperCase()
    ) {
      throw new ApiError(400, 'PayHere amount or currency mismatch against server order.');
    }

    const [bookingRows] = await conn.execute(
      `SELECT * FROM bookings WHERE id = ? LIMIT 1 FOR UPDATE`,
      [payment.booking_id]
    );
    const booking = bookingRows[0];

    let mappedStatus = 'pending';
    if (statusCode === '2') mappedStatus = 'succeeded';
    else if (statusCode === '0') mappedStatus = 'pending';
    else if (statusCode === '-1') mappedStatus = 'cancelled';
    else if (statusCode === '-2') mappedStatus = 'failed';
    else if (statusCode === '-3') mappedStatus = 'chargedback';

    // Record verified event
    if (existingEvent.length === 0) {
      await conn.execute(
        `INSERT INTO payment_events
           (payment_id, merchant_order_id, gateway_event_key, status_code, checksum_verified, raw_payload, processed_at)
         VALUES (?, ?, ?, ?, TRUE, ?, NOW())`,
        [payment.id, merchantOrderId, eventKey, statusCode, JSON.stringify(payload)]
      );
    }

    // Prevent double-crediting if payment already succeeded
    if (payment.status === 'succeeded' && mappedStatus === 'succeeded') {
      return {
        idempotentReplay: true,
        merchantOrderId,
        statusCode,
        paymentStatus: 'succeeded',
      };
    }

    const receiptNumber =
      mappedStatus === 'succeeded'
        ? payment.receipt_number || `RCP-${new Date().getUTCFullYear()}-${String(payment.id).padStart(5, '0')}`
        : payment.receipt_number;

    await conn.execute(
      `UPDATE payments
       SET status = ?,
           gateway_payment_id = COALESCE(?, gateway_payment_id),
           method_label = COALESCE(?, method_label),
           receipt_number = ?,
           paid_at = CASE WHEN ? = 'succeeded' AND paid_at IS NULL THEN NOW() ELSE paid_at END
       WHERE id = ?`,
      [
        mappedStatus,
        gatewayPaymentId || null,
        methodLabel || null,
        receiptNumber,
        mappedStatus,
        payment.id,
      ]
    );

    if (mappedStatus === 'succeeded') {
      const nextAmountPaid = Math.round((Number(booking.amount_paid) + Number(payment.amount)) * 100) / 100;
      const nextBalanceDue = Math.max(0, Math.round((Number(booking.total_amount) - nextAmountPaid) * 100) / 100);
      const nextPaymentStatus = nextBalanceDue <= 0 ? 'paid' : 'deposit_paid';
      const nextWorkflowStatus =
        booking.workflow_status === 'pending_payment' ? 'confirmed' : booking.workflow_status;

      await conn.execute(
        `UPDATE bookings
         SET amount_paid = ?,
             balance_due = ?,
             payment_status = ?,
             workflow_status = ?
         WHERE id = ?`,
        [nextAmountPaid, nextBalanceDue, nextPaymentStatus, nextWorkflowStatus, booking.id]
      );

      // Update invoice
      await conn.execute(
        `UPDATE invoices
         SET payment_id = ?,
             amount_paid = ?,
             balance_due = ?,
             payment_status = ?
         WHERE booking_id = ?`,
        [payment.id, nextAmountPaid, nextBalanceDue, nextPaymentStatus, booking.id]
      );

      // Increment coupon usage on first successful payment
      if (booking.coupon_id && Number(booking.amount_paid) === 0) {
        await conn.execute(
          `UPDATE coupons SET used_count = used_count + 1 WHERE id = ?`,
          [booking.coupon_id]
        );
      }

      // Lock photographer availability if already assigned
      if (booking.photographer_id) {
        await conn.execute(
          `INSERT INTO availability (photographer_id, date_slot, time_period, status, booking_id, reason)
           VALUES (?, ?, 'full_day', 'booked', ?, ?)
           ON DUPLICATE KEY UPDATE status = 'booked', booking_id = VALUES(booking_id), reason = VALUES(reason)`,
          [booking.photographer_id, booking.event_date, booking.id, `Confirmed Booking ${booking.order_code}`]
        );
      }

      await conn.execute(
        `INSERT INTO booking_status_history (booking_id, changed_by_user_id, from_status, to_status, note)
         VALUES (?, ?, ?, ?, ?)`,
        [
          booking.id,
          booking.user_id,
          booking.workflow_status,
          nextWorkflowStatus,
          `PayHere payment verified (${receiptNumber}, ${payment.currency} ${Number(payment.amount).toFixed(2)}).`,
        ]
      );
    } else if (mappedStatus === 'failed' || mappedStatus === 'cancelled') {
      await conn.execute(
        `INSERT INTO booking_status_history (booking_id, changed_by_user_id, from_status, to_status, note)
         VALUES (?, ?, ?, ?, ?)`,
        [
          booking.id,
          booking.user_id,
          booking.workflow_status,
          booking.workflow_status,
          `PayHere payment ${mappedStatus} (Order ${merchantOrderId}).`,
        ]
      );
    }

    await logActivity({
      actorUserId: booking.user_id,
      action: `payment.payhere_${mappedStatus}`,
      entityType: 'payment',
      entityId: payment.id,
      req,
      metadata: { merchantOrderId, statusCode, gatewayPaymentId },
    });

    return {
      idempotentReplay: false,
      merchantOrderId,
      statusCode,
      paymentStatus: mappedStatus,
      receiptNumber,
      bookingOrderCode: booking.order_code,
      userId: booking.user_id,
      amount: Number(payment.amount),
      currency: payment.currency,
    };
  });

  if (!outcome.idempotentReplay) {
    const [detailsRows] = await query(
      `SELECT b.contact_email, b.contact_name, b.balance_due, inv.invoice_number
       FROM bookings b
       LEFT JOIN invoices inv ON inv.booking_id = b.id
       WHERE b.order_code = ?
       LIMIT 1`,
      [outcome.bookingOrderCode]
    );
    const bInfo = detailsRows || {};

    if (outcome.paymentStatus === 'succeeded') {
      await Promise.all([
        emitUserNotification({
          userId: outcome.userId,
          type: 'payment_confirmation',
          title: `Booking Confirmed (${outcome.bookingOrderCode})`,
          message: `PayHere payment verified (${outcome.receiptNumber}, ${outcome.currency} ${outcome.amount.toLocaleString()}).`,
          actionUrl: '/dashboard',
          category: 'booking',
        }),
        emitAdminNotification({
          type: 'payment_confirmation',
          title: `Payment Received (${outcome.bookingOrderCode})`,
          message: `${outcome.currency} ${outcome.amount.toLocaleString()} verified via PayHere.`,
          actionUrl: '/admin/bookings',
        }),
        sendPaymentLifecycleEmail('payment_confirmation', {
          to: bInfo.contact_email,
          userId: outcome.userId,
          fullName: bInfo.contact_name,
          orderCode: outcome.bookingOrderCode,
          merchantOrderId: outcome.merchantOrderId,
          receiptNumber: outcome.receiptNumber,
          invoiceNumber: bInfo.invoice_number || '',
          amount: outcome.amount,
          balanceDue: Number(bInfo.balance_due || 0),
          currency: outcome.currency,
          attachInvoicePdf: true,
          idempotencyKey: `pay-success-${outcome.merchantOrderId}`,
        }),
        sendAdminAlertEmails({
          alertTitle: `Payment Verified · ${outcome.bookingOrderCode}`,
          alertBody: `PayHere payment (${outcome.merchantOrderId}) of <strong>${outcome.currency} ${outcome.amount.toLocaleString()}</strong> succeeded. Receipt: ${outcome.receiptNumber}.`,
          ctaPath: '/admin/payments',
          idempotencyPrefix: `pay-admin-${outcome.merchantOrderId}`,
        }),
      ]);
    } else if (outcome.paymentStatus === 'failed' || outcome.paymentStatus === 'cancelled') {
      await Promise.all([
        emitUserNotification({
          userId: outcome.userId,
          type: 'payment_failed',
          title: `Payment ${outcome.paymentStatus.toUpperCase()} (${outcome.bookingOrderCode})`,
          message: `PayHere attempt ${outcome.merchantOrderId} ended as ${outcome.paymentStatus}.`,
          actionUrl: `/checkout/${outcome.bookingOrderCode}`,
          category: 'booking',
        }),
        emitAdminNotification({
          type: 'payment_failed',
          title: `Payment Failed (${outcome.bookingOrderCode})`,
          message: `${outcome.merchantOrderId} marked ${outcome.paymentStatus}.`,
          actionUrl: '/admin/payments',
        }),
        sendPaymentLifecycleEmail('payment_failed', {
          to: bInfo.contact_email,
          userId: outcome.userId,
          fullName: bInfo.contact_name,
          orderCode: outcome.bookingOrderCode,
          merchantOrderId: outcome.merchantOrderId,
          amount: outcome.amount,
          currency: outcome.currency,
          paymentStatus: outcome.paymentStatus,
          idempotencyKey: `pay-fail-${outcome.merchantOrderId}-${outcome.statusCode}`,
        }),
        sendAdminAlertEmails({
          alertTitle: `Payment Failed · ${outcome.bookingOrderCode}`,
          alertBody: `PayHere transaction <strong>${outcome.merchantOrderId}</strong> (${outcome.currency} ${outcome.amount.toLocaleString()}) failed with status ${outcome.paymentStatus}.`,
          ctaPath: '/admin/payments',
          idempotencyPrefix: `pay-fail-admin-${outcome.merchantOrderId}`,
        }),
      ]);
    } else if (outcome.paymentStatus === 'pending') {
      await sendPaymentLifecycleEmail('payment_pending', {
        to: bInfo.contact_email,
        userId: outcome.userId,
        fullName: bInfo.contact_name,
        orderCode: outcome.bookingOrderCode,
        merchantOrderId: outcome.merchantOrderId,
        amount: outcome.amount,
        currency: outcome.currency,
        idempotencyKey: `pay-pending-${outcome.merchantOrderId}`,
      });
    }
  }

  return outcome;
}

export async function getPaymentsForBooking(orderCode, actorUser) {
  const bookingRows = await query(`SELECT id, user_id FROM bookings WHERE order_code = ? LIMIT 1`, [orderCode]);
  if (bookingRows.length === 0) {
    throw new ApiError(404, 'Booking not found.');
  }
  const booking = bookingRows[0];
  if (Number(booking.user_id) !== Number(actorUser.id) && !isStaffRole(actorUser.role)) {
    throw new ApiError(403, 'Unauthorized.');
  }

  const rows = await query(
    `SELECT id, merchant_order_id, gateway, payment_type, gateway_payment_id, amount, currency, status, method_label, receipt_number, paid_at, created_at
     FROM payments
     WHERE booking_id = ?
     ORDER BY created_at DESC`,
    [booking.id]
  );

  return rows.map((p) => ({ ...p, amount: Number(p.amount) }));
}
