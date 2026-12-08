import React, { useCallback, useEffect, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import GoldButton from '../../components/common/GoldButton';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateFeedback';
import { fetchAdminReviewsApi, updateAdminReviewApi } from '../../services/adminApi';

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState([]);
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminReviewsApi({ status, search });
      setReviews(res.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load reviews.');
    } finally {
      setLoading(false);
    }
  }, [status, search]);

  useEffect(() => {
    load();
  }, [load]);

  const handleModerate = async (id, patch) => {
    const res = await updateAdminReviewApi(id, patch);
    setReviews(res.data || []);
  };

  return (
    <AdminLayout title="Reviews & Testimonials Moderation" breadcrumbs={['Reviews']}>
      <div className="p-3 bg-white border border-secondary-subtle mb-4 row g-2 align-items-end mx-0">
        <div className="col-md-6">
          <label className="fs-label">Search Reviewer or Headline</label>
          <input className="fs-input py-2" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search..." />
        </div>
        <div className="col-md-4">
          <label className="fs-label">Moderation Status</label>
          <select className="fs-select py-2" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
        <div className="col-md-2 d-grid">
          <GoldButton variant="dark" size="sm" onClick={load}>Refresh</GoldButton>
        </div>
      </div>

      {loading && <LoadingState dark={false} message="Loading customer reviews..." />}
      {error && <ErrorState dark={false} message={error} onRetry={load} />}
      {!loading && !error && reviews.length === 0 && <EmptyState dark={false} title="No reviews match this filter" />}

      {!loading && !error && reviews.length > 0 && (
        <div className="row g-3">
          {reviews.map((r) => (
            <div className="col-md-6" key={r.id}>
              <div className="p-4 bg-white border border-secondary-subtle h-100 d-flex flex-column">
                <div className="d-flex justify-content-between align-items-start mb-2">
                  <div>
                    <div className="fw-semibold">{r.reviewer_name}</div>
                    <div className="small text-muted">{r.event_label || r.reviewer_role} · {r.package_name || 'Studio'}</div>
                  </div>
                  <span className={`badge ${r.status === 'approved' ? 'bg-success' : r.status === 'rejected' ? 'bg-danger' : 'bg-warning text-dark'}`}>
                    {r.status}
                  </span>
                </div>
                <div className="text-warning small mb-2">{'★'.repeat(r.rating)}</div>
                <h3 className="h6 mb-1">{r.headline}</h3>
                <p className="small text-muted flex-grow-1">{r.comment}</p>
                <div className="pt-3 border-top border-secondary-subtle d-flex flex-wrap gap-2 justify-content-between">
                  <div className="d-flex gap-1">
                    <button className="btn btn-sm btn-success" onClick={() => handleModerate(r.id, { status: 'approved' })}>Approve</button>
                    <button className="btn btn-sm btn-outline-danger" onClick={() => handleModerate(r.id, { status: 'rejected' })}>Reject</button>
                  </div>
                  <button
                    className={`btn btn-sm ${r.is_featured ? 'btn-dark text-warning' : 'btn-outline-dark'}`}
                    onClick={() => handleModerate(r.id, { isFeatured: !r.is_featured })}
                  >
                    {r.is_featured ? '★ Featured' : 'Feature on Home'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </AdminLayout>
  );
}
