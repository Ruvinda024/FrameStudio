import { getMonthlyCalendar } from '../services/availability.service.js';
import {
  createCustomerBooking,
  getBookingDetailsByOrderCode,
  getCustomerDashboardData,
  requestBookingCancellation,
} from '../services/booking.service.js';
import { calculateBookingQuote } from '../services/pricing.service.js';

export async function previewQuote(req, res, next) {
  try {
    const quote = await calculateBookingQuote(req.body);
    res.json({ success: true, data: quote });
  } catch (error) {
    next(error);
  }
}

export async function fetchAvailabilityMonth(req, res, next) {
  try {
    const now = new Date();
    const year = Number(req.query.year) || now.getUTCFullYear();
    const month = Number(req.query.month) || now.getUTCMonth() + 1;
    const serviceType = req.query.serviceType || 'all';
    const photographerId = req.query.photographerId || null;

    const calendar = await getMonthlyCalendar({ year, month, serviceType, photographerId });
    res.json({ success: true, data: calendar });
  } catch (error) {
    next(error);
  }
}

export async function createBooking(req, res, next) {
  try {
    const booking = await createCustomerBooking(req.user.id, req.body, req);
    res.status(201).json({
      success: true,
      message: `Booking ${booking.order_code} created. Proceed to PayHere checkout to confirm your date.`,
      data: booking,
    });
  } catch (error) {
    next(error);
  }
}

export async function fetchMyBookings(req, res, next) {
  try {
    const data = await getCustomerDashboardData(req.user.id);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function fetchBookingDetail(req, res, next) {
  try {
    const booking = await getBookingDetailsByOrderCode(req.params.orderCode, req.user);
    res.json({ success: true, data: booking });
  } catch (error) {
    next(error);
  }
}

export async function submitCancellationRequest(req, res, next) {
  try {
    const updated = await requestBookingCancellation(
      req.params.orderCode,
      req.user.id,
      req.body.reason,
      req
    );
    res.json({
      success: true,
      message: 'Your cancellation request has been submitted for studio review.',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}
