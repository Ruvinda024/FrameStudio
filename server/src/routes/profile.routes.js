import { Router } from 'express';
import { body } from 'express-validator';
import {
  fetchProfile,
  updatePassword,
  updateProfile,
  uploadAvatar,
} from '../controllers/profile.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { verifyCsrf } from '../middleware/csrf.js';
import { avatarUpload } from '../middleware/upload.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();

router.use(requireAuth);

router.get('/', fetchProfile);

router.put(
  '/',
  verifyCsrf,
  [
    body('fullName').trim().isLength({ min: 2, max: 150 }).withMessage('Full name must be 2–150 characters.'),
    body('phone').optional({ values: 'falsy' }).trim().isLength({ max: 40 }).withMessage('Phone number is too long.'),
    body('addressLine1').optional({ values: 'falsy' }).trim().isLength({ max: 255 }),
    body('city').optional({ values: 'falsy' }).trim().isLength({ max: 100 }),
    body('country').optional({ values: 'falsy' }).trim().isLength({ max: 100 }),
    body('preferredContact').optional().isIn(['email', 'phone', 'whatsapp']).withMessage('Invalid contact preference.'),
    body('notes').optional({ values: 'falsy' }).trim().isLength({ max: 1000 }),
  ],
  validateRequest,
  updateProfile
);

router.post(
  '/avatar',
  verifyCsrf,
  avatarUpload.single('avatar'),
  uploadAvatar
);

router.put(
  '/password',
  verifyCsrf,
  [
    body('currentPassword').optional({ values: 'falsy' }).isString(),
    body('newPassword')
      .isLength({ min: 8, max: 128 })
      .withMessage('New password must be between 8 and 128 characters.')
      .matches(/[A-Z]/)
      .withMessage('New password must include at least one uppercase letter.')
      .matches(/[a-z]/)
      .withMessage('New password must include at least one lowercase letter.')
      .matches(/[0-9]/)
      .withMessage('New password must include at least one number.'),
    body('confirmPassword').custom((val, { req }) => {
      if (val !== req.body.newPassword) {
        throw new Error('Passwords do not match.');
      }
      return true;
    }),
  ],
  validateRequest,
  updatePassword
);

export default router;
