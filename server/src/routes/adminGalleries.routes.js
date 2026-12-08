import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  createAdminGallery,
  fetchAdminGalleries,
  fetchAdminGalleryDetail,
  patchAdminGallery,
  sendExpirationReminder,
} from '../controllers/adminGalleries.controller.js';
import { ADMIN_STAFF_ROLES, requireAuth, requireRole } from '../middleware/auth.js';
import { verifyCsrf } from '../middleware/csrf.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();

router.use(requireAuth, requireRole(...ADMIN_STAFF_ROLES));

router.get('/', fetchAdminGalleries);

router.post(
  '/',
  verifyCsrf,
  [
    body('bookingOrderCode').trim().isLength({ min: 4, max: 40 }),
    body('title').optional({ values: 'falsy' }).trim().isLength({ min: 3, max: 200 }),
    body('description').optional({ values: 'falsy' }).trim().isLength({ max: 2000 }),
    body('deliveryDate').optional({ values: 'falsy' }).isISO8601({ strict: true }),
  ],
  validateRequest,
  createAdminGallery
);

router.get(
  '/:slug',
  [param('slug').trim().isLength({ min: 3, max: 160 })],
  validateRequest,
  fetchAdminGalleryDetail
);

router.patch(
  '/:slug',
  verifyCsrf,
  [
    param('slug').trim().isLength({ min: 3, max: 160 }),
    body('title').optional().trim().isLength({ min: 3, max: 200 }),
    body('photographerId').optional({ nullable: true }).isInt({ min: 1 }),
    body('reviewStatus')
      .optional()
      .isIn(['draft', 'submitted_for_review', 'approved', 'changes_requested', 'published', 'archived']),
    body('allowDownloads').optional().isBoolean(),
  ],
  validateRequest,
  patchAdminGallery
);

router.post(
  '/:slug/expiration-reminder',
  verifyCsrf,
  [param('slug').trim().isLength({ min: 3, max: 160 })],
  validateRequest,
  sendExpirationReminder
);

export default router;
