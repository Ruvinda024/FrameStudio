import { Router } from 'express';
import { param } from 'express-validator';
import {
  downloadInvoicePdf,
  fetchInvoiceDetail,
  fetchMyInvoices,
} from '../controllers/invoice.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();

router.use(requireAuth);

router.get('/my', fetchMyInvoices);

router.get(
  '/:invoiceNumber',
  [param('invoiceNumber').trim().isLength({ min: 4, max: 40 })],
  validateRequest,
  fetchInvoiceDetail
);

router.get(
  '/:invoiceNumber/pdf',
  [param('invoiceNumber').trim().isLength({ min: 4, max: 40 })],
  validateRequest,
  downloadInvoicePdf
);

export default router;
