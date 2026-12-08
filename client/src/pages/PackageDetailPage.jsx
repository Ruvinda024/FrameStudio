import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import PublicLayout from '../components/layout/PublicLayout';
import PageHero from '../components/common/PageHero';
import GoldButton from '../components/common/GoldButton';
import { ErrorState, LoadingState } from '../components/common/StateFeedback';
import { checkAvailability, fetchPackageDetail, formatCurrency } from '../services/api';

export default function PackageDetailPage() {
  const { slug } = useParams();
  const [pkg, setPkg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [addOnQty, setAddOnQty] = useState({});
  const [eventDate, setEventDate] = useState(
    new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0]
  );
  const [availResult, setAvailResult] = useState(null);
  const [checkingAvail, setCheckingAvail] = useState(false);
  const [availError, setAvailError] = useState('');

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    setAddOnQty({});
    try {
      const res = await fetchPackageDetail(slug);
      setPkg(res.data);
    } catch (err) {
      setError(err.message || 'Package details could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const setQty = (addOn, delta) => {
    setAddOnQty((prev) => {
      const current = prev[addOn.id] || 0;
      const max = addOn.is_quantity_allowed ? addOn.max_quantity : 1;
      const next = Math.max(0, Math.min(max, current + delta));
      return { ...prev, [addOn.id]: next };
    });
  };

  const handleAvailabilityCheck = async (e) => {
    e.preventDefault();
    if (!pkg) return;
    setCheckingAvail(true);
    setAvailError('');
    try {
      const res = await checkAvailability({
        date: eventDate,
        timePeriod: 'full_day',
        serviceType: pkg.service_type,
      });
      setAvailResult(res.data);
    } catch (err) {
      setAvailError(err.message || 'Could not check date availability.');
      setAvailResult(null);
    } finally {
      setCheckingAvail(false);
    }
  };

  const addOnsSubtotal = (pkg?.recommendedAddOns || []).reduce(
    (sum, addOn) => sum + addOn.price * (addOnQty[addOn.id] || 0),
    0
  );
  const estimatedTotal = (pkg?.base_price || 0) + addOnsSubtotal;
  const depositAmount = pkg ? Math.round((estimatedTotal * pkg.deposit_percentage) / 100) : 0;
  const balanceAmount = estimatedTotal - depositAmount;

  const selectedAddOnSummary = (pkg?.recommendedAddOns || [])
    .filter((a) => (addOnQty[a.id] || 0) > 0)
    .map((a) => `${a.name} (x${addOnQty[a.id]})`);

  return (
    <PublicLayout>
      {loading && (
        <section className="fs-section fs-surface-obsidian" style={{ paddingTop: '9rem' }}>
          <div className="container">
            <LoadingState message="Loading collection specification..." />
          </div>
        </section>
      )}

      {!loading && error && (
        <section className="fs-section fs-surface-obsidian" style={{ paddingTop: '9rem' }}>
          <div className="container">
            <ErrorState title="Collection Not Found" message={error} onRetry={loadDetail} />
            <div className="text-center">
              <GoldButton variant="outline-gold" to="/packages">
                Back to All Packages
              </GoldButton>
            </div>
          </div>
        </section>
      )}

      {!loading && !error && pkg && (
        <>
          <PageHero
            eyebrow={`${pkg.category} · ${pkg.service_type}`}
            title={pkg.name}
            subtitle={pkg.tagline}
            backgroundImage={pkg.cover_image_url}
            breadcrumbs={[
              { label: 'Packages', to: '/packages' },
              { label: pkg.name },
            ]}
          />

          <section className="fs-section fs-surface-ivory">
            <div className="container">
              <div className="row g-5">
                <div className="col-lg-7">
                  <img
                    src={pkg.cover_image_url}
                    alt={pkg.name}
                    className="w-100 rounded-1 object-fit-cover mb-4"
                    style={{ maxHeight: '420px' }}
                  />

                  <h2 className="h3 mb-3" style={{ color: 'var(--fs-ink-dark)' }}>
                    Collection Overview
                  </h2>
                  <p className="fs-text-muted-dark mb-4">{pkg.description}</p>

                  <div className="row g-3 p-4 bg-white border border-secondary-subtle mb-5">
                    <div className="col-6 col-md-4">
                      <div className="small text-uppercase fs-text-muted-dark">Coverage Window</div>
                      <div className="fw-semibold fs-5" style={{ color: 'var(--fs-ink-dark)' }}>
                        {pkg.duration_hours} Hours
                      </div>
                    </div>
                    <div className="col-6 col-md-4">
                      <div className="small text-uppercase fs-text-muted-dark">Delivery Turnaround</div>
                      <div className="fw-semibold fs-5" style={{ color: 'var(--fs-ink-dark)' }}>
                        {pkg.turnaround_days} Days
                      </div>
                    </div>
                    <div className="col-12 col-md-4">
                      <div className="small text-uppercase fs-text-muted-dark">Booking Retainer</div>
                      <div className="fw-semibold fs-5" style={{ color: 'var(--fs-gold-dark)' }}>
                        {pkg.deposit_percentage}% Deposit
                      </div>
                    </div>
                    <div className="col-12 border-top border-secondary-subtle pt-3">
                      <div className="small text-uppercase fs-text-muted-dark">Key Deliverables</div>
                      <div className="fw-medium" style={{ color: 'var(--fs-ink-dark)' }}>
                        {pkg.deliverables_summary}
                      </div>
                    </div>
                  </div>

                  <h3 className="h4 mb-3" style={{ color: 'var(--fs-ink-dark)' }}>
                    Included in This Collection
                  </h3>
                  <ul className="fs-package-feature-list mb-5">
                    {pkg.features.map((feat) => (
                      <li key={feat.id} className="border-bottom border-secondary-subtle py-2">
                        <i className="bi bi-check2-circle fs-text-gold mt-1" />
                        <span style={{ color: 'var(--fs-ink-dark)' }}>{feat.text}</span>
                      </li>
                    ))}
                  </ul>

                  {pkg.recommendedAddOns?.length > 0 && (
                    <>
                      <h3 className="h4 mb-3" style={{ color: 'var(--fs-ink-dark)' }}>
                        Customize With Studio Add-Ons
                      </h3>
                      <div className="d-flex flex-column gap-3 mb-5">
                        {pkg.recommendedAddOns.map((addOn) => {
                          const qty = addOnQty[addOn.id] || 0;
                          return (
                            <div
                              key={addOn.id}
                              className={`p-3 bg-white border d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-3 ${
                                qty > 0 ? 'border-dark' : 'border-secondary-subtle'
                              }`}
                            >
                              <div>
                                <div className="fw-semibold" style={{ color: 'var(--fs-ink-dark)' }}>
                                  {addOn.name}
                                </div>
                                <div className="small fs-text-muted-dark">{addOn.description}</div>
                                <div className="small fw-semibold mt-1" style={{ color: 'var(--fs-gold-dark)' }}>
                                  + {formatCurrency(addOn.price, addOn.currency)}
                                </div>
                              </div>
                              <div className="d-flex align-items-center gap-2">
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-dark"
                                  onClick={() => setQty(addOn, -1)}
                                  disabled={qty === 0}
                                  aria-label={`Remove ${addOn.name}`}
                                >
                                  -
                                </button>
                                <span className="px-2 fw-semibold" style={{ minWidth: 28, textAlign: 'center' }}>
                                  {qty}
                                </span>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-dark"
                                  onClick={() => setQty(addOn, 1)}
                                  disabled={qty >= (addOn.is_quantity_allowed ? addOn.max_quantity : 1)}
                                  aria-label={`Add ${addOn.name}`}
                                >
                                  +
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>

                {/* Sticky Summary & Live Availability Column */}
                <div className="col-lg-5">
                  <div className="position-sticky" style={{ top: '105px' }}>
                    <div className="p-4 p-md-5 bg-black text-light border border-warning-subtle mb-4">
                      <div className="small text-uppercase fs-text-gold mb-2" style={{ letterSpacing: '0.16em' }}>
                        Investment Summary
                      </div>
                      <div className="font-display display-5 fs-text-gold mb-3">
                        {formatCurrency(estimatedTotal, pkg.currency)}
                      </div>

                      <div className="d-flex justify-content-between small py-2 border-top border-secondary-subtle">
                        <span className="text-secondary">Base Collection</span>
                        <span>{formatCurrency(pkg.base_price, pkg.currency)}</span>
                      </div>
                      <div className="d-flex justify-content-between small py-2 border-top border-secondary-subtle">
                        <span className="text-secondary">Selected Enhancements</span>
                        <span>{formatCurrency(addOnsSubtotal, pkg.currency)}</span>
                      </div>
                      <div className="d-flex justify-content-between small py-2 border-top border-secondary-subtle">
                        <span className="text-secondary">{pkg.deposit_percentage}% Deposit to Lock Date</span>
                        <span className="fs-text-gold fw-semibold">{formatCurrency(depositAmount, pkg.currency)}</span>
                      </div>
                      <div className="d-flex justify-content-between small py-2 border-top border-bottom border-secondary-subtle mb-4">
                        <span className="text-secondary">Remaining Balance</span>
                        <span>{formatCurrency(balanceAmount, pkg.currency)}</span>
                      </div>

                      <div className="d-grid gap-2">
                        <GoldButton
                          variant="gold"
                          to={`/book?package=${pkg.slug}`}
                        >
                          Continue to Booking Wizard
                        </GoldButton>
                        <GoldButton
                          variant="outline-gold"
                          size="sm"
                          to="/contact"
                          state={{
                            prefill: {
                              serviceInterest: pkg.name,
                              preferredDate: eventDate,
                              subject: `Booking Request: ${pkg.name}`,
                              message:
                                selectedAddOnSummary.length > 0
                                  ? `Selected ${pkg.name} with enhancements: ${selectedAddOnSummary.join(', ')}. Estimated total: ${formatCurrency(estimatedTotal, pkg.currency)}. Preferred date: ${eventDate}.`
                                  : `Selected ${pkg.name}. Preferred date: ${eventDate}.`,
                            },
                          }}
                        >
                          Inquire via Concierge
                        </GoldButton>
                      </div>
                    </div>

                    <div className="p-4 bg-white border border-secondary-subtle">
                      <h3 className="h5 mb-3" style={{ color: 'var(--fs-ink-dark)' }}>
                        Check Crew Availability
                      </h3>
                      <form onSubmit={handleAvailabilityCheck} className="d-flex gap-2 mb-3">
                        <input
                          type="date"
                          className="fs-input py-2"
                          min={new Date().toISOString().split('T')[0]}
                          value={eventDate}
                          onChange={(e) => setEventDate(e.target.value)}
                          required
                        />
                        <GoldButton type="submit" variant="dark" size="sm" disabled={checkingAvail}>
                          {checkingAvail ? 'Checking...' : 'Check'}
                        </GoldButton>
                      </form>
                      {availError && <div className="small text-danger">{availError}</div>}
                      {availResult && (
                        <div className={`small ${availResult.isAvailable ? 'text-success' : 'text-danger'}`}>
                          {availResult.isAvailable
                            ? `${availResult.availableCrewCount} matching studio artists available on ${availResult.date}.`
                            : availResult.reason || `No matching crews free on ${availResult.date}.`}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {pkg.reviews?.length > 0 && (
            <section className="fs-section fs-surface-alabaster">
              <div className="container">
                <h2 className="h3 mb-4" style={{ color: 'var(--fs-ink-dark)' }}>
                  Client Reviews for {pkg.name}
                </h2>
                <div className="row g-4">
                  {pkg.reviews.map((review) => (
                    <div className="col-md-6" key={review.id}>
                      <div className="fs-testimonial-card">
                        <div className="text-warning small mb-2">
                          {Array.from({ length: review.rating }).map((_, idx) => (
                            <i key={idx} className="bi bi-star-fill me-1" />
                          ))}
                        </div>
                        <h3 className="h5 mb-2" style={{ color: 'var(--fs-ink-dark)' }}>{review.headline}</h3>
                        <p className="fs-text-muted-dark small mb-3">{review.comment}</p>
                        <div className="fw-semibold small" style={{ color: 'var(--fs-ink-dark)' }}>
                          {review.reviewer_name}
                        </div>
                        <div className="small fs-text-muted-dark">{review.event_label || review.reviewer_role}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}
        </>
      )}
    </PublicLayout>
  );
}
