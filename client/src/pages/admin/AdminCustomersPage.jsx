import React, { useCallback, useEffect, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import GoldButton from '../../components/common/GoldButton';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateFeedback';
import {
  fetchAdminCustomerDetailApi,
  fetchAdminCustomersApi,
  updateAdminCustomerApi,
} from '../../services/adminApi';
import { formatCurrency } from '../../services/api';

export default function AdminCustomersPage() {
  const [data, setData] = useState({ items: [], pagination: { page: 1, totalPages: 1 } });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [verified, setVerified] = useState('all');
  const [page, setPage] = useState(1);

  const [detail, setDetail] = useState(null);
  const [editForm, setEditForm] = useState({ fullName: '', phone: '', city: '', status: 'active' });
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminCustomersApi({ search, status, verified, page });
      setData(res.data);
    } catch (err) {
      setError(err.message || 'Unable to load customers.');
    } finally {
      setLoading(false);
    }
  }, [search, status, verified, page]);

  useEffect(() => {
    load();
  }, [load]);

  const openCustomer = async (id) => {
    setFeedback('');
    const res = await fetchAdminCustomerDetailApi(id);
    setDetail(res.data);
    const c = res.data.customer;
    setEditForm({
      fullName: c.full_name || '',
      phone: c.phone || '',
      city: c.city || '',
      status: c.status || 'active',
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!detail) return;
    setSaving(true);
    setFeedback('');
    try {
      const res = await updateAdminCustomerApi(detail.customer.id, editForm);
      setDetail(res.data);
      setFeedback('Customer updated successfully.');
      await load();
    } catch (err) {
      setFeedback(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout title="Customer Directory" breadcrumbs={['Customers']}>
      <div className="p-3 bg-white border border-secondary-subtle mb-4">
        <div className="row g-2 align-items-end">
          <div className="col-md-5">
            <label className="fs-label">Search Name, Email or Phone</label>
            <input
              type="search"
              className="fs-input py-2"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search customers..."
            />
          </div>
          <div className="col-md-3">
            <label className="fs-label">Account Status</label>
            <select className="fs-select py-2" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
              <option value="all">All</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>
          <div className="col-md-2">
            <label className="fs-label">Email Verified</label>
            <select className="fs-select py-2" value={verified} onChange={(e) => { setVerified(e.target.value); setPage(1); }}>
              <option value="all">All</option>
              <option value="true">Verified</option>
              <option value="false">Unverified</option>
            </select>
          </div>
          <div className="col-md-2 d-grid">
            <GoldButton variant="dark" size="sm" onClick={load}>Refresh</GoldButton>
          </div>
        </div>
      </div>

      {loading && <LoadingState dark={false} message="Loading customer directory..." />}
      {error && <ErrorState dark={false} message={error} onRetry={load} />}
      {!loading && !error && data.items.length === 0 && (
        <EmptyState dark={false} title="No matching customers found" />
      )}

      {!loading && !error && data.items.length > 0 && (
        <>
          <div className="table-responsive bg-white border border-secondary-subtle mb-3">
            <table className="table table-hover align-middle mb-0">
              <thead className="small text-uppercase">
                <tr>
                  <th>Customer</th>
                  <th>Phone &amp; City</th>
                  <th>Bookings</th>
                  <th>Total Paid</th>
                  <th>Status</th>
                  <th className="text-end">Action</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div className="fw-semibold">{c.full_name || '—'}</div>
                      <div className="small text-muted">{c.email}</div>
                    </td>
                    <td className="small">
                      <div>{c.phone || '—'}</div>
                      <div className="text-muted">{c.city || 'Sri Lanka'}</div>
                    </td>
                    <td>{c.bookings_count}</td>
                    <td className="fw-semibold">{formatCurrency(c.total_spent)}</td>
                    <td>
                      <span className={`badge ${c.status === 'active' ? 'bg-success' : 'bg-danger'} me-1`}>
                        {c.status}
                      </span>
                      <span className={`badge ${c.is_email_verified ? 'bg-dark text-warning' : 'bg-light text-dark border'}`}>
                        {c.is_email_verified ? 'Verified' : 'Unverified'}
                      </span>
                    </td>
                    <td className="text-end">
                      <GoldButton variant="outline-dark" size="sm" onClick={() => openCustomer(c.id)}>
                        Inspect / Edit
                      </GoldButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="d-flex justify-content-between align-items-center small">
            <span>Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total} customers)</span>
            <div className="d-flex gap-2">
              <button className="btn btn-sm btn-outline-dark" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</button>
              <button className="btn btn-sm btn-outline-dark" disabled={page >= data.pagination.totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
            </div>
          </div>
        </>
      )}

      {detail && (
        <div className="modal fade show d-block fs-modal" tabIndex="-1" style={{ backgroundColor: 'rgba(5,5,7,0.86)' }} onClick={() => setDetail(null)}>
          <div className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content">
              <div className="modal-header">
                <h4 className="modal-title font-display text-light">
                  {detail.customer.full_name} ({detail.customer.email})
                </h4>
                <button type="button" className="btn-close" onClick={() => setDetail(null)} />
              </div>
              <div className="modal-body">
                {feedback && <div className="alert alert-info small">{feedback}</div>}
                <div className="row g-4">
                  <div className="col-lg-5">
                    <form onSubmit={handleSave} className="d-flex flex-column gap-3">
                      <div>
                        <label className="fs-label">Full Name</label>
                        <input className="fs-input" value={editForm.fullName} onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })} required />
                      </div>
                      <div>
                        <label className="fs-label">Phone</label>
                        <input className="fs-input" value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} />
                      </div>
                      <div>
                        <label className="fs-label">City</label>
                        <input className="fs-input" value={editForm.city} onChange={(e) => setEditForm({ ...editForm, city: e.target.value })} />
                      </div>
                      <div>
                        <label className="fs-label">Account Status</label>
                        <select className="fs-select" value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}>
                          <option value="active">Active</option>
                          <option value="suspended">Suspended (Deactivated)</option>
                        </select>
                      </div>
                      <GoldButton type="submit" variant="gold" size="sm" disabled={saving}>
                        {saving ? 'Saving...' : 'Save Customer Changes'}
                      </GoldButton>
                    </form>
                  </div>
                  <div className="col-lg-7 small">
                    <h6 className="fs-text-gold text-uppercase">Bookings ({detail.bookings.length})</h6>
                    <ul className="list-unstyled mb-3">
                      {detail.bookings.map((b) => (
                        <li key={b.id} className="py-1 border-bottom border-secondary-subtle d-flex justify-content-between">
                          <span>{b.order_code} · {b.package_name} ({b.event_date})</span>
                          <span>{formatCurrency(b.amount_paid, b.currency)} / {formatCurrency(b.total_amount, b.currency)}</span>
                        </li>
                      ))}
                    </ul>
                    <h6 className="fs-text-gold text-uppercase">Galleries ({detail.galleries.length})</h6>
                    <ul className="list-unstyled mb-3">
                      {detail.galleries.map((g) => (
                        <li key={g.id} className="py-1 border-bottom border-secondary-subtle">
                          {g.title} — {g.review_status}
                        </li>
                      ))}
                    </ul>
                    <h6 className="fs-text-gold text-uppercase">Recent Account Activity</h6>
                    <ul className="list-unstyled mb-0">
                      {detail.activities.slice(0, 6).map((a) => (
                        <li key={a.id} className="py-1 text-secondary">
                          {a.action} · {new Date(a.created_at).toLocaleString()}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
