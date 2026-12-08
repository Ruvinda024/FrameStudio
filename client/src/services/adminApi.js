import { ensureCsrfToken } from './api';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

async function adminRequest(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const isFormData = options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  };

  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrf = await ensureCsrfToken();
    if (csrf) headers['X-CSRF-Token'] = csrf;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    credentials: 'include',
    ...options,
    headers,
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok || payload.success === false) {
    const err = new Error(payload.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.details = payload.details || null;
    throw err;
  }
  return payload;
}

export const fetchAdminOverviewApi = () => adminRequest('/admin/ops/overview');

export const fetchAdminCustomersApi = ({ search = '', status = 'all', verified = 'all', page = 1 } = {}) => {
  const p = new URLSearchParams({ page: String(page), limit: '12' });
  if (search) p.set('search', search);
  if (status !== 'all') p.set('status', status);
  if (verified !== 'all') p.set('verified', verified);
  return adminRequest(`/admin/ops/customers?${p.toString()}`);
};
export const fetchAdminCustomerDetailApi = (id) => adminRequest(`/admin/ops/customers/${id}`);
export const updateAdminCustomerApi = (id, data) =>
  adminRequest(`/admin/ops/customers/${id}`, { method: 'PATCH', body: JSON.stringify(data) });

export const fetchAdminPhotographersFullApi = () => adminRequest('/admin/ops/photographers');
export const createAdminPhotographerApi = (data) =>
  adminRequest('/admin/ops/photographers', { method: 'POST', body: JSON.stringify(data) });
export const updateAdminPhotographerApi = (id, data) =>
  adminRequest(`/admin/ops/photographers/${id}`, { method: 'PATCH', body: JSON.stringify(data) });

export const fetchAdminPackagesApi = () => adminRequest('/admin/ops/packages');
export const uploadPackageCoverApi = (file) => {
  const fd = new FormData();
  fd.append('cover', file);
  return adminRequest('/admin/ops/packages/upload-cover', { method: 'POST', body: fd });
};
export const createAdminPackageApi = (data) =>
  adminRequest('/admin/ops/packages', { method: 'POST', body: JSON.stringify(data) });
export const updateAdminPackageApi = (id, data) =>
  adminRequest(`/admin/ops/packages/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
export const deleteAdminPackageApi = (id) =>
  adminRequest(`/admin/ops/packages/${id}`, { method: 'DELETE' });

export const fetchAdminPaymentsApi = ({ status = 'all', search = '', page = 1 } = {}) => {
  const p = new URLSearchParams({ page: String(page), limit: '15' });
  if (status !== 'all') p.set('status', status);
  if (search) p.set('search', search);
  return adminRequest(`/admin/ops/payments?${p.toString()}`);
};
export const createRefundRequestApi = (paymentId, data) =>
  adminRequest(`/admin/ops/payments/${paymentId}/refund-request`, { method: 'POST', body: JSON.stringify(data) });
export const reviewRefundRequestApi = (refundId, data) =>
  adminRequest(`/admin/ops/payments/refunds/${refundId}`, { method: 'PATCH', body: JSON.stringify(data) });

export const fetchAdminReviewsApi = ({ status = 'all', search = '' } = {}) => {
  const p = new URLSearchParams();
  if (status !== 'all') p.set('status', status);
  if (search) p.set('search', search);
  return adminRequest(`/admin/ops/reviews?${p.toString()}`);
};
export const updateAdminReviewApi = (id, data) =>
  adminRequest(`/admin/ops/reviews/${id}`, { method: 'PATCH', body: JSON.stringify(data) });

export const fetchAdminInquiriesApi = ({ status = 'all', search = '', unreadOnly = false } = {}) => {
  const p = new URLSearchParams();
  if (status !== 'all') p.set('status', status);
  if (search) p.set('search', search);
  if (unreadOnly) p.set('unreadOnly', 'true');
  return adminRequest(`/admin/ops/inquiries?${p.toString()}`);
};
export const updateAdminInquiryApi = (id, data) =>
  adminRequest(`/admin/ops/inquiries/${id}`, { method: 'PATCH', body: JSON.stringify(data) });

export const fetchAdminCouponsApi = () => adminRequest('/admin/ops/coupons');
export const createAdminCouponApi = (data) =>
  adminRequest('/admin/ops/coupons', { method: 'POST', body: JSON.stringify(data) });
export const updateAdminCouponApi = (id, data) =>
  adminRequest(`/admin/ops/coupons/${id}`, { method: 'PATCH', body: JSON.stringify(data) });

export const fetchAdminAvailabilityApi = ({ year, month, photographerId = '' }) => {
  const p = new URLSearchParams({ year: String(year), month: String(month) });
  if (photographerId) p.set('photographerId', String(photographerId));
  return adminRequest(`/admin/ops/availability?${p.toString()}`);
};
export const createAvailabilityBlockApi = (data) =>
  adminRequest('/admin/ops/availability/blocks', { method: 'POST', body: JSON.stringify(data) });
export const deleteAvailabilityBlockApi = (id) =>
  adminRequest(`/admin/ops/availability/blocks/${id}`, { method: 'DELETE' });

export const fetchAdminSettingsApi = () => adminRequest('/admin/ops/system/settings');
export const updateAdminSettingsApi = (data) =>
  adminRequest('/admin/ops/system/settings', { method: 'PUT', body: JSON.stringify(data) });
export const fetchAuditLogsApi = ({ search = '', action = 'all', page = 1 } = {}) => {
  const p = new URLSearchParams({ page: String(page), limit: '20' });
  if (search) p.set('search', search);
  if (action !== 'all') p.set('action', action);
  return adminRequest(`/admin/ops/system/audit-logs?${p.toString()}`);
};
export const fetchStaffAccountsApi = () => adminRequest('/admin/ops/system/staff');
export const updateUserRoleApi = (userId, role) =>
  adminRequest(`/admin/ops/system/staff/${userId}/role`, { method: 'PATCH', body: JSON.stringify({ role }) });

// Phase 7: Admin Email Automation, Logs & Templates
export const fetchEmailDashboardApi = () => adminRequest('/admin/ops/emails/dashboard');
export const fetchEmailLogsApi = ({ status = 'all', category = 'all', search = '', page = 1 } = {}) => {
  const p = new URLSearchParams({ page: String(page), limit: '15' });
  if (status !== 'all') p.set('status', status);
  if (category !== 'all') p.set('category', category);
  if (search) p.set('search', search);
  return adminRequest(`/admin/ops/emails/logs?${p.toString()}`);
};
export const fetchEmailLogDetailApi = (id) => adminRequest(`/admin/ops/emails/logs/${id}`);
export const retryEmailLogApi = (id) =>
  adminRequest(`/admin/ops/emails/logs/${id}/retry`, { method: 'POST' });
export const processEmailQueueApi = () =>
  adminRequest('/admin/ops/emails/queue/process', { method: 'POST' });
export const runEmailRemindersApi = () =>
  adminRequest('/admin/ops/emails/run-reminders', { method: 'POST' });
export const testSmtpEmailApi = (recipientEmail) =>
  adminRequest('/admin/ops/emails/test-smtp', { method: 'POST', body: JSON.stringify({ recipientEmail }) });
export const updateAdminRecipientsApi = (recipientsCsv) =>
  adminRequest('/admin/ops/emails/recipients', { method: 'PUT', body: JSON.stringify({ recipientsCsv }) });
export const fetchEmailTemplatesApi = () => adminRequest('/admin/ops/emails/templates');
export const fetchEmailTemplatePreviewApi = (key) => adminRequest(`/admin/ops/emails/templates/${key}/preview`);
export const updateEmailTemplateApi = (key, data) =>
  adminRequest(`/admin/ops/emails/templates/${key}`, { method: 'PATCH', body: JSON.stringify(data) });
