import React, { useCallback, useEffect, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import GoldButton from '../../components/common/GoldButton';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateFeedback';
import {
  assignAdminPhotographerApi,
  fetchAdminBookingDetailApi,
  fetchAdminBookingsApi,
  fetchAdminPhotographersApi,
  formatCurrency,
  getInvoicePdfUrl,
  reviewAdminCancellationApi,
  updateAdminBookingStatusApi,
  updateAdminScheduleApi,
} from '../../services/api';

const WORKFLOW_OPTIONS = [
  'pending_payment',
  'confirmed',
  'photographer_assigned',
  'event_completed',
  'editing',
  'gallery_delivered',
  'cancelled',
];

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [photographers, setPhotographers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [workflowFilter, setWorkflowFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');

  const [selected, setSelected] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionFeedback, setActionFeedback] = useState({ type: '', text: '' });

  const [nextStatus, setNextStatus] = useState('confirmed');
  const [selectedPhotographerId, setSelectedPhotographerId] = useState('');
  const [scheduleForm, setScheduleForm] = useState({ eventDate: '', eventStartTime: '', eventLocation: '' });

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [bkRes, phRes] = await Promise.all([
        fetchAdminBookingsApi({ search, workflowStatus: workflowFilter, paymentStatus: paymentFilter }),
        fetchAdminPhotographersApi(),
      ]);
      setBookings(bkRes.data || []);
      setPhotographers(phRes.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load admin bookings.');
    } finally {
      setLoading(false);
    }
  }, [search, workflowFilter, paymentFilter]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const openInspector = async (orderCode) => {
    setActionFeedback({ type: '', text: '' });
    try {
      const res = await fetchAdminBookingDetailApi(orderCode);
      const bk = res.data;
      setSelected(bk);
      setNextStatus(bk.workflow_status);
      setSelectedPhotographerId(bk.photographer_id ? String(bk.photographer_id) : '');
      setScheduleForm({
        eventDate: bk.event_date,
        eventStartTime: String(bk.event_start_time).slice(0, 5),
        eventLocation: bk.event_location,
      });
    } catch (err) {
      setError(err.message);
    }
  };

  const runAdminAction = async (fn) => {
    setActionBusy(true);
    setActionFeedback({ type: '', text: '' });
    try {
      const res = await fn();
      setSelected(res.data);
      setActionFeedback({ type: 'success', text: res.message });
      await loadAdminData();
    } catch (err) {
      setActionFeedback({ type: 'danger', text: err.message || 'Action failed.' });
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <AdminLayout
      title="Booking & Schedule Management"
      breadcrumbs={[{ label: 'Bookings & Schedules' }]}
    >
      <section className="fs-surface-ivory p-3 p-md-4 border border-secondary-subtle">
        <div className="container-fluid px-0">
          <div className="p-4 bg-white border border-secondary-subtle mb-4">
            <div className="row g-3 align-items-end">
              <div className="col-md-5">
                <label htmlFor="admSearch" className="fs-label">Search Order, Customer or Venue</label>
                <input
                  id="admSearch"
                  type="search"
                  className="fs-input py-2"
                  placeholder="Order code, email, venue..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="col-md-3">
                <label htmlFor="admWorkflow" className="fs-label">Workflow Status</label>
                <select
                  id="admWorkflow"
                  className="fs-select py-2"
                  value={workflowFilter}
                  onChange={(e) => setWorkflowFilter(e.target.value)}
                >
                  <option value="all">All Statuses</option>
                  {WORKFLOW_OPTIONS.map((st) => (
                    <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
                  ))}
                </select>
              </div>
              <div className="col-md-2">
                <label htmlFor="admPayment" className="fs-label">Payment</label>
                <select
                  id="admPayment"
                  className="fs-select py-2"
                  value={paymentFilter}
                  onChange={(e) => setPaymentFilter(e.target.value)}
                >
                  <option value="all">All</option>
                  <option value="unpaid">Unpaid</option>
                  <option value="deposit_paid">Deposit Paid</option>
                  <option value="paid">Paid</option>
                </select>
              </div>
              <div className="col-md-2 d-grid">
                <GoldButton variant="dark" size="sm" onClick={loadAdminData}>
                  Refresh
                </GoldButton>
              </div>
            </div>
          </div>

          {loading && <LoadingState dark={false} message="Loading studio bookings..." />}
          {error && <ErrorState dark={false} message={error} onRetry={loadAdminData} />}
          {!loading && !error && bookings.length === 0 && (
            <EmptyState
              dark={false}
              title="No matching bookings found"
              actionLabel="Clear Filters"
              onAction={() => {
                setSearch('');
                setWorkflowFilter('all');
                setPaymentFilter('all');
              }}
            />
          )}

          {!loading && !error && bookings.length > 0 && (
            <div className="table-responsive bg-white border border-secondary-subtle">
              <table className="table table-hover align-middle mb-0">
                <thead className="small text-uppercase">
                  <tr>
                    <th>Order</th>
                    <th>Client</th>
                    <th>Package &amp; Date</th>
                    <th>Artist</th>
                    <th>Financials</th>
                    <th>Status</th>
                    <th className="text-end">Manage</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.map((bk) => (
                    <tr key={bk.id}>
                      <td>
                        <div className="fw-semibold">{bk.order_code}</div>
                        <div className="small text-muted">{bk.invoice_number}</div>
                      </td>
                      <td>
                        <div className="fw-medium">{bk.contact_name}</div>
                        <div className="small text-muted">{bk.contact_email}</div>
                      </td>
                      <td>
                        <div>{bk.package_name}</div>
                        <div className="small text-muted">{bk.event_date} · {bk.event_location}</div>
                      </td>
                      <td className="small">{bk.photographer_name || 'Unassigned'}</td>
                      <td>
                        <div className="fw-semibold">{formatCurrency(bk.total_amount, bk.currency)}</div>
                        <div className="small text-success">Paid: {formatCurrency(bk.amount_paid, bk.currency)}</div>
                      </td>
                      <td>
                        <span className="badge bg-dark text-warning d-inline-block mb-1">
                          {bk.workflow_status.replace(/_/g, ' ')}
                        </span>
                        {bk.cancellation_status === 'requested' && (
                          <div className="badge bg-danger d-block">Cancel Requested</div>
                        )}
                      </td>
                      <td className="text-end">
                        <GoldButton variant="dark" size="sm" onClick={() => openInspector(bk.order_code)}>
                          Manage
                        </GoldButton>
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
          <div className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content">
              <div className="modal-header">
                <div>
                  <span className="fs-eyebrow mb-2">Admin Booking Control</span>
                  <h4 className="modal-title font-display text-light">
                    {selected.order_code} — {selected.contact_name}
                  </h4>
                </div>
                <button type="button" className="btn-close" onClick={() => setSelected(null)} />
              </div>

              <div className="modal-body">
                {actionFeedback.text && (
                  <div className={`alert alert-${actionFeedback.type} small`}>{actionFeedback.text}</div>
                )}

                <div className="row g-4">
                  <div className="col-lg-6">
                    <div className="p-3 border border-secondary-subtle mb-3">
                      <h6 className="text-uppercase small fs-text-gold mb-3">Workflow Status</h6>
                      <div className="d-flex gap-2">
                        <select
                          className="fs-select py-2"
                          value={nextStatus}
                          onChange={(e) => setNextStatus(e.target.value)}
                        >
                          {WORKFLOW_OPTIONS.map((st) => (
                            <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
                          ))}
                        </select>
                        <GoldButton
                          variant="gold"
                          size="sm"
                          disabled={actionBusy}
                          onClick={() =>
                            runAdminAction(() =>
                              updateAdminBookingStatusApi(selected.order_code, { workflowStatus: nextStatus })
                            )
                          }
                        >
                          Update
                        </GoldButton>
                      </div>
                    </div>

                    <div className="p-3 border border-secondary-subtle mb-3">
                      <h6 className="text-uppercase small fs-text-gold mb-3">Assign Lead Photographer</h6>
                      <div className="d-flex gap-2">
                        <select
                          className="fs-select py-2"
                          value={selectedPhotographerId}
                          onChange={(e) => setSelectedPhotographerId(e.target.value)}
                        >
                          <option value="">Select artist...</option>
                          {photographers.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.display_name} ({p.specialty})
                            </option>
                          ))}
                        </select>
                        <GoldButton
                          variant="gold"
                          size="sm"
                          disabled={actionBusy || !selectedPhotographerId}
                          onClick={() =>
                            runAdminAction(() =>
                              assignAdminPhotographerApi(selected.order_code, {
                                photographerId: Number(selectedPhotographerId),
                              })
                            )
                          }
                        >
                          Assign
                        </GoldButton>
                      </div>
                    </div>

                    <div className="p-3 border border-secondary-subtle">
                      <h6 className="text-uppercase small fs-text-gold mb-3">Event Schedule</h6>
                      <div className="row g-2">
                        <div className="col-6">
                          <input
                            type="date"
                            className="fs-input py-2"
                            value={scheduleForm.eventDate}
                            onChange={(e) => setScheduleForm({ ...scheduleForm, eventDate: e.target.value })}
                          />
                        </div>
                        <div className="col-6">
                          <input
                            type="time"
                            className="fs-input py-2"
                            value={scheduleForm.eventStartTime}
                            onChange={(e) => setScheduleForm({ ...scheduleForm, eventStartTime: e.target.value })}
                          />
                        </div>
                        <div className="col-12">
                          <input
                            type="text"
                            className="fs-input py-2"
                            value={scheduleForm.eventLocation}
                            onChange={(e) => setScheduleForm({ ...scheduleForm, eventLocation: e.target.value })}
                          />
                        </div>
                        <div className="col-12 d-grid mt-2">
                          <GoldButton
                            variant="outline-gold"
                            size="sm"
                            disabled={actionBusy}
                            onClick={() =>
                              runAdminAction(() => updateAdminScheduleApi(selected.order_code, scheduleForm))
                            }
                          >
                            Save Schedule Changes
                          </GoldButton>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="col-lg-6">
                    {selected.cancellation_status === 'requested' && (
                      <div className="p-3 border border-danger mb-3 bg-dark">
                        <h6 className="text-uppercase small text-danger mb-2">Pending Cancellation Request</h6>
                        <p className="small text-light mb-3">{selected.cancellation_reason}</p>
                        <div className="d-flex gap-2">
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            disabled={actionBusy}
                            onClick={() =>
                              runAdminAction(() =>
                                reviewAdminCancellationApi(selected.order_code, { decision: 'approved' })
                              )
                            }
                          >
                            Approve Cancellation
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-light"
                            disabled={actionBusy}
                            onClick={() =>
                              runAdminAction(() =>
                                reviewAdminCancellationApi(selected.order_code, { decision: 'rejected' })
                              )
                            }
                          >
                            Reject Request
                          </button>
                        </div>
                      </div>
                    )}

                    <h6 className="text-uppercase small fs-text-gold mb-2">Payment History</h6>
                    {selected.payments.length === 0 ? (
                      <p className="small text-secondary mb-3">No payment attempts yet.</p>
                    ) : (
                      <ul className="list-unstyled small mb-3">
                        {selected.payments.map((p) => (
                          <li key={p.id} className="d-flex justify-content-between py-2 border-bottom border-secondary-subtle">
                            <span>{p.merchant_order_id} ({p.status})</span>
                            <span className="fs-text-gold">{formatCurrency(p.amount, p.currency)}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {selected.invoice_number && (
                      <a href={getInvoicePdfUrl(selected.invoice_number)} className="fs-btn fs-btn-outline-gold fs-btn-sm mb-4">
                        <i className="bi bi-file-earmark-pdf" /> Download Invoice ({selected.invoice_number})
                      </a>
                    )}

                    <h6 className="text-uppercase small fs-text-gold mb-2">Status Audit Trail</h6>
                    <ul className="list-unstyled small border-start border-warning ps-3 mb-0">
                      {selected.history.map((h) => (
                        <li key={h.id} className="mb-2">
                          <div className="text-light fw-medium">{h.to_status}</div>
                          <div className="text-secondary">{h.note}</div>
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
