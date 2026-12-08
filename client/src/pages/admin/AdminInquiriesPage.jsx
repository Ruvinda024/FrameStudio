import React, { useCallback, useEffect, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import GoldButton from '../../components/common/GoldButton';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateFeedback';
import { fetchAdminInquiriesApi, updateAdminInquiryApi } from '../../services/adminApi';

export default function AdminInquiriesPage() {
  const [inquiries, setInquiries] = useState([]);
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [notes, setNotes] = useState('');
  const [nextStatus, setNextStatus] = useState('in_progress');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminInquiriesApi({ status, search });
      setInquiries(res.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load inquiries.');
    } finally {
      setLoading(false);
    }
  }, [status, search]);

  useEffect(() => {
    load();
  }, [load]);

  const openInquiry = async (inq) => {
    setSelected(inq);
    setNotes(inq.admin_notes || '');
    setNextStatus(inq.status);
    if (!inq.is_read) {
      const res = await updateAdminInquiryApi(inq.id, { isRead: true });
      setInquiries(res.data || []);
    }
  };

  const saveInquiry = async (e) => {
    e.preventDefault();
    if (!selected) return;
    const res = await updateAdminInquiryApi(selected.id, {
      status: nextStatus,
      adminNotes: notes,
      isRead: true,
    });
    setInquiries(res.data || []);
    setSelected(null);
  };

  const toggleRead = async (inq) => {
    const res = await updateAdminInquiryApi(inq.id, { isRead: !inq.is_read });
    setInquiries(res.data || []);
  };

  return (
    <AdminLayout title="Contact Inquiries Inbox" breadcrumbs={['Contact Inquiries']}>
      <div className="p-3 bg-white border border-secondary-subtle mb-4 row g-2 align-items-end mx-0">
        <div className="col-md-6">
          <label className="fs-label">Search Name, Email or Subject</label>
          <input className="fs-input py-2" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search inquiries..." />
        </div>
        <div className="col-md-4">
          <label className="fs-label">Status</label>
          <select className="fs-select py-2" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All</option>
            <option value="new">New</option>
            <option value="in_progress">In Progress</option>
            <option value="replied">Replied</option>
            <option value="archived">Archived</option>
          </select>
        </div>
        <div className="col-md-2 d-grid">
          <GoldButton variant="dark" size="sm" onClick={load}>Refresh</GoldButton>
        </div>
      </div>

      {loading && <LoadingState dark={false} message="Loading inquiries..." />}
      {error && <ErrorState dark={false} message={error} onRetry={load} />}
      {!loading && !error && inquiries.length === 0 && <EmptyState dark={false} title="No contact inquiries found" />}

      {!loading && !error && inquiries.length > 0 && (
        <div className="table-responsive bg-white border border-secondary-subtle">
          <table className="table table-hover align-middle mb-0">
            <thead className="small text-uppercase">
              <tr>
                <th>Sender</th>
                <th>Subject &amp; Service</th>
                <th>Preferred Date</th>
                <th>Status</th>
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {inquiries.map((inq) => (
                <tr key={inq.id} className={!inq.is_read ? 'fw-semibold' : ''}>
                  <td>
                    <div>{!inq.is_read && <span className="badge bg-warning text-dark me-1">New</span>}{inq.full_name}</div>
                    <div className="small text-muted">{inq.email}</div>
                  </td>
                  <td>
                    <div>{inq.subject}</div>
                    <div className="small text-muted">{inq.service_interest || 'General'}</div>
                  </td>
                  <td className="small">{inq.preferred_date || '—'}</td>
                  <td><span className="badge bg-dark text-warning">{inq.status}</span></td>
                  <td className="text-end">
                    <div className="d-inline-flex gap-1">
                      <button className="btn btn-sm btn-outline-secondary" onClick={() => toggleRead(inq)}>
                        {inq.is_read ? 'Mark Unread' : 'Mark Read'}
                      </button>
                      <GoldButton variant="dark" size="sm" onClick={() => openInquiry(inq)}>Open</GoldButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <div className="modal fade show d-block fs-modal" tabIndex="-1" style={{ backgroundColor: 'rgba(5,5,7,0.86)' }} onClick={() => setSelected(null)}>
          <div className="modal-dialog modal-lg modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content">
              <div className="modal-header">
                <h4 className="modal-title font-display text-light">{selected.subject}</h4>
                <button type="button" className="btn-close" onClick={() => setSelected(null)} />
              </div>
              <form onSubmit={saveInquiry} className="modal-body d-flex flex-column gap-3">
                <div className="small text-secondary">
                  From: <strong className="text-light">{selected.full_name}</strong> ({selected.email}, {selected.phone || 'no phone'})
                </div>
                <div className="p-3 border border-secondary-subtle bg-black small text-light">{selected.message}</div>
                <div>
                  <label className="fs-label">Inquiry Status</label>
                  <select className="fs-select" value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
                    <option value="new">New</option>
                    <option value="in_progress">In Progress</option>
                    <option value="replied">Replied</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
                <div>
                  <label className="fs-label">Internal Studio Notes</label>
                  <textarea rows="3" className="fs-textarea" value={notes} onChange={(e) => setNotes(e.target.value)} />
                </div>
                <GoldButton type="submit" variant="gold" size="sm">Save &amp; Update Status</GoldButton>
              </form>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
