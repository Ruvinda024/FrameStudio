import React, { useCallback, useEffect, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import GoldButton from '../../components/common/GoldButton';
import { ErrorState, LoadingState } from '../../components/common/StateFeedback';
import { fetchAuditLogsApi } from '../../services/adminApi';

export default function AdminAuditLogsPage() {
  const [data, setData] = useState({ items: [], pagination: { page: 1, totalPages: 1 } });
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAuditLogsApi({ search, action, page });
      setData(res.data);
    } catch (err) {
      setError(err.message || 'Unable to load audit logs.');
    } finally {
      setLoading(false);
    }
  }, [search, action, page]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <AdminLayout title="Security & Operational Audit Logs" breadcrumbs={['Audit Logs']}>
      <div className="p-3 bg-white border border-secondary-subtle mb-4 row g-2 align-items-end mx-0">
        <div className="col-md-6">
          <label className="fs-label">Search Action, Entity or Actor Email</label>
          <input className="fs-input py-2" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search logs..." />
        </div>
        <div className="col-md-4">
          <label className="fs-label">Action Category</label>
          <select className="fs-select py-2" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }}>
            <option value="all">All Events</option>
            <option value="auth.">Authentication</option>
            <option value="booking.">Bookings</option>
            <option value="payment.">Payments</option>
            <option value="admin.">Admin Operations</option>
            <option value="profile.">Profiles</option>
          </select>
        </div>
        <div className="col-md-2 d-grid">
          <GoldButton variant="dark" size="sm" onClick={load}>Refresh</GoldButton>
        </div>
      </div>

      {loading && <LoadingState dark={false} message="Loading audit log trail..." />}
      {error && <ErrorState dark={false} message={error} onRetry={load} />}

      {!loading && !error && (
        <>
          <div className="table-responsive bg-white border border-secondary-subtle mb-3">
            <table className="table table-sm table-hover align-middle mb-0 small">
              <thead className="text-uppercase">
                <tr>
                  <th>Timestamp</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Entity</th>
                  <th>IP</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((log) => (
                  <tr key={log.id}>
                    <td>{new Date(log.created_at).toLocaleString()}</td>
                    <td>{log.actor_email || 'System'} ({log.actor_role || 'sys'})</td>
                    <td className="fw-semibold">{log.action}</td>
                    <td>{log.entity_type} #{log.entity_id || '—'}</td>
                    <td className="text-muted">{log.ip_address || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="d-flex justify-content-between align-items-center small">
            <span>Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total} events)</span>
            <div className="d-flex gap-2">
              <button className="btn btn-sm btn-outline-dark" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</button>
              <button className="btn btn-sm btn-outline-dark" disabled={page >= data.pagination.totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
            </div>
          </div>
        </>
      )}
    </AdminLayout>
  );
}
