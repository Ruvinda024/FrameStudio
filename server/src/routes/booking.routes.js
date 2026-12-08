import { Router } from 'express';
import { body, param, query } from 'express-validator';
import {
  createBooking,
  fetchAvailabilityMonth,
  fetchBookingDetail,
  fetchMyBookings,
  previewQuote,
  submitCancellationRequest,
} from '../controllers/booking.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { verifyCsrf } from '../middleware/csrf.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();

// Public read/calculation routes (authoritative DB prices & calendar availability)
router.post(
  '/quote',
  [
    body('packageId').optional().isInt({ min: 1 }),
    body('packageSlug').optional().trim().isSlug(),
    body('addOns').optional().isArray(),
    body('couponCode').optional({ values: 'falsy' }).trim().isLength({ max: 50 }),
  ],
  validateRequest,
  previewQuote
);

router.get(
  '/availability/month',
  [
    query('year').optional().isInt({ min: 2024, max: 2035 }),
    query('month').optional().isInt({ min: 1, max: 12 }),
    query('serviceType').optional().isIn(['all', 'photography', 'videography', 'combo']),
    query('photographerId').optional({ values: 'falsy' }).isInt({ min: 1 }),
  ],
  validateRequest,
  fetchAvailabilityMonth
);

// Authenticated customer booking routes
router.use(requireAuth);

router.get('/my', fetchMyBookings);

router.get(
  '/:orderCode',
  [param('orderCode').trim().isLength({ min: 4, max: 40 })],
  validateRequest,
  fetchBookingDetail
);

router.post(
  '/',
  verifyCsrf,
  [
    body('packageId').optional().isInt({ min: 1 }),
    body('packageSlug').optional().trim().isSlug(),
    body('addOns').optional().isArray(),
    body('couponCode').optional({ values: 'falsy' }).trim().isLength({ max: 50 }),
    body('eventType').trim().isLength({ min: 2, max: 100 }).withMessage('Event type is required.'),
    body('eventDate').trim().isISO8601({ strict: true }).withMessage('Valid event date (YYYY-MM-DD) is required.'),
    body('eventStartTime').trim().matches(/^\d{2}:\d{2}(:\d{2})?$/).withMessage('Valid starting time (HH:MM) is required.'),
    body('eventLocation').trim().isLength({ min: 3, max: 255 }).withMessage('Event location is required.'),
    body('durationHours').optional({ values: 'falsy' }).isFloat({ min: 1, max: 72 }),
    body('guestCount').optional({ values: 'falsy' }).isInt({ min: 1, max: 10000 }),
    body('contactName').trim().isLength({ min: 2, max: 150 }).withMessage('Contact name is required.'),
    body('contactEmail').trim().isEmail().normalizeEmail().withMessage('Valid contact email is required.'),
    body('contactPhone').trim().isLength({ min: 7, max: 40 }).withMessage('Valid contact phone is required.'),
    body('specialRequirements').optional({ values: 'falsy' }).trim().isLength({ max: 3000 }),
    body('acceptTerms').custom((v) => {
      if (v !== true && v !== 'true') throw new Error('You must accept the booking Terms and Conditions.');
      return true;
    }),
  ],
  validateRequest,
  createBooking
);

router.post(
  '/:orderCode/cancel-request',
  verifyCsrf,
  [
    param('orderCode').trim().isLength({ min: 4, max: 40 }),
    body('reason').trim().isLength({ min: 5, max: 1000 }).withMessage('Please provide a reason for your cancellation request.'),
  ],
  validateRequest,
  submitCancellationRequest
);

export default router;
