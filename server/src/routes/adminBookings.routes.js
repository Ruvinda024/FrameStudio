import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  fetchAdminBookingDetail,
  fetchAdminBookings,
  fetchAdminPhotographers,
  patchAdminAssignPhotographer,
  patchAdminBookingStatus,
  patchAdminCancellation,
  patchAdminSchedule,
} from '../controllers/adminBookings.controller.js';
import { ADMIN_STAFF_ROLES, requireAuth, requireRole } from '../middleware/auth.js';
import { verifyCsrf } from '../middleware/csrf.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();

router.use(requireAuth, requireRole(...ADMIN_STAFF_ROLES));

router.get('/', fetchAdminBookings);
router.get('/photographers', fetchAdminPhotographers);

router.get(
  '/:orderCode',
  [param('orderCode').trim().isLength({ min: 4, max: 40 })],
  validateRequest,
  fetchAdminBookingDetail
);

router.patch(
  '/:orderCode/status',
  verifyCsrf,
  [
    param('orderCode').trim().isLength({ min: 4, max: 40 }),
    body('workflowStatus').isIn([
      'pending_payment',
      'confirmed',
      'photographer_assigned',
      'event_completed',
      'editing',
      'gallery_delivered',
      'cancelled',
    ]),
    body('note').optional({ values: 'falsy' }).trim().isLength({ max: 255 }),
  ],
  validateRequest,
  patchAdminBookingStatus
);

router.patch(
  '/:orderCode/assign-photographer',
  verifyCsrf,
  [
    param('orderCode').trim().isLength({ min: 4, max: 40 }),
    body('photographerId').isInt({ min: 1 }).withMessage('Valid photographerId is required.'),
    body('note').optional({ values: 'falsy' }).trim().isLength({ max: 255 }),
  ],
  validateRequest,
  patchAdminAssignPhotographer
);

router.patch(
  '/:orderCode/schedule',
  verifyCsrf,
  [
    param('orderCode').trim().isLength({ min: 4, max: 40 }),
    body('eventDate').trim().isISO8601({ strict: true }).withMessage('Valid event date is required.'),
    body('eventStartTime').trim().matches(/^\d{2}:\d{2}(:\d{2})?$/).withMessage('Valid start time is required.'),
    body('eventLocation').trim().isLength({ min: 3, max: 255 }).withMessage('Location is required.'),
    body('note').optional({ values: 'falsy' }).trim().isLength({ max: 255 }),
  ],
  validateRequest,
  patchAdminSchedule
);

router.patch(
  '/:orderCode/cancellation',
  verifyCsrf,
  [
    param('orderCode').trim().isLength({ min: 4, max: 40 }),
    body('decision').isIn(['approved', 'rejected']).withMessage('Decision must be approved or rejected.'),
    body('note').optional({ values: 'falsy' }).trim().isLength({ max: 255 }),
  ],
  validateRequest,
  patchAdminCancellation
);

export default router;
