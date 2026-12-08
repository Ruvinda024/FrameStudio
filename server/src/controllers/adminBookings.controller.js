import {
  assignAdminPhotographer,
  listActivePhotographersForAdmin,
  listAdminBookings,
  reviewAdminCancellation,
  updateAdminBookingSchedule,
  updateAdminBookingStatus,
} from '../services/adminBookings.service.js';
import { getBookingDetailsByOrderCode } from '../services/booking.service.js';

export async function fetchAdminBookings(req, res, next) {
  try {
    const bookings = await listAdminBookings({
      search: req.query.search || '',
      workflowStatus: req.query.workflowStatus || 'all',
      paymentStatus: req.query.paymentStatus || 'all',
    });
    res.json({ success: true, data: bookings });
  } catch (error) {
    next(error);
  }
}

export async function fetchAdminPhotographers(_req, res, next) {
  try {
    const photographers = await listActivePhotographersForAdmin();
    res.json({ success: true, data: photographers });
  } catch (error) {
    next(error);
  }
}

export async function fetchAdminBookingDetail(req, res, next) {
  try {
    const detail = await getBookingDetailsByOrderCode(req.params.orderCode, req.user);
    res.json({ success: true, data: detail });
  } catch (error) {
    next(error);
  }
}

export async function patchAdminBookingStatus(req, res, next) {
  try {
    await updateAdminBookingStatus(req.params.orderCode, req.body, req.user, req);
    const updated = await getBookingDetailsByOrderCode(req.params.orderCode, req.user);
    res.json({ success: true, message: 'Booking status updated.', data: updated });
  } catch (error) {
    next(error);
  }
}

export async function patchAdminAssignPhotographer(req, res, next) {
  try {
    await assignAdminPhotographer(req.params.orderCode, req.body, req.user, req);
    const updated = await getBookingDetailsByOrderCode(req.params.orderCode, req.user);
    res.json({ success: true, message: 'Photographer assigned successfully.', data: updated });
  } catch (error) {
    next(error);
  }
}

export async function patchAdminSchedule(req, res, next) {
  try {
    await updateAdminBookingSchedule(req.params.orderCode, req.body, req.user, req);
    const updated = await getBookingDetailsByOrderCode(req.params.orderCode, req.user);
    res.json({ success: true, message: 'Event schedule updated.', data: updated });
  } catch (error) {
    next(error);
  }
}

export async function patchAdminCancellation(req, res, next) {
  try {
    await reviewAdminCancellation(req.params.orderCode, req.body, req.user, req);
    const updated = await getBookingDetailsByOrderCode(req.params.orderCode, req.user);
    res.json({ success: true, message: 'Cancellation request processed.', data: updated });
  } catch (error) {
    next(error);
  }
}
