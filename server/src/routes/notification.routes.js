import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  fetchNotificationPreferences,
  fetchNotifications,
  readAllNotifications,
  readNotification,
  saveNotificationPreferences,
} from '../controllers/notification.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { verifyCsrf } from '../middleware/csrf.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();

router.use(requireAuth);

router.get('/', fetchNotifications);
router.patch('/read-all', verifyCsrf, readAllNotifications);
router.patch(
  '/:id/read',
  verifyCsrf,
  [param('id').isInt({ min: 1 })],
  validateRequest,
  readNotification
);
router.get('/preferences', fetchNotificationPreferences);
router.put(
  '/preferences',
  verifyCsrf,
  [
    body('emailEnabled').isBoolean(),
    body('realtimeEnabled').isBoolean(),
    body('bookingUpdates').isBoolean(),
    body('bookingReminders').optional().isBoolean(),
    body('galleryUpdates').isBoolean(),
    body('expirationReminders').isBoolean(),
    body('marketingEmails').optional().isBoolean(),
    body('promotionalOffers').optional().isBoolean(),
  ],
  validateRequest,
  saveNotificationPreferences
);

export default router;
