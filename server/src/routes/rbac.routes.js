import { Router } from 'express';
import {
  getAdminOverview,
  getCustomerPortalSummary,
  getPhotographerPortalSummary,
} from '../controllers/rbac.controller.js';
import { ADMIN_FULL_ROLES, ADMIN_STAFF_ROLES, ROLES, requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get(
  '/customer-area',
  requireRole(ROLES.CUSTOMER, ...ADMIN_STAFF_ROLES),
  getCustomerPortalSummary
);

router.get(
  '/photographer-area',
  requireRole(ROLES.PHOTOGRAPHER, ...ADMIN_STAFF_ROLES),
  getPhotographerPortalSummary
);

router.get(
  '/admin-area',
  requireRole(...ADMIN_FULL_ROLES),
  getAdminOverview
);

export default router;
