import React, { useCallback, useEffect, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import GoldButton from '../../components/common/GoldButton';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateFeedback';
import {
  createAdminGalleryApi,
  fetchAdminGalleriesApi,
  fetchAdminPhotographersApi,
  sendExpirationReminderApi,
  updateAdminGalleryApi,
} from '../../services/api';

const REVIEW_STATUSES = [
  'draft',
  'submitted_for_review',
  'approved',
  'changes_requested',
  'published',
  'archived',
];

export default function AdminGalleriesPage() {
  const [galleries, setGalleries] = useState([]);
  const [eligibleBookings, setEligibleBookings] = useState([]);
  const [photographers, setPhotographers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [newBookingCode, setNewBookingCode] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [selected, setSelected] = useState(null);
  const [editForm, setEditForm] = useState({
    title: '',
    photographerId: '',
    reviewStatus: 'draft',
    deliveryDate: '',
    expiresAt: '',
    allowDownloads: true,
  });
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [galRes, phRes] = await Promise.all([
        fetchAdminGalleriesApi({ search, reviewStatus: statusFilter }),
        fetchAdminPhotographersApi(),
      ]);
      setGalleries(galRes.data?.galleries || []);
      setEligibleBookings(galRes.data?.eligibleBookings || []);
      setPhotographers(phRes.data || []);
      if (galRes.data?.eligibleBookings?.length > 0 && !newBookingCode) {
        setNewBookingCode(galRes.data.eligibleBookings[0].order_code);
      }
    } catch (err) {
      setError(err.message || 'Unable to load admin galleries.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, newBookingCode]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateGallery = async (e) => {
    e.preventDefault();
    if (!newBookingCode) return;
    setBusy(true);
    setFeedback({ type: '', text: '' });
    try {
      await createAdminGalleryApi({ bookingOrderCode: newBookingCode, title: newTitle });
      setNewTitle('');
      setNewBookingCode('');
      setFeedback({ type: 'success', text: 'Private gallery created.' });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const openEditor = (g) => {
    setSelected(g);
    setFeedback({ type: '', text: '' });
    setEditForm({
      title: g.title,
      photographerId: g.photographer_id ? String(g.photographer_id) : '',
      reviewStatus: g.review_status,
      deliveryDate: g.delivery_date || '',
      expiresAt: g.expires_at ? new Date(g.expires_at).toISOString().slice(0, 10) : '',
      allowDownloads: Boolean(g.allow_downloads),
    });
  };

  const handleSaveGallery = async (e) => {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    setFeedback({ type: '', text: '' });
    try {
      await updateAdminGalleryApi(selected.slug, {
        title: editForm.title,
        photographerId: editForm.photographerId ? Number(editForm.photographerId) : null,
        reviewStatus: editForm.reviewStatus,
        deliveryDate: editForm.deliveryDate || null,
        expiresAt: editForm.expiresAt ? `${editForm.expiresAt} 23:59:59` : null,
        allowDownloads: editForm.allowDownloads,
      });
      setSelected(null);
      setFeedback({ type: 'success', text: 'Gallery updated successfully.' });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleSendReminder = async (slug) => {
    try {
      const res = await sendExpirationReminderApi(slug);
      setFeedback({ type: 'success', text: res.message });
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
    }
  };

  return (
    <AdminLayout
      title="Gallery Delivery Management"
      breadcrumbs={[{ label: 'Private Galleries' }]}
      actions={
        <div className="d-flex flex-wrap gap-2">
          <GoldButton variant="outline-gold" size="sm" to="/admin/bookings">
            Manage Bookings
          </GoldButton>
          <GoldButton variant="gold" size="sm" to="/admin/analytics">
            View Analytics &amp; Reports
          </GoldButton>
        </div>
      }
    >
      <section className="fs-surface-ivory p-3 p-md-4 border border-secondary-subtle">
        <div className="container-fluid px-0">
          {feedback.text && <div className={`alert alert-${feedback.type} small mb-4`}>{feedback.text}</div>}

          {/* Create Gallery for Eligible Booking */}
          {eligibleBookings.length > 0 && (
            <form onSubmit={handleCreateGallery} className="p-4 bg-white border border-secondary-subtle mb-4">
              <div className="row g-3 align-items-end">
                <div className="col-md-4">
                  <label className="fs-label">Create Gallery for Booking</label>
                  <select
                    className="fs-select py-2"
                    value={newBookingCode}
                    onChange={(e) => setNewBookingCode(e.target.value)}
                  >
                    {eligibleBookings.map((b) => (
                      <option key={b.order_code} value={b.order_code}>
                        {b.order_code} — {b.contact_name} ({b.event_date})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-5">
                  <label className="fs-label">Gallery Title (Optional)</label>
                  <input
                    type="text"
                    className="fs-input py-2"
                    placeholder="e.g. Galle Fort Twilight Wedding"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                  />
                </div>
                <div className="col-md-3 d-grid">
                  <GoldButton type="submit" variant="dark" size="sm" disabled={busy}>
                    Create Private Gallery
                  </GoldButton>
                </div>
              </div>
            </form>
          )}

          {/* Filter Bar */}
          <div className="p-4 bg-white border border-secondary-subtle mb-4">
            <div className="row g-3 align-items-end">
              <div className="col-md-6">
                <label className="fs-label">Search Galleries</label>
                <input
                  type="search"
                  className="fs-input py-2"
                  placeholder="Title, order code, client name..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="col-md-4">
                <label className="fs-label">Review Status</label>
                <select
                  className="fs-select py-2"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="all">All Statuses</option>
                  {REVIEW_STATUSES.map((st) => (
                    <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
                  ))}
                </select>
              </div>
              <div className="col-md-2 d-grid">
                <GoldButton variant="outline-dark" size="sm" onClick={loadAll}>
                  Refresh
                </GoldButton>
              </div>
            </div>
          </div>

          {loading && <LoadingState dark={false} message="Loading private galleries..." />}
          {error && <ErrorState dark={false} message={error} onRetry={loadAll} />}
          {!loading && !error && galleries.length === 0 && (
            <EmptyState dark={false} title="No galleries created yet" />
          )}

          {!loading && !error && galleries.length > 0 && (
            <div className="table-responsive bg-white border border-secondary-subtle">
              <table className="table table-hover align-middle mb-0">
                <thead className="small text-uppercase">
                  <tr>
                    <th>Gallery &amp; Order</th>
                    <th>Customer</th>
                    <th>Artist</th>
                    <th>Assets / Stats</th>
                    <th>Review Status</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {galleries.map((g) => (
                    <tr key={g.id}>
                      <td>
                        <div className="fw-semibold">{g.title}</div>
                        <div className="small text-muted">{g.order_code} · {g.event_date}</div>
                      </td>
                      <td className="small">
                        <div>{g.customer_name}</div>
                        <div className="text-muted">{g.customer_email}</div>
                      </td>
                      <td className="small">{g.photographer_name || 'Unassigned'}</td>
                      <td className="small">
                        <div>{g.media_count} files · {g.favorite_count} favs</div>
                        <div className="text-muted">{g.download_count} downloads</div>
                      </td>
                      <td>
                        <span className="badge bg-dark text-warning text-uppercase">
                          {g.review_status.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="text-end">
                        <div className="d-inline-flex gap-1">
                          <GoldButton variant="dark" size="sm" onClick={() => openEditor(g)}>
                            Manage
                          </GoldButton>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            title="Send expiration reminder"
                            onClick={() => handleSendReminder(g.slug)}
                          >
                            <i className="bi bi-bell" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {selected && (
        <div
          className="modal fade show d-block fs-modal"
          tabIndex="-1"
          role="dialog"
          aria-modal="true"
          style={{ backgroundColor: 'rgba(5, 5, 7, 0.88)' }}
          onClick={() => setSelected(null)}
        >
          <div className="modal-dialog modal-lg modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content">
              <div className="modal-header">
                <div>
                  <span className="fs-eyebrow mb-1">Admin Gallery Control</span>
                  <h4 className="modal-title font-display text-light">{selected.title}</h4>
                </div>
                <button type="button" className="btn-close" onClick={() => setSelected(null)} />
              </div>

              <form onSubmit={handleSaveGallery} className="modal-body row g-3">
                <div className="col-12">
                  <label className="fs-label">Gallery Title</label>
                  <input
                    type="text"
                    className="fs-input"
                    value={editForm.title}
                    onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="fs-label">Assigned Photographer</label>
                  <select
                    className="fs-select"
                    value={editForm.photographerId}
                    onChange={(e) => setEditForm({ ...editForm, photographerId: e.target.value })}
                  >
                    <option value="">Unassigned</option>
                    {photographers.map((p) => (
                      <option key={p.id} value={p.id}>{p.display_name}</option>
                    ))}
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="fs-label">Publication &amp; Review Status</label>
                  <select
                    className="fs-select"
                    value={editForm.reviewStatus}
                    onChange={(e) => setEditForm({ ...editForm, reviewStatus: e.target.value })}
                  >
                    {REVIEW_STATUSES.map((st) => (
                      <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
                    ))}
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="fs-label">Delivery Date</label>
                  <input
                    type="date"
                    className="fs-input"
                    value={editForm.deliveryDate}
                    onChange={(e) => setEditForm({ ...editForm, deliveryDate: e.target.value })}
                  />
                </div>
                <div className="col-md-6">
                  <label className="fs-label">Expiration Date</label>
                  <input
                    type="date"
                    className="fs-input"
                    value={editForm.expiresAt}
                    onChange={(e) => setEditForm({ ...editForm, expiresAt: e.target.value })}
                  />
                </div>
                <div className="col-12">
                  <label className="form-check-label d-flex align-items-center gap-2 small">
                    <input
                      type="checkbox"
                      className="form-check-input mt-0"
                      checked={editForm.allowDownloads}
                      onChange={(e) => setEditForm({ ...editForm, allowDownloads: e.target.checked })}
                    />
                    <span>Allow customer high-resolution &amp; ZIP downloads</span>
                  </label>
                </div>
                <div className="col-12 d-flex justify-content-end gap-2 pt-3">
                  <GoldButton variant="outline-gold" size="sm" to={`/galleries/${selected.slug}`}>
                    Preview Vault
                  </GoldButton>
                  <GoldButton type="submit" variant="gold" size="sm" disabled={busy}>
                    {busy ? 'Saving...' : 'Save Changes'}
                  </GoldButton>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
