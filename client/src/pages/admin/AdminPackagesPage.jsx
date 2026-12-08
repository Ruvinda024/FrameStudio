import React, { useCallback, useEffect, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import GoldButton from '../../components/common/GoldButton';
import { ErrorState, LoadingState } from '../../components/common/StateFeedback';
import {
  createAdminPackageApi,
  deleteAdminPackageApi,
  fetchAdminPackagesApi,
  updateAdminPackageApi,
  uploadPackageCoverApi,
} from '../../services/adminApi';
import { formatCurrency } from '../../services/api';

const EMPTY_PKG = {
  name: '',
  tagline: '',
  serviceType: 'photography',
  category: 'Weddings',
  description: '',
  basePrice: '150000',
  depositPercentage: '30',
  durationHours: '6',
  deliverablesSummary: '',
  turnaroundDays: '14',
  coverImageUrl: '',
  isFeatured: false,
  isPopular: false,
  isActive: true,
  featuresText: 'Lead Photographer\nCurated Online Vault',
};

export default function AdminPackagesPage() {
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalMode, setModalMode] = useState(null);
  const [form, setForm] = useState(EMPTY_PKG);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminPackagesApi();
      setPackages(res.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load packages.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setForm(EMPTY_PKG);
    setFeedback('');
    setModalMode('create');
  };

  const openEdit = (p) => {
    setForm({
      name: p.name,
      tagline: p.tagline,
      serviceType: p.service_type,
      category: p.category,
      description: p.description,
      basePrice: String(p.base_price),
      depositPercentage: String(p.deposit_percentage),
      durationHours: String(p.duration_hours),
      deliverablesSummary: p.deliverables_summary,
      turnaroundDays: String(p.turnaround_days),
      coverImageUrl: p.cover_image_url,
      isFeatured: p.is_featured,
      isPopular: p.is_popular,
      isActive: p.is_active,
      featuresText: p.features.map((f) => f.text).join('\n'),
    });
    setFeedback('');
    setModalMode(p);
  };

  const handleCoverUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await uploadPackageCoverApi(file);
      setForm((prev) => ({ ...prev, coverImageUrl: res.data.url }));
    } catch (err) {
      setFeedback(err.message);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback('');
    try {
      const payload = {
        ...form,
        basePrice: Number(form.basePrice),
        depositPercentage: Number(form.depositPercentage),
        durationHours: Number(form.durationHours),
        turnaroundDays: Number(form.turnaroundDays),
        features: form.featuresText
          .split('\n')
          .map((t) => t.trim())
          .filter(Boolean)
          .map((text, idx) => ({ text, isHighlighted: idx < 2 })),
      };
      const res =
        modalMode === 'create'
          ? await createAdminPackageApi(payload)
          : await updateAdminPackageApi(modalMode.id, payload);
      setPackages(res.data || []);
      setModalMode(null);
    } catch (err) {
      setFeedback(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveOrDelete = async (p) => {
    const res = await deleteAdminPackageApi(p.id);
    setPackages(res.data || []);
    setFeedback(res.message);
  };

  return (
    <AdminLayout
      title="Packages & Pricing CRUD"
      breadcrumbs={['Packages']}
      actions={
        <GoldButton variant="gold" size="sm" onClick={openCreate}>
          + Create Package
        </GoldButton>
      }
    >
      {feedback && !modalMode && <div className="alert alert-info small mb-4">{feedback}</div>}
      {loading && <LoadingState dark={false} message="Loading package catalog..." />}
      {error && <ErrorState dark={false} message={error} onRetry={load} />}

      {!loading && !error && (
        <div className="table-responsive bg-white border border-secondary-subtle">
          <table className="table table-hover align-middle mb-0">
            <thead className="small text-uppercase">
              <tr>
                <th>Package</th>
                <th>Discipline</th>
                <th>Price / Deposit</th>
                <th>Bookings</th>
                <th>Visibility</th>
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {packages.map((p) => (
                <tr key={p.id}>
                  <td>
                    <div className="d-flex align-items-center gap-3">
                      <img src={p.cover_image_url} alt={p.name} loading="lazy" className="object-fit-cover" style={{ width: 56, height: 42 }} />
                      <div>
                        <div className="fw-semibold">{p.name}</div>
                        <div className="small text-muted">{p.duration_hours} hrs · {p.turnaround_days}d turnaround</div>
                      </div>
                    </div>
                  </td>
                  <td className="small text-uppercase">{p.service_type} · {p.category}</td>
                  <td>
                    <div className="fw-semibold">{formatCurrency(p.base_price, p.currency)}</div>
                    <div className="small text-muted">{p.deposit_percentage}% deposit</div>
                  </td>
                  <td>{p.bookings_count}</td>
                  <td>
                    <span className={`badge ${p.is_active ? 'bg-success' : 'bg-secondary'} me-1`}>
                      {p.is_active ? 'Published' : 'Archived'}
                    </span>
                    {p.is_featured && <span className="badge bg-dark text-warning">Featured</span>}
                  </td>
                  <td className="text-end">
                    <div className="d-inline-flex gap-1">
                      <GoldButton variant="dark" size="sm" onClick={() => openEdit(p)}>Edit</GoldButton>
                      <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => handleArchiveOrDelete(p)}>
                        {p.bookings_count > 0 ? 'Archive' : 'Delete'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modalMode && (
        <div className="modal fade show d-block fs-modal" tabIndex="-1" style={{ backgroundColor: 'rgba(5,5,7,0.88)' }} onClick={() => setModalMode(null)}>
          <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content">
              <div className="modal-header">
                <h4 className="modal-title font-display text-light">
                  {modalMode === 'create' ? 'Create Package' : `Edit ${modalMode.name}`}
                </h4>
                <button type="button" className="btn-close" onClick={() => setModalMode(null)} />
              </div>
              <form onSubmit={handleSubmit} className="modal-body row g-3">
                {feedback && <div className="alert alert-danger small">{feedback}</div>}
                <div className="col-md-6">
                  <label className="fs-label">Package Name *</label>
                  <input className="fs-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                </div>
                <div className="col-md-6">
                  <label className="fs-label">Tagline *</label>
                  <input className="fs-input" value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} required />
                </div>
                <div className="col-md-4">
                  <label className="fs-label">Service Type</label>
                  <select className="fs-select" value={form.serviceType} onChange={(e) => setForm({ ...form, serviceType: e.target.value })}>
                    <option value="photography">Photography</option>
                    <option value="videography">Videography</option>
                    <option value="combo">Photo + Cinema</option>
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="fs-label">Category *</label>
                  <input className="fs-input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} required />
                </div>
                <div className="col-md-4">
                  <label className="fs-label">Base Price (LKR) *</label>
                  <input type="number" className="fs-input" value={form.basePrice} onChange={(e) => setForm({ ...form, basePrice: e.target.value })} required />
                </div>
                <div className="col-md-4">
                  <label className="fs-label">Deposit %</label>
                  <input type="number" className="fs-input" value={form.depositPercentage} onChange={(e) => setForm({ ...form, depositPercentage: e.target.value })} />
                </div>
                <div className="col-md-4">
                  <label className="fs-label">Hours</label>
                  <input type="number" step="0.5" className="fs-input" value={form.durationHours} onChange={(e) => setForm({ ...form, durationHours: e.target.value })} />
                </div>
                <div className="col-md-4">
                  <label className="fs-label">Turnaround Days</label>
                  <input type="number" className="fs-input" value={form.turnaroundDays} onChange={(e) => setForm({ ...form, turnaroundDays: e.target.value })} />
                </div>
                <div className="col-12">
                  <label className="fs-label">Deliverables Summary *</label>
                  <input className="fs-input" value={form.deliverablesSummary} onChange={(e) => setForm({ ...form, deliverablesSummary: e.target.value })} required />
                </div>
                <div className="col-md-8">
                  <label className="fs-label">Cover Image URL</label>
                  <input className="fs-input" value={form.coverImageUrl} onChange={(e) => setForm({ ...form, coverImageUrl: e.target.value })} />
                </div>
                <div className="col-md-4 d-flex align-items-end">
                  <label className="fs-btn fs-btn-outline-gold fs-btn-sm w-100" style={{ cursor: 'pointer' }}>
                    Upload Cover
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="d-none" onChange={handleCoverUpload} />
                  </label>
                </div>
                <div className="col-12">
                  <label className="fs-label">Description *</label>
                  <textarea rows="2" className="fs-textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
                </div>
                <div className="col-12">
                  <label className="fs-label">Included Services (one per line)</label>
                  <textarea rows="4" className="fs-textarea" value={form.featuresText} onChange={(e) => setForm({ ...form, featuresText: e.target.value })} />
                </div>
                <div className="col-12 d-flex flex-wrap gap-4">
                  <label className="form-check-label d-flex align-items-center gap-2 small">
                    <input type="checkbox" className="form-check-input mt-0" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
                    <span>Published (Active)</span>
                  </label>
                  <label className="form-check-label d-flex align-items-center gap-2 small">
                    <input type="checkbox" className="form-check-input mt-0" checked={form.isFeatured} onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })} />
                    <span>Featured</span>
                  </label>
                  <label className="form-check-label d-flex align-items-center gap-2 small">
                    <input type="checkbox" className="form-check-input mt-0" checked={form.isPopular} onChange={(e) => setForm({ ...form, isPopular: e.target.checked })} />
                    <span>Popular Badge</span>
                  </label>
                </div>
                <div className="col-12 d-flex justify-content-end">
                  <GoldButton type="submit" variant="gold" size="sm" disabled={saving}>
                    {saving ? 'Saving...' : 'Save Package'}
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
