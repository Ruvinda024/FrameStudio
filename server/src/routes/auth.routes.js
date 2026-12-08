import { Router } from 'express';
import { body, query } from 'express-validator';
import {
  forgotPassword,
  getCsrfToken,
  getMe,
  googleSignIn,
  login,
  logout,
  refresh,
  register,
  resendVerification,
  resetPassword,
  verifyEmail,
} from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { verifyCsrf } from '../middleware/csrf.js';
import { authStrictLimiter, tokenActionLimiter } from '../middleware/rateLimiter.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();

const passwordPolicy = body('password')
  .isLength({ min: 8, max: 128 })
  .withMessage('Password must be between 8 and 128 characters.')
  .matches(/[A-Z]/)
  .withMessage('Password must include at least one uppercase letter.')
  .matches(/[a-z]/)
  .withMessage('Password must include at least one lowercase letter.')
  .matches(/[0-9]/)
  .withMessage('Password must include at least one number.');

router.get('/csrf-token', getCsrfToken);

router.post(
  '/register',
  authStrictLimiter,
  [
    body('fullName').trim().isLength({ min: 2, max: 150 }).withMessage('Full name is required (2–150 characters).'),
    body('email').trim().isEmail().normalizeEmail().withMessage('Please provide a valid email address.'),
    body('phone').trim().isLength({ min: 7, max: 40 }).withMessage('Please provide a valid phone number.'),
    passwordPolicy,
    body('confirmPassword').custom((val, { req }) => {
      if (val !== req.body.password) {
        throw new Error('Passwords do not match.');
      }
      return true;
    }),
    body('acceptTerms').custom((val) => {
      if (val !== true && val !== 'true') {
        throw new Error('You must accept the Terms and Conditions.');
      }
      return true;
    }),
  ],
  validateRequest,
  register
);

router.post(
  '/login',
  authStrictLimiter,
  [
    body('email').trim().isEmail().normalizeEmail().withMessage('Please enter a valid email address.'),
    body('password').notEmpty().withMessage('Password is required.'),
    body('rememberMe').optional().isBoolean(),
  ],
  validateRequest,
  login
);

router.post(
  '/google',
  authStrictLimiter,
  [
    body('credential').trim().isLength({ min: 20 }).withMessage('Valid Google ID credential is required.'),
    body('rememberMe').optional().isBoolean(),
  ],
  validateRequest,
  googleSignIn
);

router.post('/refresh', refresh);

router.post('/logout', verifyCsrf, logout);

router.get('/me', requireAuth, getMe);

router.get(
  '/verify-email',
  tokenActionLimiter,
  [query('token').trim().isLength({ min: 20, max: 255 }).withMessage('Verification token is invalid.')],
  validateRequest,
  verifyEmail
);

router.post(
  '/verify-email',
  tokenActionLimiter,
  [body('token').trim().isLength({ min: 20, max: 255 }).withMessage('Verification token is invalid.')],
  validateRequest,
  verifyEmail
);

router.post(
  '/resend-verification',
  authStrictLimiter,
  [
    body('email').optional({ values: 'falsy' }).trim().isEmail().normalizeEmail().withMessage('Please provide a valid email address.'),
  ],
  validateRequest,
  (req, res, next) => {
    // Allow authenticated user resend (CSRF protected) or public resend by email
    if (req.cookies?.fs_access_token) {
      return requireAuth(req, res, (authErr) => {
        if (authErr) return next(authErr);
        return verifyCsrf(req, res, (csrfErr) => {
          if (csrfErr) return next(csrfErr);
          return resendVerification(req, res, next);
        });
      });
    }
    return resendVerification(req, res, next);
  }
);

router.post(
  '/forgot-password',
  authStrictLimiter,
  [body('email').trim().isEmail().normalizeEmail().withMessage('Please enter a valid email address.')],
  validateRequest,
  forgotPassword
);

router.post(
  '/reset-password',
  tokenActionLimiter,
  [
    body('token').trim().isLength({ min: 20, max: 255 }).withMessage('Reset token is invalid.'),
    passwordPolicy,
    body('confirmPassword').custom((val, { req }) => {
      if (val !== req.body.password) {
        throw new Error('Passwords do not match.');
      }
      return true;
    }),
  ],
  validateRequest,
  resetPassword
);

export default router;
