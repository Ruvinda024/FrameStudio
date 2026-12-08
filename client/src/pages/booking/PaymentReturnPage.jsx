import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import PublicLayout from '../../components/layout/PublicLayout';
import PageHero from '../../components/common/PageHero';
import GoldButton from '../../components/common/GoldButton';
import { ErrorState, LoadingState } from '../../components/common/StateFeedback';
import { fetchBookingDetailApi, formatCurrency, getInvoicePdfUrl } from '../../services/api';

export default function PaymentReturnPage() {
  const [searchParams] = useSearchParams();
  const { pathname } = useLocation();
  const orderCode = searchParams.get('orderCode') || '';
  const merchantOrderId = searchParams.get('merchantOrderId') || '';
  const isCancelRoute = pathname.includes('/cancel');

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(Boolean(orderCode));
  const [error, setError] = useState('');

  const loadStatus = useCallback(async () => {
    if (!orderCode) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetchBookingDetailApi(orderCode);
      setBooking(res.data);
    } catch (err) {
      setError(err.message || 'Unable to verify payment status.');
    } finally {
      setLoading(false);
    }
  }, [orderCode]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const matchedPayment = booking?.payments?.find((p) => p.merchant_order_id === merchantOrderId) || booking?.payments?.[0];

  return (
    <PublicLayout>
      <PageHero
        eyebrow="PayHere Gateway Return"
        title={isCancelRoute ? 'Payment' : 'Transaction'}
        emphasis={isCancelRoute ? 'Cancelled' : 'Verification'}
        subtitle="Booking payment status is updated exclusively after PayHere's server-to-server checksum verification—never from browser redirects alone."
        breadcrumbs={[{ label: 'My Bookings', to: '/dashboard' }, { label: 'Payment Status' }]}
      />

      <section className="fs-section fs-surface-ivory">
        <div className="container" style={{ maxWidth: '760px' }}>
          {!orderCode && (
            <ErrorState dark={false} title="Missing Order Reference" message="No booking order code was found in the return URL." />
          )}

          {loading && <LoadingState dark={false} message="Checking server-verified payment status..." />}
          {error && <ErrorState dark={false} message={error} onRetry={loadStatus} />}

          {!loading && !error && booking && (
            <div className="p-4 p-md-5 bg-white border border-secondary-subtle">
              <div className="d-flex justify-content-between align-items-start gap-3 mb-4 pb-3 border-bottom border-secondary-subtle">
                <div>
                  <div className="small text-uppercase fs-text-gold">Booking {booking.order_code}</div>
                  <h2 className="h3 mb-0" style={{ color: 'var(--fs-ink-dark)' }}>
                    {matchedPayment?.status === 'succeeded'
                      ? 'Payment Verified & Confirmed'
                      : matchedPayment?.status === 'pending'
                        ? 'Payment Pending Confirmation'
                        : isCancelRoute || matchedPayment?.status === 'cancelled'
                          ? 'Checkout Cancelled'
                          : matchedPayment?.status === 'failed'
                            ? 'Payment Failed'
                            : 'Awaiting PayHere IPN Notification'}
                  </h2>
                </div>
                <span className="badge bg-dark text-warning text-uppercase px-3 py-2">
                  {matchedPayment?.status || booking.payment_status}
                </span>
              </div>

              <div className="small mb-4">
                <div className="d-flex justify-content-between py-2 border-bottom border-secondary-subtle">
                  <span className="text-muted">Collection</span>
                  <strong>{booking.package_name}</strong>
                </div>
                <div className="d-flex justify-content-between py-2 border-bottom border-secondary-subtle">
                  <span className="text-muted">Amount Paid</span>
                  <strong className="text-success">{formatCurrency(booking.amount_paid, booking.currency)}</strong>
                </div>
                <div className="d-flex justify-content-between py-2 border-bottom border-secondary-subtle">
                  <span className="text-muted">Remaining Balance</span>
                  <strong>{formatCurrency(booking.balance_due, booking.currency)}</strong>
                </div>
                {matchedPayment?.receipt_number && (
                  <div className="d-flex justify-content-between py-2 border-bottom border-secondary-subtle">
                    <span className="text-muted">Receipt Number</span>
                    <strong>{matchedPayment.receipt_number}</strong>
                  </div>
                )}
              </div>

              <div className="d-flex flex-wrap gap-3">
                <GoldButton variant="dark" size="sm" onClick={loadStatus}>
                  Refresh Verification Status
                </GoldButton>
                {booking.balance_due > 0 && (
                  <GoldButton variant="gold" size="sm" to={`/checkout/${booking.order_code}`}>
                    {matchedPayment?.status === 'succeeded' ? 'Pay Remaining Balance' : 'Retry Checkout'}
                  </GoldButton>
                )}
                {booking.invoice_number && (
                  <a
                    href={getInvoicePdfUrl(booking.invoice_number)}
                    className="fs-btn fs-btn-outline-dark fs-btn-sm"
                  >
                    <i className="bi bi-file-earmark-pdf" /> Download Invoice PDF
                  </a>
                )}
                <GoldButton variant="outline-dark" size="sm" to="/dashboard">
                  Go to Dashboard
                </GoldButton>
              </div>
            </div>
          )}
        </div>
      </section>
    </PublicLayout>
  );
}
