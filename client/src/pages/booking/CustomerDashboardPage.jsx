import React, { useCallback, useEffect, useState } from 'react';
import PublicLayout from '../../components/layout/PublicLayout';
import PageHero from '../../components/common/PageHero';
import GoldButton from '../../components/common/GoldButton';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateFeedback';
import {
  fetchBookingDetailApi,
  fetchMyBookingsApi,
  formatCurrency,
  getInvoicePdfUrl,
  requestCancellationApi,
} from '../../services/api';

const WORKFLOW_LABELS = {
  pending_payment: 'Pending Payment',
  confirmed: 'Confirmed',
  photographer_assigned: 'Artist Assigned',
  event_completed: 'Event Completed',
  editing: 'Editing & Grading',
  gallery_delivered: 'Gallery Delivered',
  cancelled: 'Cancelled',
};

export default function CustomerDashboardPage() {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedDetail, setSelectedDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelSubmitting, setCancelSubmitting] = useState(false);
  const [cancelError, setCancelError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchMyBookingsApi();
      setDashboard(res.data);
    } catch (err) {
      setError(err.message || 'Unable to load your bookings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const openDetail = async (orderCode) => {
    setDetailLoading(true);
    try {
      const res = await fetchBookingDetailApi(orderCode);
      setSelectedDetail(res.data);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCancelSubmit = async (e) => {
    e.preventDefault();
    if (!cancelTarget) return;
    setCancelSubmitting(true);
    setCancelError('');
    try {
      const res = await requestCancellationApi(cancelTarget.order_code, cancelReason);
      setCancelTarget(null);
      setCancelReason('');
      if (selectedDetail?.order_code === res.data.order_code) {
        setSelectedDetail(res.data);
      }
      await loadDashboard();
    } catch (err) {
      setCancelError(err.message || 'Could not submit cancellation request.');
    } finally {
      setCancelSubmitting(false);
    }
  };

  const stats = dashboard?.stats || { total: 0, pending: 0, confirmed: 0, completed: 0, cancelled: 0 };

  return (
    <PublicLayout>
      <PageHero
        eyebrow="Client Bookings Portal"
        title="My Commissions &"
        emphasis="Booking History"
        subtitle="Track shoot progress, settle deposits or balances via PayHere, download PDF invoices, and manage upcoming dates."
        breadcrumbs={[{ label: 'My Bookings' }]}
      >
        <div className="d-flex flex-wrap gap-3">
          <GoldButton variant="gold" to="/book">
            New Booking Reservation
          </GoldButton>
          <GoldButton variant="outline-gold" to="/profile">
            My Profile
          </GoldButton>
        </div>
      </PageHero>

      <section className="fs-section fs-surface-ivory">
        <div className="container">
          {loading && <LoadingState dark={false} message="Loading your booking dashboard..." />}
          {error && <ErrorState dark={false} message={error} onRetry={loadDashboard} />}

          {!loading && !error && dashboard && (
            <>
              {/* KPI Summary Row */}
              <div className="row g-3 mb-5">
                {[
                  { label: 'Total Bookings', value: stats.total },
                  { label: 'Pending Payment', value: stats.pending },
                  { label: 'Confirmed / Active', value: stats.confirmed },
                  { label: 'Completed', value: stats.completed },
                  { label: 'Cancelled', value: stats.cancelled },
                ].map((kpi) => (
                  <div className="col-6 col-md-4 col-lg" key={kpi.label}>
                    <div className="p-4 bg-white border border-secondary-subtle h-100">
                      <div className="font-display display-6" style={{ color: 'var(--fs-gold-dark)' }}>
                        {kpi.value}
                      </div>
                      <div className="small text-uppercase fs-text-muted-dark">{kpi.label}</div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Upcoming Events */}
              {dashboard.upcomingEvents.length > 0 && (
                <div className="mb-5">
                  <h2 className="h4 mb-3" style={{ color: 'var(--fs-ink-dark)' }}>
                    Upcoming Events
                  </h2>
                  <div className="row g-3">
                    {dashboard.upcomingEvents.slice(0, 3).map((ev) => (
                      <div className="col-md-4" key={ev.id}>
                        <div className="p-4 bg-black text-light border border-warning-subtle h-100 d-flex flex-column">
                          <div className="small text-uppercase fs-text-gold mb-1">{ev.event_date}</div>
                          <h3 className="h5 text-light mb-1">{ev.package_name}</h3>
                          <div className="small text-secondary mb-3">
                            {ev.event_type} · {ev.event_location}
                          </div>
                          <div className="mt-auto d-flex justify-content-between align-items-center pt-2 border-top border-secondary-subtle small">
                            <span>{WORKFLOW_LABELS[ev.workflow_status] || ev.workflow_status}</span>
                            <button
                              type="button"
                              className="btn btn-link btn-sm p-0 text-warning text-decoration-none"
                              onClick={() => openDetail(ev.order_code)}
                            >
                              Details &rarr;
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Bookings Table */}
              <h2 className="h4 mb-3" style={{ color: 'var(--fs-ink-dark)' }}>
                All Bookings
              </h2>
              {dashboard.bookings.length === 0 ? (
                <EmptyState
                  dark={false}
                  icon="bi-calendar-plus"
                  title="No bookings yet"
                  message="Browse our photography and cinema collections to reserve your first event date."
                  actionLabel="Start a Booking"
                  onAction={() => (window.location.href = '/book')}
                />
              ) : (
                <div className="table-responsive bg-white border border-secondary-subtle">
                  <table className="table table-hover align-middle mb-0">
                    <thead className="table-dark">
                      <tr className="small text-uppercase">
                        <th>Order</th>
                        <th>Collection &amp; Event</th>
                        <th>Date</th>
                        <th>Total / Paid</th>
                        <th>Status</th>
                        <th className="text-end">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboard.bookings.map((bk) => (
                        <tr key={bk.id}>
                          <td>
                            <div className="fw-semibold">{bk.order_code}</div>
                            <div className="small text-muted">{bk.invoice_number}</div>
                          </td>
                          <td>
                            <div className="fw-medium">{bk.package_name}</div>
                            <div className="small text-muted">{bk.event_location}</div>
                          </td>
                          <td>
                            <div>{bk.event_date}</div>
                            <div className="small text-muted">{String(bk.event_start_time).slice(0, 5)}</div>
                          </td>
                          <td>
                            <div className="fw-semibold">{formatCurrency(bk.total_amount, bk.currency)}</div>
                            <div className="small text-success">
                              Paid: {formatCurrency(bk.amount_paid, bk.currency)}
                            </div>
                          </td>
                          <td>
                            <span className="badge bg-dark text-warning mb-1 d-inline-block">
                              {WORKFLOW_LABELS[bk.workflow_status] || bk.workflow_status}
                            </span>
                            <div className="small text-muted text-uppercase">{bk.payment_status.replace('_', ' ')}</div>
                          </td>
                          <td className="text-end">
                            <div className="d-inline-flex flex-wrap gap-1 justify-content-end">
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-dark"
                                onClick={() => openDetail(bk.order_code)}
                              >
                                View
                              </button>
                              {bk.balance_due > 0 && bk.workflow_status !== 'cancelled' && (
                                <GoldButton variant="gold" size="sm" to={`/checkout/${bk.order_code}`}>
                                  Pay
                                </GoldButton>
                              )}
                              {bk.invoice_number && (
                                <a
                                  href={getInvoicePdfUrl(bk.invoice_number)}
                                  className="btn btn-sm btn-outline-secondary"
                                  title="Download PDF Invoice"
                                >
                                  <i className="bi bi-file-earmark-pdf" />
                                </a>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* Booking Detail Modal */}
      {(detailLoading || selectedDetail) && (
        <div
          className="modal fade show d-block fs-modal"
          tabIndex="-1"
          role="dialog"
          aria-modal="true"
          style={{ backgroundColor: 'rgba(5, 5, 7, 0.86)' }}
          onClick={() => setSelectedDetail(null)}
        >
          <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content">
              <div className="modal-header">
                <div>
                  <span className="fs-eyebrow mb-2">Commission Dossier</span>
                  <h4 className="modal-title font-display text-light">
                    {selectedDetail?.order_code || 'Loading...'}
                  </h4>
                </div>
                <button type="button" className="btn-close" onClick={() => setSelectedDetail(null)} />
              </div>
              <div className="modal-body">
                {detailLoading && <LoadingState message="Loading booking details..." />}
                {!detailLoading && selectedDetail && (
                  <>
                    <div className="row g-3 mb-4 small">
                      <div className="col-md-6">
                        <div className="text-secondary text-uppercase">Package</div>
                        <div className="text-light fw-semibold">{selectedDetail.package_name}</div>
                        <div className="text-secondary">{selectedDetail.event_date} · {selectedDetail.event_location}</div>
                      </div>
                      <div className="col-md-6">
                        <div className="text-secondary text-uppercase">Assigned Lead Artist</div>
                        <div className="text-light fw-semibold">
                          {selectedDetail.photographer_name || 'Pending Studio Assignment'}
                        </div>
                        <div className="text-secondary">
                          Workflow: {WORKFLOW_LABELS[selectedDetail.workflow_status]}
                        </div>
                      </div>
                    </div>

                    <h6 className="text-uppercase small fs-text-gold mb-2">Progress Timeline</h6>
                    <ul className="list-unstyled border-start border-warning ps-3 mb-4 small">
                      {selectedDetail.history.map((h) => (
                        <li key={h.id} className="mb-2">
                          <div className="text-light fw-medium">
                            {WORKFLOW_LABELS[h.to_status] || h.to_status}
                          </div>
                          <div className="text-secondary">{h.note}</div>
                        </li>
                      ))}
                    </ul>

                    <h6 className="text-uppercase small fs-text-gold mb-2">Payment History</h6>
                    {selectedDetail.payments.length === 0 ? (
                      <p className="small text-secondary">No online payments recorded yet.</p>
                    ) : (
                      <ul className="list-unstyled small mb-4">
                        {selectedDetail.payments.map((p) => (
                          <li key={p.id} className="d-flex justify-content-between py-2 border-bottom border-secondary-subtle">
                            <span>
                              {p.merchant_order_id} ({p.payment_type}) — <strong>{p.status}</strong>
                              {p.receipt_number ? ` · ${p.receipt_number}` : ''}
                            </span>
                            <span className="fs-text-gold">{formatCurrency(p.amount, p.currency)}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="d-flex flex-wrap gap-2 justify-content-between pt-3 border-top border-secondary-subtle">
                      <div className="d-flex flex-wrap gap-2">
                        {selectedDetail.balance_due > 0 && selectedDetail.workflow_status !== 'cancelled' && (
                          <GoldButton variant="gold" size="sm" to={`/checkout/${selectedDetail.order_code}`}>
                            Pay {formatCurrency(selectedDetail.balance_due, selectedDetail.currency)}
                          </GoldButton>
                        )}
                        {selectedDetail.invoice_number && (
                          <a href={getInvoicePdfUrl(selectedDetail.invoice_number)} className="fs-btn fs-btn-outline-gold fs-btn-sm">
                            Download Invoice PDF
                          </a>
                        )}
                      </div>

                      {selectedDetail.workflow_status !== 'cancelled' &&
                        selectedDetail.cancellation_status === 'none' && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            onClick={() => {
                              setCancelTarget(selectedDetail);
                              setCancelError('');
                            }}
                          >
                            Request Cancellation
                          </button>
                        )}
                      {selectedDetail.cancellation_status !== 'none' && (
                        <span className="small text-warning align-self-center">
                          Cancellation: {selectedDetail.cancellation_status.toUpperCase()}
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cancellation Request Modal */}
      {cancelTarget && (
        <div
          className="modal fade show d-block fs-modal"
          tabIndex="-1"
          role="dialog"
          aria-modal="true"
          style={{ backgroundColor: 'rgba(5, 5, 7, 0.9)' }}
          onClick={() => setCancelTarget(null)}
        >
          <div className="modal-dialog modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title font-display text-light">
                  Request Cancellation ({cancelTarget.order_code})
                </h5>
                <button type="button" className="btn-close" onClick={() => setCancelTarget(null)} />
              </div>
              <form onSubmit={handleCancelSubmit} className="modal-body">
                {cancelError && <div className="alert alert-danger small">{cancelError}</div>}
                <label htmlFor="cancelReasonInput" className="fs-label">Reason for Cancellation *</label>
                <textarea
                  id="cancelReasonInput"
                  rows="3"
                  className="fs-textarea mb-3"
                  placeholder="Share date change or cancellation details..."
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  required
                />
                <div className="d-flex justify-content-end gap-2">
                  <button type="button" className="btn btn-sm btn-outline-light" onClick={() => setCancelTarget(null)}>
                    Keep Booking
                  </button>
                  <button type="submit" className="btn btn-sm btn-danger" disabled={cancelSubmitting}>
                    {cancelSubmitting ? 'Submitting...' : 'Submit Request'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </PublicLayout>
  );
}
