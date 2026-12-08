import { Router } from 'express';
import { query } from 'express-validator';
import {
  exportAnalyticsCsv,
  exportAnalyticsPdf,
  fetchAdminAnalytics,
} from '../controllers/adminAnalytics.controller.js';
import { ADMIN_FULL_ROLES, requireAuth, requireRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();

router.use(requireAuth, requireRole(...ADMIN_FULL_ROLES));

const rangeValidation = [
  query('startDate').optional({ values: 'falsy' }).isISO8601({ strict: true }),
  query('endDate').optional({ values: 'falsy' }).isISO8601({ strict: true }),
];

router.get('/', rangeValidation, validateRequest, fetchAdminAnalytics);
router.get('/export/csv', rangeValidation, validateRequest, exportAnalyticsCsv);
router.get('/export/pdf', rangeValidation, validateRequest, exportAnalyticsPdf);

export default router;
