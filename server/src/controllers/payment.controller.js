import {
  getPayHereConfig,
  getPaymentsForBooking,
  initializePayHereCheckout,
  processPayHereNotify,
} from '../services/payhere.service.js';

export function fetchPaymentConfigStatus(_req, res) {
  const cfg = getPayHereConfig();
  res.json({
    success: true,
    data: {
      payhereConfigured: cfg.isConfigured,
      sandbox: cfg.sandbox,
      currency: cfg.currency,
    },
  });
}

export async function initPayHerePayment(req, res, next) {
  try {
    const session = await initializePayHereCheckout(req.user.id, req.body, req);
    res.status(201).json({
      success: true,
      message: 'PayHere checkout session initialized.',
      data: session,
    });
  } catch (error) {
    next(error);
  }
}

export async function handlePayHereNotify(req, res, next) {
  try {
    const result = await processPayHereNotify(req.body, req);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function fetchBookingPayments(req, res, next) {
  try {
    const payments = await getPaymentsForBooking(req.params.orderCode, req.user);
    res.json({ success: true, data: payments });
  } catch (error) {
    next(error);
  }
}
