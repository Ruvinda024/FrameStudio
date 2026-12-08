import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import PublicLayout from '../../components/layout/PublicLayout';
import PageHero from '../../components/common/PageHero';
import GoldButton from '../../components/common/GoldButton';
import { ErrorState, LoadingState } from '../../components/common/StateFeedback';
import {
  fetchBookingDetailApi,
  fetchPaymentConfigStatusApi,
  formatCurrency,
  initPayHerePaymentApi,
} from '../../services/api';

export default function CheckoutPage() {
  const { orderCode } = useParams();
  const [booking, setBooking] = useState(null);
  const [paymentConfig, setPaymentConfig] = useState({ payhereConfigured: false, sandbox: true });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [paymentMode, setPaymentMode] = useState('deposit');
  const [acceptPayTerms, setAcceptPayTerms] = useState(false);
  const [initiating, setInitiating] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');

  const formRef = useRef(null);
  const [payherePayload, setPayherePayload] = useState(null);

  const loadCheckout = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [bkRes, cfgRes] = await Promise.all([
        fetchBookingDetailApi(orderCode),
        fetchPaymentConfigStatusApi(),
      ]);
      const bk = bkRes.data;
      setBooking(bk);
      setPaymentConfig(cfgRes.data);

      const remainingDeposit = Math.max(0, bk.deposit_amount_due - bk.amount_paid);
      setPaymentMode(remainingDeposit > 0 ? 'deposit' : 'balance');
    } catch (err) {
      setError(err.message || 'Unable to load booking checkout.');
    } finally {
      setLoading(false);
    }
  }, [orderCode]);

  useEffect(() => {
    loadCheckout();
  }, [loadCheckout]);

  useEffect(() => {
    if (payherePayload && formRef.current) {
      formRef.current.submit();
    }
  }, [payherePayload]);

  const handlePayNow = async (e) => {
    e.preventDefault();
    setCheckoutError('');
    if (!acceptPayTerms) {
      setCheckoutError('Please confirm the payment and cancellation terms.');
      return;
    }

    setInitiating(true);
    try {
      const res = await initPayHerePaymentApi({
        orderCode,
        paymentMode,
      });
      setPayherePayload(res.data);
    } catch (err) {
      setCheckoutError(err.message || 'Unable to initialize PayHere payment.');
      setInitiating(false);
    }
  };

  const remainingDeposit = booking
    ? Math.max(0, booking.deposit_amount_due - booking.amount_paid)
    : 0;
  const chargeNow = booking
    ? paymentMode === 'deposit' && remainingDeposit > 0
      ? remainingDeposit
      : booking.balance_due
    : 0;

  return (
    <PublicLayout>
      <PageHero
        eyebrow="Secure Online Checkout"
        title="Booking"
        emphasis="Payment"
        subtitle="Verified server-side pricing with PayHere encrypted checkout. Card details are never stored on FrameStudio servers."
        breadcrumbs={[
          { label: 'My Bookings', to: '/dashboard' },
          { label: `Checkout ${orderCode}` },
        ]}
      />

      <section className="fs-section fs-surface-ivory">
        <div className="container">
          {loading && <LoadingState dark={false} message="Preparing secure checkout..." />}
          {error && <ErrorState dark={false} message={error} onRetry={loadCheckout} />}

          {!loading && !error && booking && (
            <div className="row g-5">
              <div className="col-lg-7">
                <div className="p-4 p-md-5 bg-white border border-secondary-subtle mb-4">
                  <div className="d-flex justify-content-between align-items-center mb-4 pb-3 border-bottom border-secondary-subtle">
                    <div>
                      <div className="small text-uppercase fs-text-gold">Order Reference</div>
                      <h2 className="h3 mb-0" style={{ color: 'var(--fs-ink-dark)' }}>
                        {booking.order_code}
                      </h2>
                    </div>
                    <span className="badge bg-dark text-warning text-uppercase px-3 py-2">
                      {booking.payment_status.replace('_', ' ')}
                    </span>
                  </div>

                  <div className="row g-3 mb-4 small">
                    <div className="col-md-6">
                      <div className="text-uppercase text-muted">Client</div>
                      <div className="fw-semibold">{booking.contact_name}</div>
                      <div>{booking.contact_email}</div>
                      <div>{booking.contact_phone}</div>
                    </div>
                    <div className="col-md-6">
                      <div className="text-uppercase text-muted">Event Details</div>
                      <div className="fw-semibold">{booking.event_type}</div>
                      <div>{booking.event_date} · {String(booking.event_start_time).slice(0, 5)} ({booking.duration_hours} hrs)</div>
                      <div>{booking.event_location}</div>
                    </div>
                  </div>

                  <h3 className="h5 mb-3" style={{ color: 'var(--fs-ink-dark)' }}>
                    Itemized Collection
                  </h3>
                  <ul className="list-unstyled border-top border-secondary-subtle mb-4">
                    {booking.items.map((item) => (
                      <li
                        key={item.id}
                        className="d-flex justify-content-between py-2 border-bottom border-secondary-subtle small"
                      >
                        <span>
                          {item.item_name} {item.quantity > 1 ? `× ${item.quantity}` : ''}
                        </span>
                        <strong>{formatCurrency(item.line_total, booking.currency)}</strong>
                      </li>
                    ))}
                  </ul>

                  {booking.balance_due <= 0 ? (
                    <div className="alert alert-success mb-0">
                      This booking is paid in full.{' '}
                      <Link to="/dashboard" className="fw-semibold text-decoration-underline">
                        Return to Dashboard
                      </Link>
                    </div>
                  ) : (
                    <form onSubmit={handlePayNow}>
                      <h3 className="h5 mb-3" style={{ color: 'var(--fs-ink-dark)' }}>
                        Select Payment Option
                      </h3>
                      <div className="d-flex flex-column gap-2 mb-4">
                        {remainingDeposit > 0 && (
                          <label className="p-3 border border-secondary-subtle d-flex justify-content-between align-items-center" style={{ cursor: 'pointer' }}>
                            <div className="d-flex align-items-center gap-2">
                              <input
                                type="radio"
                                name="payMode"
                                checked={paymentMode === 'deposit'}
                                onChange={() => setPaymentMode('deposit')}
                              />
                              <span>
                                <strong>Pay {booking.deposit_percentage}% Booking Deposit</strong>
                                <span className="d-block small text-muted">Locks your event date immediately</span>
                              </span>
                            </div>
                            <strong style={{ color: 'var(--fs-gold-dark)' }}>
                              {formatCurrency(remainingDeposit, booking.currency)}
                            </strong>
                          </label>
                        )}

                        <label className="p-3 border border-secondary-subtle d-flex justify-content-between align-items-center" style={{ cursor: 'pointer' }}>
                          <div className="d-flex align-items-center gap-2">
                            <input
                              type="radio"
                              name="payMode"
                              checked={paymentMode !== 'deposit'}
                              onChange={() => setPaymentMode(booking.amount_paid > 0 ? 'balance' : 'full')}
                            />
                            <span>
                              <strong>
                                {booking.amount_paid > 0 ? 'Pay Remaining Balance' : 'Pay Full Collection Amount'}
                              </strong>
                              <span className="d-block small text-muted">Settles entire balance now</span>
                            </span>
                          </div>
                          <strong>{formatCurrency(booking.balance_due, booking.currency)}</strong>
                        </label>
                      </div>

                      {!paymentConfig.payhereConfigured && (
                        <div className="alert alert-warning small mb-3">
                          <strong>PayHere Sandbox Not Configured:</strong> Set{' '}
                          <code>PAYHERE_MERCHANT_ID</code> and <code>PAYHERE_MERCHANT_SECRET</code>{' '}
                          in <code>server/.env</code> to launch the PayHere Sandbox checkout. Payments
                          are never simulated without real gateway configuration.
                        </div>
                      )}

                      {checkoutError && (
                        <div className="alert alert-danger small mb-3">{checkoutError}</div>
                      )}

                      <label className="form-check-label d-flex align-items-start gap-2 small mb-4">
                        <input
                          type="checkbox"
                          className="form-check-input mt-1"
                          checked={acceptPayTerms}
                          onChange={(e) => setAcceptPayTerms(e.target.checked)}
                        />
                        <span>
                          I authorize PayHere to process {formatCurrency(chargeNow, booking.currency)} and
                          accept the{' '}
                          <Link to="/cancellation-refund-policy" target="_blank" className="text-decoration-underline">
                            Cancellation &amp; Refund Policy
                          </Link>
                          .
                        </span>
                      </label>

                      <GoldButton
                        type="submit"
                        variant="gold"
                        className="w-100"
                        disabled={initiating || !paymentConfig.payhereConfigured}
                      >
                        {initiating
                          ? 'Redirecting to PayHere Sandbox...'
                          : `Pay ${formatCurrency(chargeNow, booking.currency)} via PayHere ${paymentConfig.sandbox ? 'Sandbox' : ''}`}
                      </GoldButton>
                    </form>
                  )}
                </div>
              </div>

              <div className="col-lg-5">
                <div className="p-4 bg-black text-light border border-warning-subtle">
                  <div className="small text-uppercase fs-text-gold mb-3" style={{ letterSpacing: '0.16em' }}>
                    Billing Summary
                  </div>
                  <div className="d-flex justify-content-between small py-2 border-top border-secondary-subtle">
                    <span className="text-secondary">Package Subtotal</span>
                    <span>{formatCurrency(booking.package_subtotal, booking.currency)}</span>
                  </div>
                  <div className="d-flex justify-content-between small py-2 border-top border-secondary-subtle">
                    <span className="text-secondary">Add-Ons</span>
                    <span>{formatCurrency(booking.addons_subtotal, booking.currency)}</span>
                  </div>
                  {booking.discount_amount > 0 && (
                    <div className="d-flex justify-content-between small py-2 border-top border-secondary-subtle text-success">
                      <span>Discount</span>
                      <span>- {formatCurrency(booking.discount_amount, booking.currency)}</span>
                    </div>
                  )}
                  <div className="d-flex justify-content-between small py-2 border-top border-secondary-subtle">
                    <span className="text-secondary">Total Contract Value</span>
                    <strong>{formatCurrency(booking.total_amount, booking.currency)}</strong>
                  </div>
                  <div className="d-flex justify-content-between small py-2 border-top border-secondary-subtle text-success">
                    <span>Paid to Date</span>
                    <strong>{formatCurrency(booking.amount_paid, booking.currency)}</strong>
                  </div>
                  <div className="d-flex justify-content-between py-3 border-top border-secondary-subtle mt-2">
                    <span>Remaining Balance</span>
                    <span className="font-display fs-4 fs-text-gold">
                      {formatCurrency(booking.balance_due, booking.currency)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Hidden auto-submitting form to official PayHere Sandbox / Live Checkout */}
          {payherePayload && (
            <form ref={formRef} method="POST" action={payherePayload.checkoutUrl} className="d-none">
              {Object.entries(payherePayload.fields).map(([key, value]) => (
                <input key={key} type="hidden" name={key} value={value ?? ''} />
              ))}
            </form>
          )}
        </div>
      </section>
    </PublicLayout>
  );
}
