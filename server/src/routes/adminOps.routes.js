import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  deleteAvailabilityBlockAdmin,
  deletePackageAdmin,
  fetchAvailabilityAdmin,
  fetchCouponsAdmin,
  fetchCustomerDetail,
  fetchCustomers,
  fetchInquiriesAdmin,
  fetchOverview,
  fetchPackagesAdmin,
  fetchPaymentsAdmin,
  fetchPhotographersAdmin,
  fetchReviewsAdmin,
  fetchSettingsAdmin,
  fetchStaffAdmin,
  fetchAuditLogsAdmin,
  patchCouponAdmin,
  patchCustomer,
  patchInquiryAdmin,
  patchPackageAdmin,
  patchPhotographerAdmin,
  patchRefundRequestAdmin,
  patchReviewAdmin,
  patchStaffRoleAdmin,
  postAvailabilityBlockAdmin,
  postCouponAdmin,
  postPackageAdmin,
  postPhotographerAdmin,
  postRefundRequestAdmin,
  putSettingsAdmin,
  uploadPackageCover,
} from '../controllers/adminOps.controller.js';
import { ADMIN_FULL_ROLES, ADMIN_STAFF_ROLES, requireAuth, requireRole } from '../middleware/auth.js';
import { verifyCsrf } from '../middleware/csrf.js';
import { validateRequest } from '../middleware/validate.js';
import { packageCoverUpload } from '../services/adminCatalog.service.js';

const router = Router();

router.use(requireAuth);

// Staff Operational Routes (Manager, Admin, Super Admin)
router.get('/overview', requireRole(...ADMIN_STAFF_ROLES), fetchOverview);

router.get('/availability', requireRole(...ADMIN_STAFF_ROLES), fetchAvailabilityAdmin);
router.post(
  '/availability/blocks',
  requireRole(...ADMIN_STAFF_ROLES),
  verifyCsrf,
  [
    body('dateSlot').isISO8601({ strict: true }).withMessage('Valid date is required.'),
    body('timePeriod').optional().isIn(['full_day', 'morning', 'afternoon', 'evening']),
    body('reason').trim().isLength({ min: 2, max: 255 }).withMessage('Reason is required.'),
  ],
  validateRequest,
  postAvailabilityBlockAdmin
);
router.delete(
  '/availability/blocks/:id',
  requireRole(...ADMIN_STAFF_ROLES),
  verifyCsrf,
  [param('id').isInt({ min: 1 })],
  validateRequest,
  deleteAvailabilityBlockAdmin
);

router.get('/reviews', requireRole(...ADMIN_STAFF_ROLES), fetchReviewsAdmin);
router.patch(
  '/reviews/:id',
  requireRole(...ADMIN_STAFF_ROLES),
  verifyCsrf,
  [
    param('id').isInt({ min: 1 }),
    body('status').optional().isIn(['pending', 'approved', 'rejected']),
    body('isFeatured').optional().isBoolean(),
  ],
  validateRequest,
  patchReviewAdmin
);

router.get('/inquiries', requireRole(...ADMIN_STAFF_ROLES), fetchInquiriesAdmin);
router.patch(
  '/inquiries/:id',
  requireRole(...ADMIN_STAFF_ROLES),
  verifyCsrf,
  [
    param('id').isInt({ min: 1 }),
    body('status').optional().isIn(['new', 'in_progress', 'replied', 'archived']),
    body('isRead').optional().isBoolean(),
  ],
  validateRequest,
  patchInquiryAdmin
);

// Full Admin Routes (Admin, Super Admin)
router.get('/customers', requireRole(...ADMIN_FULL_ROLES), fetchCustomers);
router.get('/customers/:id', requireRole(...ADMIN_FULL_ROLES), [param('id').isInt({ min: 1 })], validateRequest, fetchCustomerDetail);
router.patch(
  '/customers/:id',
  requireRole(...ADMIN_FULL_ROLES),
  verifyCsrf,
  [
    param('id').isInt({ min: 1 }),
    body('status').optional().isIn(['active', 'suspended']),
    body('fullName').optional().trim().isLength({ min: 2, max: 150 }),
  ],
  validateRequest,
  patchCustomer
);

router.get('/photographers', requireRole(...ADMIN_FULL_ROLES), fetchPhotographersAdmin);
router.post(
  '/photographers',
  requireRole(...ADMIN_FULL_ROLES),
  verifyCsrf,
  [
    body('displayName').trim().isLength({ min: 2, max: 150 }),
    body('title').trim().isLength({ min: 2, max: 150 }),
    body('specialty').isIn(['photography', 'videography', 'hybrid']),
    body('bio').trim().isLength({ min: 10 }),
  ],
  validateRequest,
  postPhotographerAdmin
);
router.patch(
  '/photographers/:id',
  requireRole(...ADMIN_FULL_ROLES),
  verifyCsrf,
  [param('id').isInt({ min: 1 })],
  validateRequest,
  patchPhotographerAdmin
);

router.get('/packages', requireRole(...ADMIN_FULL_ROLES), fetchPackagesAdmin);
router.post(
  '/packages/upload-cover',
  requireRole(...ADMIN_FULL_ROLES),
  verifyCsrf,
  packageCoverUpload.single('cover'),
  uploadPackageCover
);
router.post(
  '/packages',
  requireRole(...ADMIN_FULL_ROLES),
  verifyCsrf,
  [
    body('name').trim().isLength({ min: 2, max: 180 }),
    body('tagline').trim().isLength({ min: 2, max: 255 }),
    body('serviceType').isIn(['photography', 'videography', 'combo']),
    body('category').trim().isLength({ min: 2, max: 80 }),
    body('description').trim().isLength({ min: 10 }),
    body('basePrice').isFloat({ min: 100 }),
    body('deliverablesSummary').trim().isLength({ min: 3, max: 255 }),
  ],
  validateRequest,
  postPackageAdmin
);
router.patch(
  '/packages/:id',
  requireRole(...ADMIN_FULL_ROLES),
  verifyCsrf,
  [param('id').isInt({ min: 1 })],
  validateRequest,
  patchPackageAdmin
);
router.delete(
  '/packages/:id',
  requireRole(...ADMIN_FULL_ROLES),
  verifyCsrf,
  [param('id').isInt({ min: 1 })],
  validateRequest,
  deletePackageAdmin
);

router.get('/payments', requireRole(...ADMIN_FULL_ROLES), fetchPaymentsAdmin);
router.post(
  '/payments/:paymentId/refund-request',
  requireRole(...ADMIN_FULL_ROLES),
  verifyCsrf,
  [
    param('paymentId').isInt({ min: 1 }),
    body('requestedAmount').optional().isFloat({ min: 1 }),
    body('reason').trim().isLength({ min: 5, max: 1000 }),
  ],
  validateRequest,
  postRefundRequestAdmin
);
router.patch(
  '/payments/refunds/:id',
  requireRole(...ADMIN_FULL_ROLES),
  verifyCsrf,
  [
    param('id').isInt({ min: 1 }),
    body('status').isIn(['approved', 'processed', 'rejected']),
  ],
  validateRequest,
  patchRefundRequestAdmin
);

router.get('/coupons', requireRole(...ADMIN_FULL_ROLES), fetchCouponsAdmin);
router.post(
  '/coupons',
  requireRole(...ADMIN_FULL_ROLES),
  verifyCsrf,
  [
    body('code').trim().isLength({ min: 3, max: 50 }),
    body('discountType').isIn(['percentage', 'fixed']),
    body('discountValue').isFloat({ min: 1 }),
  ],
  validateRequest,
  postCouponAdmin
);
router.patch(
  '/coupons/:id',
  requireRole(...ADMIN_FULL_ROLES),
  verifyCsrf,
  [param('id').isInt({ min: 1 })],
  validateRequest,
  patchCouponAdmin
);

router.get('/system/settings', requireRole(...ADMIN_FULL_ROLES), fetchSettingsAdmin);
router.put('/system/settings', requireRole(...ADMIN_FULL_ROLES), verifyCsrf, putSettingsAdmin);
router.get('/system/audit-logs', requireRole(...ADMIN_FULL_ROLES), fetchAuditLogsAdmin);
router.get('/system/staff', requireRole(...ADMIN_FULL_ROLES), fetchStaffAdmin);
router.patch(
  '/system/staff/:userId/role',
  requireRole(...ADMIN_FULL_ROLES),
  verifyCsrf,
  [
    param('userId').isInt({ min: 1 }),
    body('role').isIn(['customer', 'photographer', 'manager', 'admin', 'super_admin']),
  ],
  validateRequest,
  patchStaffRoleAdmin
);

export default router;
