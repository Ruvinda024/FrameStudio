import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  fetchBookingPayments,
  fetchPaymentConfigStatus,
  handlePayHereNotify,
  initPayHerePayment,
} from '../controllers/payment.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { verifyCsrf } from '../middleware/csrf.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();

router.get('/config-status', fetchPaymentConfigStatus);

// Official PayHere IPN Webhook (server-to-server, verified by MD5 checksum)
router.post('/payhere/notify', handlePayHereNotify);

// Authenticated customer payment endpoints
router.post(
  '/payhere/init',
  requireAuth,
  verifyCsrf,
  [
    body('orderCode').trim().isLength({ min: 4, max: 40 }).withMessage('Valid booking order code is required.'),
    body('paymentMode').optional().isIn(['deposit', 'balance', 'full']).withMessage('Invalid payment mode.'),
  ],
  validateRequest,
  initPayHerePayment
);

router.get(
  '/booking/:orderCode',
  requireAuth,
  [param('orderCode').trim().isLength({ min: 4, max: 40 })],
  validateRequest,
  fetchBookingPayments
);

export default router;
