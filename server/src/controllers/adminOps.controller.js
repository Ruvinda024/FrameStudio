import {
  archiveOrDeleteAdminPackage,
  createAdminCoupon,
  createAdminPackage,
  listAdminCoupons,
  listAdminInquiries,
  listAdminPackages,
  listAdminReviews,
  savePackageCoverImage,
  updateAdminCoupon,
  updateAdminInquiry,
  updateAdminPackage,
  updateAdminReview,
} from '../services/adminCatalog.service.js';
import {
  createManualAvailabilityBlock,
  createRefundRequest,
  deleteAvailabilityBlock,
  getAdminAvailabilityBoard,
  getAdminSettingsAndIntegrations,
  listAdminPayments,
  listAuditLogs,
  reviewRefundRequest,
  updateAdminSettings,
} from '../services/adminFinanceOps.service.js';
import { getAdminOverviewDashboard } from '../services/adminOverview.service.js';
import {
  createAdminPhotographer,
  getAdminCustomerDetail,
  listAdminCustomers,
  listAdminPhotographersFull,
  listStaffAccounts,
  updateAdminCustomer,
  updateAdminPhotographer,
  updateUserRole,
} from '../services/adminPeople.service.js';

export async function fetchOverview(_req, res, next) {
  try {
    res.json({ success: true, data: await getAdminOverviewDashboard() });
  } catch (err) {
    next(err);
  }
}

export async function fetchCustomers(req, res, next) {
  try {
    res.json({ success: true, data: await listAdminCustomers(req.query) });
  } catch (err) {
    next(err);
  }
}

export async function fetchCustomerDetail(req, res, next) {
  try {
    res.json({ success: true, data: await getAdminCustomerDetail(req.params.id) });
  } catch (err) {
    next(err);
  }
}

export async function patchCustomer(req, res, next) {
  try {
    const data = await updateAdminCustomer(req.params.id, req.body, req.user, req);
    res.json({ success: true, message: 'Customer account updated.', data });
  } catch (err) {
    next(err);
  }
}

export async function fetchPhotographersAdmin(_req, res, next) {
  try {
    res.json({ success: true, data: await listAdminPhotographersFull() });
  } catch (err) {
    next(err);
  }
}

export async function postPhotographerAdmin(req, res, next) {
  try {
    const data = await createAdminPhotographer(req.body, req.user, req);
    res.status(201).json({ success: true, message: 'Photographer added.', data });
  } catch (err) {
    next(err);
  }
}

export async function patchPhotographerAdmin(req, res, next) {
  try {
    const data = await updateAdminPhotographer(req.params.id, req.body, req.user, req);
    res.json({ success: true, message: 'Photographer updated.', data });
  } catch (err) {
    next(err);
  }
}

export async function fetchPackagesAdmin(_req, res, next) {
  try {
    res.json({ success: true, data: await listAdminPackages() });
  } catch (err) {
    next(err);
  }
}

export async function uploadPackageCover(req, res, next) {
  try {
    const url = await savePackageCoverImage(req.file);
    res.status(201).json({ success: true, data: { url } });
  } catch (err) {
    next(err);
  }
}

export async function postPackageAdmin(req, res, next) {
  try {
    const data = await createAdminPackage(req.body, req.user, req);
    res.status(201).json({ success: true, message: 'Package created.', data });
  } catch (err) {
    next(err);
  }
}

export async function patchPackageAdmin(req, res, next) {
  try {
    const data = await updateAdminPackage(req.params.id, req.body, req.user, req);
    res.json({ success: true, message: 'Package updated.', data });
  } catch (err) {
    next(err);
  }
}

export async function deletePackageAdmin(req, res, next) {
  try {
    const result = await archiveOrDeleteAdminPackage(req.params.id, req.user, req);
    res.json({
      success: true,
      message: result.archived
        ? 'Package has historical bookings, so it was archived safely.'
        : 'Package deleted permanently.',
      data: result.packages,
    });
  } catch (err) {
    next(err);
  }
}

export async function fetchPaymentsAdmin(req, res, next) {
  try {
    res.json({ success: true, data: await listAdminPayments(req.query) });
  } catch (err) {
    next(err);
  }
}

export async function postRefundRequestAdmin(req, res, next) {
  try {
    const data = await createRefundRequest(req.params.paymentId, req.body, req.user, req);
    res.status(201).json({ success: true, message: 'Refund request logged.', data });
  } catch (err) {
    next(err);
  }
}

export async function patchRefundRequestAdmin(req, res, next) {
  try {
    const data = await reviewRefundRequest(req.params.id, req.body, req.user, req);
    res.json({ success: true, message: 'Refund request updated.', data });
  } catch (err) {
    next(err);
  }
}

export async function fetchReviewsAdmin(req, res, next) {
  try {
    res.json({ success: true, data: await listAdminReviews(req.query) });
  } catch (err) {
    next(err);
  }
}

export async function patchReviewAdmin(req, res, next) {
  try {
    const data = await updateAdminReview(req.params.id, req.body, req.user, req);
    res.json({ success: true, message: 'Review updated.', data });
  } catch (err) {
    next(err);
  }
}

export async function fetchInquiriesAdmin(req, res, next) {
  try {
    res.json({
      success: true,
      data: await listAdminInquiries({
        status: req.query.status || 'all',
        search: req.query.search || '',
        unreadOnly: req.query.unreadOnly === 'true',
      }),
    });
  } catch (err) {
    next(err);
  }
}

export async function patchInquiryAdmin(req, res, next) {
  try {
    const data = await updateAdminInquiry(req.params.id, req.body, req.user, req);
    res.json({ success: true, message: 'Inquiry updated.', data });
  } catch (err) {
    next(err);
  }
}

export async function fetchCouponsAdmin(_req, res, next) {
  try {
    res.json({ success: true, data: await listAdminCoupons() });
  } catch (err) {
    next(err);
  }
}

export async function postCouponAdmin(req, res, next) {
  try {
    const data = await createAdminCoupon(req.body, req.user, req);
    res.status(201).json({ success: true, message: 'Coupon created.', data });
  } catch (err) {
    next(err);
  }
}

export async function patchCouponAdmin(req, res, next) {
  try {
    const data = await updateAdminCoupon(req.params.id, req.body, req.user, req);
    res.json({ success: true, message: 'Coupon updated.', data });
  } catch (err) {
    next(err);
  }
}

export async function fetchAvailabilityAdmin(req, res, next) {
  try {
    const now = new Date();
    const year = Number(req.query.year) || now.getUTCFullYear();
    const month = Number(req.query.month) || now.getUTCMonth() + 1;
    const data = await getAdminAvailabilityBoard({
      year,
      month,
      photographerId: req.query.photographerId || '',
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function postAvailabilityBlockAdmin(req, res, next) {
  try {
    const data = await createManualAvailabilityBlock(req.body, req.user, req);
    res.status(201).json({ success: true, message: 'Availability block created.', data });
  } catch (err) {
    next(err);
  }
}

export async function deleteAvailabilityBlockAdmin(req, res, next) {
  try {
    const data = await deleteAvailabilityBlock(req.params.id, req.user, req);
    res.json({ success: true, message: 'Availability block removed.', data });
  } catch (err) {
    next(err);
  }
}

export async function fetchSettingsAdmin(_req, res, next) {
  try {
    res.json({ success: true, data: await getAdminSettingsAndIntegrations() });
  } catch (err) {
    next(err);
  }
}

export async function putSettingsAdmin(req, res, next) {
  try {
    const data = await updateAdminSettings(req.body, req.user, req);
    res.json({ success: true, message: 'Studio settings saved.', data });
  } catch (err) {
    next(err);
  }
}

export async function fetchAuditLogsAdmin(req, res, next) {
  try {
    res.json({ success: true, data: await listAuditLogs(req.query) });
  } catch (err) {
    next(err);
  }
}

export async function fetchStaffAdmin(_req, res, next) {
  try {
    res.json({ success: true, data: await listStaffAccounts() });
  } catch (err) {
    next(err);
  }
}

export async function patchStaffRoleAdmin(req, res, next) {
  try {
    const data = await updateUserRole(req.params.userId, req.body.role, req.user, req);
    res.json({ success: true, message: 'User role updated.', data });
  } catch (err) {
    next(err);
  }
}
