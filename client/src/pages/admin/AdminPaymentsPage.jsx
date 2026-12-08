import React, { useCallback, useEffect, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import GoldButton from '../../components/common/GoldButton';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateFeedback';
import {
  createRefundRequestApi,
  fetchAdminPaymentsApi,
  reviewRefundRequestApi,
} from '../../services/adminApi';
import { formatCurrency, getInvoicePdfUrl } from '../../services/api';

export default function AdminPaymentsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [refundModalPay, setRefundModalPay] = useState(null);
  const [refundForm, setRefundForm] = useState({ requestedAmount: '', reason: '' });
  const [feedback, setFeedback] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminPaymentsApi({ status, search, page });
      setData(res.data);
    } catch (err) {
      setError(err.message || 'Unable to load payments.');
    } finally {
      setLoading(false);
    }
  }, [status, search, page]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreateRefund = async (e) => {
    e.preventDefault();
    if (!refundModalPay) return;
    try {
      const res = await createRefundRequestApi(refundModalPay.id, {
        requestedAmount: Number(refundForm.requestedAmount),
        reason: refundForm.reason,
      });
      setData(res.data);
      setRefundModalPay(null);
      setFeedback('Refund request recorded.');
    } catch (err) {
      setFeedback(err.message);
    }
  };

  const handleReviewRefund = async (id, nextStatus) => {
    const res = await reviewRefundRequestApi(id, { status: nextStatus });
    setData(res.data);
    setFeedback(`Refund request #${id} marked ${nextStatus}.`);
  };

  const s = data?.summary || {};

  return (
    <AdminLayout title="Payments, Invoices & Refunds" breadcrumbs={['Payments & Refunds']}>
      {feedback && <div className="alert alert-info small mb-4">{feedback}</div>}

      {loading && <LoadingState dark={false} message="Loading payment records..." />}
      {error && <ErrorState dark={false} message={error} onRetry={load} />}

      {!loading && !error && data && (
        <>
          <div className="row g-3 mb-4">
            {[
              { label: 'Verified Revenue', val: formatCurrency(s.totalVerifiedRevenue), dark: true },
              { label: 'Pending / Initiated', val: formatCurrency(s.pendingAmount) },
              { label: 'Failed Transactions', val: formatCurrency(s.failedAmount) },
              { label: 'Outstanding Balances', val: formatCurrency(s.totalOutstandingBalances) },
            ].map((k) => (
              <div className="col-md-6 col-xl-3" key={k.label}>
                <div className={`p-4 border h-100 ${k.dark ? 'bg-black text-light border-warning-subtle' : 'bg-white border-secondary-subtle'}`}>
                  <div className="small text-uppercase text-muted mb-1">{k.label}</div>
                  <div className={`font-display fs-3 ${k.dark ? 'fs-text-gold' : ''}`}>{k.val}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="p-3 bg-white border border-secondary-subtle mb-4 row g-2 align-items-end mx-0">
            <div className="col-md-6">
              <label className="fs-label">Search Order, Receipt or Email</label>
              <input className="fs-input py-2" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="PH-..., RCP-..., FS-..." />
            </div>
            <div className="col-md-4">
              <label className="fs-label">Payment Status</label>
              <select className="fs-select py-2" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
                <option value="all">All</option>
                <option value="succeeded">Succeeded (Verified)</option>
                <option value="pending">Pending</option>
                <option value="initiated">Initiated</option>
                <option value="failed">Failed</option>
                <option value="cancelled">Cancelled</option>
                <option value="refunded">Refunded</option>
              </select>
            </div>
            <div className="col-md-2 d-grid">
              <GoldButton variant="dark" size="sm" onClick={load}>Filter</GoldButton>
            </div>
          </div>

          <div className="table-responsive bg-white border border-secondary-subtle mb-4">
            <table className="table table-hover align-middle mb-0">
              <thead className="small text-uppercase">
                <tr>
                  <th>Gateway Ref / Receipt</th>
                  <th>Booking &amp; Client</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.payments.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div className="fw-semibold">{p.merchant_order_id}</div>
                      <div className="small text-muted">{p.receipt_number || 'No receipt'} · {p.payment_type}</div>
                    </td>
                    <td className="small">
                      <div className="fw-medium">{p.order_code} · {p.contact_name}</div>
                      <div className="text-muted">Balance: {formatCurrency(p.balance_due, p.currency)}</div>
                    </td>
                    <td className="fw-semibold">{formatCurrency(p.amount, p.currency)}</td>
                    <td>
                      <span className={`badge ${p.status === 'succeeded' ? 'bg-success' : p.status === 'failed' ? 'bg-danger' : 'bg-secondary'}`}>
                        {p.status}
                      </span>
                    </td>
                    <td className="text-end">
                      <div className="d-inline-flex gap-1">
                        {p.invoice_number && (
                          <a href={getInvoicePdfUrl(p.invoice_number)} className="btn btn-sm btn-outline-dark">PDF</a>
                        )}
                        {p.status === 'succeeded' && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            onClick={() => {
                              setRefundModalPay(p);
                              setRefundForm({ requestedAmount: String(p.amount), reason: '' });
                            }}
                          >
                            Refund
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {data.payments.length === 0 && (
                  <tr><td colSpan="5" className="text-center py-4 text-muted">No payments match this filter.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Refund Requests Queue */}
          <h2 className="h4 mb-3">Refund Requests</h2>
          {data.refundRequests.length === 0 ? (
            <EmptyState dark={false} icon="bi-arrow-return-left" title="No refund requests logged" />
          ) : (
            <div className="table-responsive bg-white border border-secondary-subtle">
              <table className="table align-middle mb-0 small">
                <thead className="table-light">
                  <tr>
                    <th>ID / Booking</th>
                    <th>Customer</th>
                    <th>Amount</th>
                    <th>Reason</th>
                    <th>Status</th>
                    <th className="text-end">Review</th>
                  </tr>
                </thead>
                <tbody>
                  {data.refundRequests.map((rr) => (
                    <tr key={rr.id}>
                      <td>#{rr.id} · {rr.order_code}</td>
                      <td>{rr.customer_name}</td>
                      <td className="fw-semibold">{formatCurrency(rr.requested_amount, rr.currency)}</td>
                      <td>{rr.reason}</td>
                      <td><span className="badge bg-dark text-warning">{rr.status}</span></td>
                      <td className="text-end">
                        {rr.status === 'pending' && (
                          <div className="d-inline-flex gap-1">
                            <button className="btn btn-sm btn-success" onClick={() => handleReviewRefund(rr.id, 'processed')}>Process</button>
                            <button className="btn btn-sm btn-outline-danger" onClick={() => handleReviewRefund(rr.id, 'rejected')}>Reject</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {refundModalPay && (
        <div className="modal fade show d-block fs-modal" tabIndex="-1" style={{ backgroundColor: 'rgba(5,5,7,0.86)' }} onClick={() => setRefundModalPay(null)}>
          <div className="modal-dialog modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title font-display text-light">Create Refund Request ({refundModalPay.merchant_order_id})</h5>
                <button type="button" className="btn-close" onClick={() => setRefundModalPay(null)} />
              </div>
              <form onSubmit={handleCreateRefund} className="modal-body d-flex flex-column gap-3">
                <div>
                  <label className="fs-label">Requested Amount</label>
                  <input type="number" step="0.01" className="fs-input" value={refundForm.requestedAmount} onChange={(e) => setRefundForm({ ...refundForm, requestedAmount: e.target.value })} required />
                </div>
                <div>
                  <label className="fs-label">Reason *</label>
                  <textarea rows="3" className="fs-textarea" value={refundForm.reason} onChange={(e) => setRefundForm({ ...refundForm, reason: e.target.value })} required />
                </div>
                <GoldButton type="submit" variant="gold" size="sm">Log Refund Request</GoldButton>
              </form>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
