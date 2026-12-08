const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export function getCookieValue(name) {
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split('=')[1]) : null;
}

export async function ensureCsrfToken() {
  let token = getCookieValue('fs_csrf_token');
  if (!token) {
    const res = await fetch(`${API_BASE_URL}/auth/csrf-token`, {
      credentials: 'include',
    });
    const payload = await res.json().catch(() => ({}));
    token = payload?.data?.csrfToken || getCookieValue('fs_csrf_token');
  }
  return token;
}

async function request(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const isFormData = options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  };

  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrfToken = await ensureCsrfToken();
    if (csrfToken) {
      headers['X-CSRF-Token'] = csrfToken;
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    credentials: 'include',
    ...options,
    headers,
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok || payload.success === false) {
    const error = new Error(payload.message || `Request failed (${response.status})`);
    error.status = response.status;
    error.details = payload.details || null;
    throw error;
  }

  return payload;
}

export function checkHealth() { return request('/health'); }
export function fetchPublicSettings() { return request('/public/settings'); }
export function fetchHomeBundle() { return request('/public/home'); }
export function fetchPackages(serviceType = '') {
  const query = serviceType && serviceType !== 'all' ? `?serviceType=${encodeURIComponent(serviceType)}` : '';
  return request(`/public/packages${query}`);
}
export function fetchPackageDetail(slug) { return request(`/public/packages/${encodeURIComponent(slug)}`); }
export function fetchAddOns(serviceScope = '') {
  const query = serviceScope && serviceScope !== 'all' ? `?serviceScope=${encodeURIComponent(serviceScope)}` : '';
  return request(`/public/addons${query}`);
}
export function fetchPortfolio({ category = 'all', mediaType = 'all', search = '', featured = false } = {}) {
  const params = new URLSearchParams();
  if (category && category !== 'all') params.set('category', category);
  if (mediaType && mediaType !== 'all') params.set('mediaType', mediaType);
  if (search && search.trim()) params.set('search', search.trim());
  if (featured) params.set('featured', 'true');
  const qs = params.toString();
  return request(`/public/portfolio${qs ? `?${qs}` : ''}`);
}
export function fetchPhotographers({ specialty = 'all', featured = false } = {}) {
  const params = new URLSearchParams();
  if (specialty && specialty !== 'all') params.set('specialty', specialty);
  if (featured) params.set('featured', 'true');
  const qs = params.toString();
  return request(`/public/photographers${qs ? `?${qs}` : ''}`);
}
export function fetchPhotographerDetail(slug) { return request(`/public/photographers/${encodeURIComponent(slug)}`); }
export function fetchReviews({ serviceType = 'all', featured = false } = {}) {
  const params = new URLSearchParams();
  if (serviceType && serviceType !== 'all') params.set('serviceType', serviceType);
  if (featured) params.set('featured', 'true');
  const qs = params.toString();
  return request(`/public/reviews${qs ? `?${qs}` : ''}`);
}
export function fetchFaqs(category = 'all') {
  const query = category && category !== 'all' ? `?category=${encodeURIComponent(category)}` : '';
  return request(`/public/faqs${query}`);
}
export function checkAvailability({ date, timePeriod = 'full_day', serviceType = 'all' }) {
  const params = new URLSearchParams({ date, timePeriod, serviceType });
  return request(`/public/availability/check?${params.toString()}`);
}
export function submitContactInquiry(data) {
  return request('/public/contact', { method: 'POST', body: JSON.stringify(data) });
}

// Auth & Profile
export function fetchAuthConfig() { return request('/auth/csrf-token'); }
export function fetchCurrentUser() { return request('/auth/me'); }
export function refreshAuthSession() { return request('/auth/refresh', { method: 'POST' }); }
export function registerUser(data) { return request('/auth/register', { method: 'POST', body: JSON.stringify(data) }); }
export function loginUser(data) { return request('/auth/login', { method: 'POST', body: JSON.stringify(data) }); }
export function loginWithGoogleCredential(data) { return request('/auth/google', { method: 'POST', body: JSON.stringify(data) }); }
export function logoutUser() { return request('/auth/logout', { method: 'POST' }); }
export function verifyEmailTokenApi(token) { return request('/auth/verify-email', { method: 'POST', body: JSON.stringify({ token }) }); }
export function resendVerificationEmailApi(email = '') { return request('/auth/resend-verification', { method: 'POST', body: JSON.stringify(email ? { email } : {}) }); }
export function forgotPasswordApi(email) { return request('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }); }
export function resetPasswordApi(data) { return request('/auth/reset-password', { method: 'POST', body: JSON.stringify(data) }); }
export function fetchProfileApi() { return request('/profile'); }
export function updateProfileApi(data) { return request('/profile', { method: 'PUT', body: JSON.stringify(data) }); }
export function uploadAvatarApi(file) {
  const formData = new FormData();
  formData.append('avatar', file);
  return request('/profile/avatar', { method: 'POST', body: formData });
}
export function changePasswordApi(data) { return request('/profile/password', { method: 'PUT', body: JSON.stringify(data) }); }

// Bookings, PayHere & Invoices
export function calculateQuoteApi(data) { return request('/bookings/quote', { method: 'POST', body: JSON.stringify(data) }); }
export function fetchAvailabilityMonthApi({ year, month, serviceType = 'all', photographerId = '' }) {
  const params = new URLSearchParams({ year: String(year), month: String(month), serviceType });
  if (photographerId) params.set('photographerId', String(photographerId));
  return request(`/bookings/availability/month?${params.toString()}`);
}
export function createBookingApi(data) { return request('/bookings', { method: 'POST', body: JSON.stringify(data) }); }
export function fetchMyBookingsApi() { return request('/bookings/my'); }
export function fetchBookingDetailApi(orderCode) { return request(`/bookings/${encodeURIComponent(orderCode)}`); }
export function requestCancellationApi(orderCode, reason) {
  return request(`/bookings/${encodeURIComponent(orderCode)}/cancel-request`, { method: 'POST', body: JSON.stringify({ reason }) });
}
export function fetchPaymentConfigStatusApi() { return request('/payments/config-status'); }
export function initPayHerePaymentApi(data) { return request('/payments/payhere/init', { method: 'POST', body: JSON.stringify(data) }); }
export function fetchBookingPaymentsApi(orderCode) { return request(`/payments/booking/${encodeURIComponent(orderCode)}`); }
export function getInvoicePdfUrl(invoiceNumber) { return `${API_BASE_URL}/invoices/${encodeURIComponent(invoiceNumber)}/pdf`; }
export function fetchAdminBookingsApi({ search = '', workflowStatus = 'all', paymentStatus = 'all' } = {}) {
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (workflowStatus !== 'all') params.set('workflowStatus', workflowStatus);
  if (paymentStatus !== 'all') params.set('paymentStatus', paymentStatus);
  const qs = params.toString();
  return request(`/admin/bookings${qs ? `?${qs}` : ''}`);
}
export function fetchAdminPhotographersApi() { return request('/admin/bookings/photographers'); }
export function fetchAdminBookingDetailApi(orderCode) { return request(`/admin/bookings/${encodeURIComponent(orderCode)}`); }
export function updateAdminBookingStatusApi(orderCode, data) {
  return request(`/admin/bookings/${encodeURIComponent(orderCode)}/status`, { method: 'PATCH', body: JSON.stringify(data) });
}
export function assignAdminPhotographerApi(orderCode, data) {
  return request(`/admin/bookings/${encodeURIComponent(orderCode)}/assign-photographer`, { method: 'PATCH', body: JSON.stringify(data) });
}
export function updateAdminScheduleApi(orderCode, data) {
  return request(`/admin/bookings/${encodeURIComponent(orderCode)}/schedule`, { method: 'PATCH', body: JSON.stringify(data) });
}
export function reviewAdminCancellationApi(orderCode, data) {
  return request(`/admin/bookings/${encodeURIComponent(orderCode)}/cancellation`, { method: 'PATCH', body: JSON.stringify(data) });
}

// ==========================================
// Phase 5: Galleries, Notifications & Analytics
// ==========================================

export function fetchNotificationsApi(limit = 30) { return request(`/notifications?limit=${limit}`); }
export function markNotificationReadApi(id) { return request(`/notifications/${id}/read`, { method: 'PATCH' }); }
export function markAllNotificationsReadApi() { return request('/notifications/read-all', { method: 'PATCH' }); }
export function fetchNotificationPrefsApi() { return request('/notifications/preferences'); }
export function saveNotificationPrefsApi(data) { return request('/notifications/preferences', { method: 'PUT', body: JSON.stringify(data) }); }

export function fetchMyGalleriesApi() { return request('/galleries/my'); }
export function fetchGalleryDetailApi(slug, { albumId = 'all', mediaType = 'all', favoritesOnly = false } = {}) {
  const params = new URLSearchParams();
  if (albumId && albumId !== 'all') params.set('albumId', String(albumId));
  if (mediaType && mediaType !== 'all') params.set('mediaType', mediaType);
  if (favoritesOnly) params.set('favoritesOnly', 'true');
  const qs = params.toString();
  return request(`/galleries/${encodeURIComponent(slug)}${qs ? `?${qs}` : ''}`);
}
export function toggleMediaFavoriteApi(slug, mediaId) {
  return request(`/galleries/${encodeURIComponent(slug)}/media/${mediaId}/favorite`, { method: 'POST' });
}
export function submitFavoritesApi(slug, note = '') {
  return request(`/galleries/${encodeURIComponent(slug)}/favorites/submit`, { method: 'POST', body: JSON.stringify({ note }) });
}
export function getGalleryZipUrl(slug, favoritesOnly = false) {
  return `${API_BASE_URL}/galleries/${encodeURIComponent(slug)}/download-zip${favoritesOnly ? '?favoritesOnly=true' : ''}`;
}

export function fetchPhotographerWorkspaceApi() { return request('/photographer/workspace'); }
export function createDraftGalleryApi(data) { return request('/photographer/galleries', { method: 'POST', body: JSON.stringify(data) }); }
export function fetchPhotographerGalleryApi(slug) { return request(`/photographer/galleries/${encodeURIComponent(slug)}`); }
export function createAlbumApi(slug, data) { return request(`/photographer/galleries/${encodeURIComponent(slug)}/albums`, { method: 'POST', body: JSON.stringify(data) }); }
export function deleteGalleryMediaApi(slug, mediaId) { return request(`/photographer/galleries/${encodeURIComponent(slug)}/media/${mediaId}`, { method: 'DELETE' }); }
export function submitGalleryForReviewApi(slug) { return request(`/photographer/galleries/${encodeURIComponent(slug)}/submit-review`, { method: 'POST' }); }

export async function uploadGalleryMediaWithProgress(slug, formData, onProgress) {
  const csrfToken = await ensureCsrfToken();
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE_URL}/photographer/galleries/${encodeURIComponent(slug)}/upload`, true);
    xhr.withCredentials = true;
    if (csrfToken) xhr.setRequestHeader('X-CSRF-Token', csrfToken);

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    };

    xhr.onload = () => {
      try {
        const json = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300 && json.success !== false) {
          resolve(json);
        } else {
          reject(new Error(json.message || `Upload failed (${xhr.status})`));
        }
      } catch {
        reject(new Error(`Upload failed (${xhr.status})`));
      }
    };

    xhr.onerror = () => reject(new Error('Network error during media upload.'));
    xhr.send(formData);
  });
}

export function fetchAdminGalleriesApi({ search = '', reviewStatus = 'all' } = {}) {
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (reviewStatus !== 'all') params.set('reviewStatus', reviewStatus);
  const qs = params.toString();
  return request(`/admin/galleries${qs ? `?${qs}` : ''}`);
}
export function createAdminGalleryApi(data) { return request('/admin/galleries', { method: 'POST', body: JSON.stringify(data) }); }
export function fetchAdminGalleryDetailApi(slug) { return request(`/admin/galleries/${encodeURIComponent(slug)}`); }
export function updateAdminGalleryApi(slug, data) { return request(`/admin/galleries/${encodeURIComponent(slug)}`, { method: 'PATCH', body: JSON.stringify(data) }); }
export function sendExpirationReminderApi(slug) { return request(`/admin/galleries/${encodeURIComponent(slug)}/expiration-reminder`, { method: 'POST' }); }

export function fetchAdminAnalyticsApi({ startDate = '', endDate = '' } = {}) {
  const params = new URLSearchParams();
  if (startDate) params.set('startDate', startDate);
  if (endDate) params.set('endDate', endDate);
  const qs = params.toString();
  return request(`/admin/analytics${qs ? `?${qs}` : ''}`);
}
export function getAnalyticsCsvUrl({ startDate = '', endDate = '' } = {}) {
  const params = new URLSearchParams();
  if (startDate) params.set('startDate', startDate);
  if (endDate) params.set('endDate', endDate);
  const qs = params.toString();
  return `${API_BASE_URL}/admin/analytics/export/csv${qs ? `?${qs}` : ''}`;
}
export function getAnalyticsPdfUrl({ startDate = '', endDate = '' } = {}) {
  const params = new URLSearchParams();
  if (startDate) params.set('startDate', startDate);
  if (endDate) params.set('endDate', endDate);
  const qs = params.toString();
  return `${API_BASE_URL}/admin/analytics/export/pdf${qs ? `?${qs}` : ''}`;
}

export function formatCurrency(amount, currency = 'LKR') {
  return new Intl.NumberFormat('en-LK', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));
}
