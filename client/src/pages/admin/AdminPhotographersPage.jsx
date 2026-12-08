import React, { useCallback, useEffect, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import GoldButton from '../../components/common/GoldButton';
import { ErrorState, LoadingState } from '../../components/common/StateFeedback';
import {
  createAdminPhotographerApi,
  fetchAdminPhotographersFullApi,
  updateAdminPhotographerApi,
} from '../../services/adminApi';

const EMPTY_FORM = {
  displayName: '',
  title: '',
  specialty: 'photography',
  bio: '',
  yearsExperience: 5,
  portraitUrl: '',
  awardsSummary: '',
  accountEmail: '',
  accountPassword: '',
  isFeatured: true,
  isActive: true,
};

export default function AdminPhotographersPage() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalMode, setModalMode] = useState(null); // null | 'create' | photographer obj
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminPhotographersFullApi();
      setList(res.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load photographers.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setFeedback('');
    setModalMode('create');
  };

  const openEdit = (p) => {
    setForm({
      displayName: p.display_name,
      title: p.title,
      specialty: p.specialty,
      bio: p.bio,
      yearsExperience: p.years_experience,
      portraitUrl: p.portrait_url,
      awardsSummary: p.awards_summary || '',
      accountEmail: '',
      accountPassword: '',
      isFeatured: p.is_featured,
      isActive: p.is_active,
    });
    setFeedback('');
    setModalMode(p);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback('');
    try {
      const res =
        modalMode === 'create'
          ? await createAdminPhotographerApi(form)
          : await updateAdminPhotographerApi(modalMode.id, form);
      setList(res.data || []);
      setModalMode(null);
    } catch (err) {
      setFeedback(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout
      title="Photographer Collective"
      breadcrumbs={['Photographers']}
      actions={
        <GoldButton variant="gold" size="sm" onClick={openCreate}>
          + Add Photographer
        </GoldButton>
      }
    >
      {loading && <LoadingState dark={false} message="Loading studio artists..." />}
      {error && <ErrorState dark={false} message={error} onRetry={load} />}

      {!loading && !error && (
        <div className="row g-4">
          {list.map((p) => (
            <div className="col-md-6 col-xl-4" key={p.id}>
              <div className="bg-white border border-secondary-subtle h-100 d-flex flex-column">
                <div className="d-flex gap-3 p-4">
                  <img
                    src={p.portrait_url}
                    alt={p.display_name}
                    className="rounded-circle object-fit-cover flex-shrink-0"
                    style={{ width: 72, height: 72 }}
                  />
                  <div>
                    <div className="small text-uppercase fs-text-gold fw-semibold">{p.specialty}</div>
                    <h2 className="h5 mb-0">{p.display_name}</h2>
                    <div className="small text-muted">{p.title}</div>
                  </div>
                </div>

                <div className="px-4 pb-3 small text-muted flex-grow-1">
                  <div className="d-flex justify-content-between py-1 border-top border-secondary-subtle">
                    <span>Assigned Events</span><strong>{p.assigned_events}</strong>
                  </div>
                  <div className="d-flex justify-content-between py-1 border-top border-secondary-subtle">
                    <span>Completed</span><strong>{p.completed_events}</strong>
                  </div>
                  <div className="d-flex justify-content-between py-1 border-top border-secondary-subtle">
                    <span>Galleries / Assets</span><strong>{p.galleries_count} / {p.uploaded_assets}</strong>
                  </div>
                  <div className="d-flex justify-content-between py-1 border-top border-secondary-subtle">
                    <span>Account</span>
                    <span>{p.account_email || 'Profile Only'}</span>
                  </div>
                </div>

                <div className="p-3 bg-light border-top border-secondary-subtle d-flex justify-content-between align-items-center">
                  <span className={`badge ${p.is_active ? 'bg-success' : 'bg-danger'}`}>
                    {p.is_active ? 'Active' : 'Inactive'}
                  </span>
                  <GoldButton variant="dark" size="sm" onClick={() => openEdit(p)}>
                    Edit Artist
                  </GoldButton>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalMode && (
        <div className="modal fade show d-block fs-modal" tabIndex="-1" style={{ backgroundColor: 'rgba(5,5,7,0.88)' }} onClick={() => setModalMode(null)}>
          <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content">
              <div className="modal-header">
                <h4 className="modal-title font-display text-light">
                  {modalMode === 'create' ? 'Add New Photographer' : `Edit ${modalMode.display_name}`}
                </h4>
                <button type="button" className="btn-close" onClick={() => setModalMode(null)} />
              </div>
              <form onSubmit={handleSubmit} className="modal-body row g-3">
                {feedback && <div className="alert alert-danger small">{feedback}</div>}
                <div className="col-md-6">
                  <label className="fs-label">Display Name *</label>
                  <input className="fs-input" value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} required />
                </div>
                <div className="col-md-6">
                  <label className="fs-label">Title *</label>
                  <input className="fs-input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
                </div>
                <div className="col-md-6">
                  <label className="fs-label">Specialty</label>
                  <select className="fs-select" value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })}>
                    <option value="photography">Photography</option>
                    <option value="videography">Videography</option>
                    <option value="hybrid">Hybrid</option>
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="fs-label">Years Experience</label>
                  <input type="number" className="fs-input" value={form.yearsExperience} onChange={(e) => setForm({ ...form, yearsExperience: e.target.value })} />
                </div>
                <div className="col-12">
                  <label className="fs-label">Portrait Image URL</label>
                  <input className="fs-input" value={form.portraitUrl} onChange={(e) => setForm({ ...form, portraitUrl: e.target.value })} placeholder="https://..." />
                </div>
                <div className="col-12">
                  <label className="fs-label">Biography *</label>
                  <textarea rows="3" className="fs-textarea" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} required />
                </div>
                {modalMode === 'create' && (
                  <>
                    <div className="col-md-6">
                      <label className="fs-label">Login Account Email (Optional)</label>
                      <input type="email" className="fs-input" value={form.accountEmail} onChange={(e) => setForm({ ...form, accountEmail: e.target.value })} />
                    </div>
                    <div className="col-md-6">
                      <label className="fs-label">Initial Password (Optional)</label>
                      <input type="password" className="fs-input" value={form.accountPassword} onChange={(e) => setForm({ ...form, accountPassword: e.target.value })} />
                    </div>
                  </>
                )}
                <div className="col-12 d-flex gap-4">
                  <label className="form-check-label d-flex align-items-center gap-2 small">
                    <input type="checkbox" className="form-check-input mt-0" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
                    <span>Active</span>
                  </label>
                  <label className="form-check-label d-flex align-items-center gap-2 small">
                    <input type="checkbox" className="form-check-input mt-0" checked={form.isFeatured} onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })} />
                    <span>Featured on Homepage</span>
                  </label>
                </div>
                <div className="col-12 d-flex justify-content-end pt-2">
                  <GoldButton type="submit" variant="gold" size="sm" disabled={saving}>
                    {saving ? 'Saving...' : 'Save Photographer'}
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
