import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import PublicLayout from '../../components/layout/PublicLayout';
import PageHero from '../../components/common/PageHero';
import GoldButton from '../../components/common/GoldButton';
import AvailabilityCalendar from '../../components/booking/AvailabilityCalendar';
import { ErrorState, LoadingState } from '../../components/common/StateFeedback';
import { useAuth } from '../../context/AuthContext';
import {
  calculateQuoteApi,
  createBookingApi,
  fetchAddOns,
  fetchPackages,
  formatCurrency,
} from '../../services/api';

const STEPS = [
  { num: 1, label: 'Package' },
  { num: 2, label: 'Add-Ons' },
  { num: 3, label: 'Event Info' },
  { num: 4, label: 'Contact' },
  { num: 5, label: 'Requirements' },
  { num: 6, label: 'Review' },
  { num: 7, label: 'Confirm' },
];

export default function BookPage() {
  const [searchParams] = useSearchParams();
  const initialPkgSlug = searchParams.get('package') || '';
  const navigate = useNavigate();
  const { user } = useAuth();

  const [step, setStep] = useState(1);
  const [packages, setPackages] = useState([]);
  const [addOns, setAddOns] = useState([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState('');

  const [selectedPkgId, setSelectedPkgId] = useState(null);
  const [selectedAddOns, setSelectedAddOns] = useState({});
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [couponError, setCouponError] = useState('');

  const [quote, setQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);

  const defaultDate = new Date(Date.now() + 86400000 * 14).toISOString().split('T')[0];

  const [eventForm, setEventForm] = useState({
    eventType: 'Wedding Celebration',
    eventDate: defaultDate,
    eventStartTime: '09:00',
    eventLocation: '',
    durationHours: '10',
    guestCount: '150',
  });

  const [contactForm, setContactForm] = useState({
    contactName: user?.fullName || '',
    contactEmail: user?.email || '',
    contactPhone: user?.phone || '',
  });

  const [specialRequirements, setSpecialRequirements] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [stepError, setStepError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      setContactForm((prev) => ({
        contactName: prev.contactName || user.fullName || '',
        contactEmail: prev.contactEmail || user.email || '',
        contactPhone: prev.contactPhone || user.phone || '',
      }));
    }
  }, [user]);

  const loadCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    setCatalogError('');
    try {
      const [pkgRes, addOnRes] = await Promise.all([fetchPackages(), fetchAddOns()]);
      const loadedPkgs = pkgRes.data || [];
      setPackages(loadedPkgs);
      setAddOns(addOnRes.data || []);

      if (loadedPkgs.length > 0) {
        const matched = loadedPkgs.find((p) => p.slug === initialPkgSlug) || loadedPkgs[0];
        setSelectedPkgId(matched.id);
        setEventForm((prev) => ({
          ...prev,
          durationHours: String(matched.duration_hours || 8),
        }));
      }
    } catch (err) {
      setCatalogError(err.message || 'Could not load packages and add-ons.');
    } finally {
      setLoadingCatalog(false);
    }
  }, [initialPkgSlug]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const selectedPkg = packages.find((p) => p.id === selectedPkgId) || null;

  const refreshServerQuote = useCallback(
    async (pkgId, addonMap, couponCodeStr) => {
      if (!pkgId) return;
      setQuoteLoading(true);
      setCouponError('');
      try {
        const addOnList = Object.entries(addonMap)
          .filter(([, qty]) => qty > 0)
          .map(([id, quantity]) => ({ id: Number(id), quantity }));

        const res = await calculateQuoteApi({
          packageId: pkgId,
          addOns: addOnList,
          couponCode: couponCodeStr || null,
        });
        setQuote(res.data);
      } catch (err) {
        if (couponCodeStr) {
          setCouponError(err.message || 'Invalid coupon code.');
          setAppliedCoupon('');
        }
      } finally {
        setQuoteLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (selectedPkgId) {
      refreshServerQuote(selectedPkgId, selectedAddOns, appliedCoupon);
    }
  }, [selectedPkgId, selectedAddOns, appliedCoupon, refreshServerQuote]);

  const changeAddOnQty = (addOn, delta) => {
    setSelectedAddOns((prev) => {
      const current = prev[addOn.id] || 0;
      const max = addOn.is_quantity_allowed ? addOn.max_quantity : 1;
      const nextQty = Math.max(0, Math.min(max, current + delta));
      const next = { ...prev };
      if (nextQty === 0) delete next[addOn.id];
      else next[addOn.id] = nextQty;
      return next;
    });
  };

  const validateCurrentStep = () => {
    setStepError('');
    if (step === 1 && !selectedPkgId) {
      setStepError('Please select a package to continue.');
      return false;
    }
    if (step === 3) {
      if (!eventForm.eventType.trim() || !eventForm.eventDate || !eventForm.eventStartTime || !eventForm.eventLocation.trim()) {
        setStepError('Please complete event type, date, starting time, and venue location.');
        return false;
      }
    }
    if (step === 4) {
      if (!contactForm.contactName.trim() || !contactForm.contactEmail.trim() || !contactForm.contactPhone.trim()) {
        setStepError('Please enter contact name, email, and phone number.');
        return false;
      }
    }
    return true;
  };

  const goNext = () => {
    if (!validateCurrentStep()) return;
    setStep((s) => Math.min(7, s + 1));
    window.scrollTo({ top: 220, behavior: 'smooth' });
  };

  const goBack = () => {
    setStepError('');
    setStep((s) => Math.max(1, s - 1));
  };

  const handleApplyCoupon = (e) => {
    e.preventDefault();
    setAppliedCoupon(couponInput.trim().toUpperCase());
  };

  const handleConfirmBooking = async () => {
    setStepError('');
    if (!acceptTerms) {
      setStepError('You must accept the Booking Terms & Conditions and Cancellation Policy.');
      return;
    }

    setSubmitting(true);
    try {
      const addOnList = Object.entries(selectedAddOns)
        .filter(([, qty]) => qty > 0)
        .map(([id, quantity]) => ({ id: Number(id), quantity }));

      const res = await createBookingApi({
        packageId: selectedPkgId,
        addOns: addOnList,
        couponCode: appliedCoupon || null,
        eventType: eventForm.eventType,
        eventDate: eventForm.eventDate,
        eventStartTime: eventForm.eventStartTime,
        eventLocation: eventForm.eventLocation,
        durationHours: Number(eventForm.durationHours || selectedPkg?.duration_hours || 4),
        guestCount: eventForm.guestCount ? Number(eventForm.guestCount) : null,
        contactName: contactForm.contactName,
        contactEmail: contactForm.contactEmail,
        contactPhone: contactForm.contactPhone,
        specialRequirements,
        acceptTerms,
      });

      navigate(`/checkout/${res.data.order_code}`, { replace: true });
    } catch (err) {
      setStepError(err.details?.[0]?.message || err.message || 'Failed to create booking.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <PageHero
        eyebrow="Commission Reservation"
        title="Reserve Your"
        emphasis="Studio Collection"
        subtitle="Configure your package, optional cinema or album enhancements, verify live date availability, and lock your booking securely."
        backgroundImage="https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1800&q=80"
        breadcrumbs={[{ label: 'Packages', to: '/packages' }, { label: 'Book Session' }]}
      />

      <section className="fs-section fs-surface-ivory">
        <div className="container">
          {/* Multi-step progress header */}
          <div className="fs-stepper mb-5">
            {STEPS.map((s) => (
              <button
                key={s.num}
                type="button"
                aria-label={`Step ${s.num}: ${s.label}`}
                title={s.label}
                onClick={() => s.num < step && setStep(s.num)}
                className={`fs-step-pill ${step === s.num ? 'is-active' : ''} ${step > s.num ? 'is-done' : ''}`}
              >
                <span className="fs-step-num">{step > s.num ? '✓' : s.num}</span>
                <span className="d-none d-lg-inline">{s.label}</span>
              </button>
            ))}
          </div>

          {loadingCatalog && <LoadingState dark={false} message="Loading packages and add-ons..." />}
          {catalogError && <ErrorState dark={false} message={catalogError} onRetry={loadCatalog} />}

          {!loadingCatalog && !catalogError && (
            <div className="row g-5 align-items-start">
              <div className="col-lg-8">
                <motion.div
                  key={step}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                  className="p-4 p-md-5 bg-white border border-secondary-subtle"
                >
                  {stepError && (
                    <div className="alert alert-danger small mb-4" role="alert">
                      {stepError}
                    </div>
                  )}

                  {/* STEP 1: SELECT PACKAGE */}
                  {step === 1 && (
                    <>
                      <span className="fs-eyebrow mb-2">Step 1 of 7</span>
                      <h2 className="h3 mb-4" style={{ color: 'var(--fs-ink-dark)' }}>
                        Select Your Base Collection
                      </h2>
                      <div className="row g-3">
                        {packages.map((pkg) => {
                          const isSelected = pkg.id === selectedPkgId;
                          return (
                            <div className="col-md-6" key={pkg.id}>
                              <div
                                role="button"
                                tabIndex={0}
                                onClick={() => {
                                  setSelectedPkgId(pkg.id);
                                  setEventForm((prev) => ({
                                    ...prev,
                                    durationHours: String(pkg.duration_hours || 4),
                                  }));
                                }}
                                onKeyDown={(e) => e.key === 'Enter' && setSelectedPkgId(pkg.id)}
                                className={`p-3 border h-100 d-flex flex-column ${
                                  isSelected ? 'border-dark bg-light' : 'border-secondary-subtle'
                                }`}
                                style={{ cursor: 'pointer' }}
                              >
                                <img
                                  src={pkg.cover_image_url}
                                  alt={pkg.name}
                                  className="w-100 object-fit-cover mb-3"
                                  style={{ height: 150 }}
                                />
                                <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                                  <span className="small text-uppercase fs-text-gold fw-semibold">
                                    {pkg.category}
                                  </span>
                                  {isSelected && (
                                    <span className="badge bg-dark text-warning">Selected</span>
                                  )}
                                </div>
                                <h3 className="h5 mb-1" style={{ color: 'var(--fs-ink-dark)' }}>
                                  {pkg.name}
                                </h3>
                                <p className="small fs-text-muted-dark mb-3">{pkg.tagline}</p>
                                <div className="mt-auto pt-2 border-top border-secondary-subtle d-flex justify-content-between align-items-center">
                                  <span className="fw-semibold fs-5" style={{ color: 'var(--fs-ink-dark)' }}>
                                    {formatCurrency(pkg.base_price, pkg.currency)}
                                  </span>
                                  <span className="small text-muted">{pkg.duration_hours} hrs</span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}

                  {/* STEP 2: ADDITIONAL SERVICES */}
                  {step === 2 && (
                    <>
                      <span className="fs-eyebrow mb-2">Step 2 of 7</span>
                      <h2 className="h3 mb-2" style={{ color: 'var(--fs-ink-dark)' }}>
                        Select Optional Enhancements
                      </h2>
                      <p className="small fs-text-muted-dark mb-4">
                        Customize your coverage with cinema films, licensed aerials, extra hours, or handbound Italian albums.
                      </p>
                      <div className="d-flex flex-column gap-3">
                        {addOns.map((addOn) => {
                          const qty = selectedAddOns[addOn.id] || 0;
                          const max = addOn.is_quantity_allowed ? addOn.max_quantity : 1;
                          return (
                            <div
                              key={addOn.id}
                              className={`p-3 border d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-3 ${
                                qty > 0 ? 'border-dark bg-light' : 'border-secondary-subtle'
                              }`}
                            >
                              <div>
                                <div className="fw-semibold" style={{ color: 'var(--fs-ink-dark)' }}>
                                  {addOn.name}
                                </div>
                                <div className="small fs-text-muted-dark">{addOn.description}</div>
                                <div className="small fw-semibold mt-1" style={{ color: 'var(--fs-gold-dark)' }}>
                                  {formatCurrency(addOn.price, addOn.currency)}
                                  {addOn.is_quantity_allowed ? ' per unit' : ''}
                                </div>
                              </div>
                              <div className="d-flex align-items-center gap-2">
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-dark"
                                  onClick={() => changeAddOnQty(addOn, -1)}
                                  disabled={qty === 0}
                                >
                                  -
                                </button>
                                <span className="fw-semibold px-2">{qty}</span>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-dark"
                                  onClick={() => changeAddOnQty(addOn, 1)}
                                  disabled={qty >= max}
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

                  {/* STEP 3: EVENT INFORMATION & CALENDAR */}
                  {step === 3 && (
                    <>
                      <span className="fs-eyebrow mb-2">Step 3 of 7</span>
                      <h2 className="h3 mb-4" style={{ color: 'var(--fs-ink-dark)' }}>
                        Event Information &amp; Date Availability
                      </h2>

                      <div className="mb-4">
                        <label className="fs-label">Select Available Event Date *</label>
                        <AvailabilityCalendar
                          selectedDate={eventForm.eventDate}
                          serviceType={selectedPkg?.service_type || 'all'}
                          onSelectDate={(date) => setEventForm({ ...eventForm, eventDate: date })}
                        />
                      </div>

                      <div className="row g-3">
                        <div className="col-md-6">
                          <label htmlFor="evType" className="fs-label">Event Type *</label>
                          <select
                            id="evType"
                            className="fs-select"
                            value={eventForm.eventType}
                            onChange={(e) => setEventForm({ ...eventForm, eventType: e.target.value })}
                          >
                            <option value="Wedding Celebration">Wedding Celebration</option>
                            <option value="Engagement / Pre-Wedding">Engagement / Pre-Wedding</option>
                            <option value="Portrait / Editorial Shoot">Portrait / Editorial Shoot</option>
                            <option value="Corporate / Brand Campaign">Corporate / Brand Campaign</option>
                            <option value="Private Gala / Milestone">Private Gala / Milestone</option>
                          </select>
                        </div>

                        <div className="col-md-3">
                          <label htmlFor="evTime" className="fs-label">Start Time *</label>
                          <input
                            id="evTime"
                            type="time"
                            className="fs-input"
                            value={eventForm.eventStartTime}
                            onChange={(e) => setEventForm({ ...eventForm, eventStartTime: e.target.value })}
                            required
                          />
                        </div>

                        <div className="col-md-3">
                          <label htmlFor="evDuration" className="fs-label">Duration (Hrs) *</label>
                          <input
                            id="evDuration"
                            type="number"
                            min="1"
                            max="48"
                            step="0.5"
                            className="fs-input"
                            value={eventForm.durationHours}
                            onChange={(e) => setEventForm({ ...eventForm, durationHours: e.target.value })}
                            required
                          />
                        </div>

                        <div className="col-md-8">
                          <label htmlFor="evLocation" className="fs-label">Event Venue / Location *</label>
                          <input
                            id="evLocation"
                            type="text"
                            className="fs-input"
                            placeholder="e.g. Galle Face Hotel, Colombo 03"
                            value={eventForm.eventLocation}
                            onChange={(e) => setEventForm({ ...eventForm, eventLocation: e.target.value })}
                            required
                          />
                        </div>

                        <div className="col-md-4">
                          <label htmlFor="evGuests" className="fs-label">Estimated Guests</label>
                          <input
                            id="evGuests"
                            type="number"
                            min="1"
                            className="fs-input"
                            value={eventForm.guestCount}
                            onChange={(e) => setEventForm({ ...eventForm, guestCount: e.target.value })}
                          />
                        </div>
                      </div>
                    </>
                  )}

                  {/* STEP 4: CUSTOMER CONTACT DETAILS */}
                  {step === 4 && (
                    <>
                      <span className="fs-eyebrow mb-2">Step 4 of 7</span>
                      <h2 className="h3 mb-4" style={{ color: 'var(--fs-ink-dark)' }}>
                        Primary Contact Details
                      </h2>
                      <div className="row g-3">
                        <div className="col-12">
                          <label htmlFor="bkName" className="fs-label">Full Name *</label>
                          <input
                            id="bkName"
                            type="text"
                            className="fs-input"
                            value={contactForm.contactName}
                            onChange={(e) => setContactForm({ ...contactForm, contactName: e.target.value })}
                            required
                          />
                        </div>
                        <div className="col-md-6">
                          <label htmlFor="bkEmail" className="fs-label">Email Address *</label>
                          <input
                            id="bkEmail"
                            type="email"
                            className="fs-input"
                            value={contactForm.contactEmail}
                            onChange={(e) => setContactForm({ ...contactForm, contactEmail: e.target.value })}
                            required
                          />
                        </div>
                        <div className="col-md-6">
                          <label htmlFor="bkPhone" className="fs-label">Phone / WhatsApp *</label>
                          <input
                            id="bkPhone"
                            type="tel"
                            className="fs-input"
                            placeholder="+94 77 123 4567"
                            value={contactForm.contactPhone}
                            onChange={(e) => setContactForm({ ...contactForm, contactPhone: e.target.value })}
                            required
                          />
                        </div>
                      </div>
                    </>
                  )}

                  {/* STEP 5: SPECIAL REQUIREMENTS */}
                  {step === 5 && (
                    <>
                      <span className="fs-eyebrow mb-2">Step 5 of 7</span>
                      <h2 className="h3 mb-2" style={{ color: 'var(--fs-ink-dark)' }}>
                        Special Requirements &amp; Shot Notes
                      </h2>
                      <p className="small fs-text-muted-dark mb-4">
                        Share ceremony rituals, cultural timings, drone permission notes, or visual inspiration for our production team.
                      </p>
                      <textarea
                        rows="6"
                        className="fs-textarea"
                        placeholder="Optional: ceremony start time, family portrait priorities, lighting preferences, venue coordinator contact..."
                        value={specialRequirements}
                        onChange={(e) => setSpecialRequirements(e.target.value)}
                      />
                    </>
                  )}

                  {/* STEP 6: REVIEW BOOKING SUMMARY */}
                  {step === 6 && (
                    <>
                      <span className="fs-eyebrow mb-2">Step 6 of 7</span>
                      <h2 className="h3 mb-4" style={{ color: 'var(--fs-ink-dark)' }}>
                        Review Your Booking Summary
                      </h2>

                      <div className="row g-3 mb-4">
                        <div className="col-md-6">
                          <div className="p-3 bg-light border h-100">
                            <div className="small text-uppercase text-muted mb-1">Event Schedule</div>
                            <div className="fw-semibold">{eventForm.eventType}</div>
                            <div className="small">{eventForm.eventDate} at {eventForm.eventStartTime} ({eventForm.durationHours} hrs)</div>
                            <div className="small text-muted">{eventForm.eventLocation}</div>
                          </div>
                        </div>
                        <div className="col-md-6">
                          <div className="p-3 bg-light border h-100">
                            <div className="small text-uppercase text-muted mb-1">Contact &amp; Guests</div>
                            <div className="fw-semibold">{contactForm.contactName}</div>
                            <div className="small">{contactForm.contactEmail}</div>
                            <div className="small text-muted">{contactForm.contactPhone} · {eventForm.guestCount || '—'} Guests</div>
                          </div>
                        </div>
                      </div>

                      <form onSubmit={handleApplyCoupon} className="row g-2 align-items-end mb-3">
                        <div className="col-sm-8">
                          <label htmlFor="couponField" className="fs-label">Promotional Coupon Code</label>
                          <input
                            id="couponField"
                            type="text"
                            className="fs-input py-2"
                            placeholder="e.g. LUXE10 or WELCOME15K"
                            value={couponInput}
                            onChange={(e) => setCouponInput(e.target.value)}
                          />
                        </div>
                        <div className="col-sm-4 d-flex gap-2">
                          <GoldButton type="submit" variant="dark" size="sm" className="flex-grow-1">
                            Apply
                          </GoldButton>
                          {appliedCoupon && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary"
                              onClick={() => {
                                setAppliedCoupon('');
                                setCouponInput('');
                              }}
                            >
                              Clear
                            </button>
                          )}
                        </div>
                      </form>
                      {couponError && <div className="small text-danger mb-3">{couponError}</div>}
                      {quote?.coupon && (
                        <div className="alert alert-success small py-2">
                          Coupon <strong>{quote.coupon.code}</strong> applied: {quote.coupon.description}
                        </div>
                      )}
                    </>
                  )}

                  {/* STEP 7: CONFIRM BOOKING DETAILS */}
                  {step === 7 && (
                    <>
                      <span className="fs-eyebrow mb-2">Step 7 of 7</span>
                      <h2 className="h3 mb-3" style={{ color: 'var(--fs-ink-dark)' }}>
                        Confirm Booking &amp; Proceed to Checkout
                      </h2>
                      <p className="fs-text-muted-dark small mb-4">
                        Submitting creates your official booking order and invoice on the server. Your date is locked upon verified PayHere deposit payment.
                      </p>

                      <div className="p-4 bg-light border mb-4 small">
                        <div className="d-flex justify-content-between py-1">
                          <span>Collection</span>
                          <strong>{quote?.package?.name}</strong>
                        </div>
                        <div className="d-flex justify-content-between py-1">
                          <span>Event Date</span>
                          <strong>{eventForm.eventDate} ({eventForm.eventStartTime})</strong>
                        </div>
                        <div className="d-flex justify-content-between py-1">
                          <span>Total Contract Value</span>
                          <strong>{formatCurrency(quote?.totalAmount, quote?.currency)}</strong>
                        </div>
                        <div className="d-flex justify-content-between py-1 text-primary">
                          <span>Due Now ({quote?.depositPercentage}% Deposit)</span>
                          <strong>{formatCurrency(quote?.depositAmountDue, quote?.currency)}</strong>
                        </div>
                      </div>

                      <label className="form-check-label d-flex align-items-start gap-2 small mb-3">
                        <input
                          type="checkbox"
                          className="form-check-input mt-1"
                          checked={acceptTerms}
                          onChange={(e) => setAcceptTerms(e.target.checked)}
                        />
                        <span>
                          I confirm these booking details and accept the{' '}
                          <Link to="/terms-and-conditions" target="_blank" className="text-decoration-underline" style={{ color: 'var(--fs-gold-dark)' }}>
                            Terms &amp; Conditions
                          </Link>{' '}
                          and{' '}
                          <Link to="/cancellation-refund-policy" target="_blank" className="text-decoration-underline" style={{ color: 'var(--fs-gold-dark)' }}>
                            Cancellation &amp; Refund Policy
                          </Link>
                          .
                        </span>
                      </label>
                    </>
                  )}

                  {/* Step Navigation Buttons */}
                  <div className="d-flex justify-content-between pt-4 mt-4 border-top border-secondary-subtle">
                    <GoldButton
                      variant="outline-dark"
                      size="sm"
                      onClick={goBack}
                      disabled={step === 1 || submitting}
                    >
                      &larr; Previous Step
                    </GoldButton>

                    {step < 7 ? (
                      <GoldButton variant="dark" size="sm" onClick={goNext}>
                        Continue &rarr;
                      </GoldButton>
                    ) : (
                      <GoldButton
                        variant="gold"
                        onClick={handleConfirmBooking}
                        disabled={submitting || !acceptTerms}
                      >
                        {submitting ? 'Creating Order...' : 'Confirm & Go to Checkout'}
                      </GoldButton>
                    )}
                  </div>
                </motion.div>
              </div>

              {/* Sticky Server-Calculated Price Breakdown Sidebar */}
              <div className="col-lg-4">
                <div className="p-4 bg-black text-light border border-warning-subtle position-sticky" style={{ top: '100px' }}>
                  <div className="small text-uppercase fs-text-gold mb-2" style={{ letterSpacing: '0.16em' }}>
                    Server-Calculated Quote
                  </div>
                  <h3 className="h5 text-light mb-3">{quote?.package?.name || 'Select a Package'}</h3>

                  {quoteLoading ? (
                    <div className="small text-secondary py-3">Recalculating on server...</div>
                  ) : quote ? (
                    <>
                      <div className="d-flex justify-content-between small py-2 border-top border-secondary-subtle">
                        <span className="text-secondary">Base Package</span>
                        <span>{formatCurrency(quote.packageSubtotal, quote.currency)}</span>
                      </div>

                      {quote.addOns.map((a) => (
                        <div key={a.id} className="d-flex justify-content-between small py-1 text-secondary">
                          <span>{a.name} &times;{a.quantity}</span>
                          <span>{formatCurrency(a.lineTotal, quote.currency)}</span>
                        </div>
                      ))}

                      {quote.discountAmount > 0 && (
                        <div className="d-flex justify-content-between small py-2 text-success border-top border-secondary-subtle">
                          <span>Coupon ({quote.coupon?.code})</span>
                          <span>- {formatCurrency(quote.discountAmount, quote.currency)}</span>
                        </div>
                      )}

                      {quote.taxAmount > 0 && (
                        <div className="d-flex justify-content-between small py-1 text-secondary">
                          <span>Tax ({quote.taxRatePercent}%)</span>
                          <span>{formatCurrency(quote.taxAmount, quote.currency)}</span>
                        </div>
                      )}

                      <div className="d-flex justify-content-between py-3 border-top border-secondary-subtle mt-2">
                        <span className="fw-semibold">Total Value</span>
                        <span className="font-display fs-4 fs-text-gold">
                          {formatCurrency(quote.totalAmount, quote.currency)}
                        </span>
                      </div>

                      <div className="p-3 bg-dark border border-secondary-subtle small">
                        <div className="d-flex justify-content-between mb-1">
                          <span className="text-secondary">Booking Deposit ({quote.depositPercentage}%)</span>
                          <strong className="fs-text-gold">{formatCurrency(quote.depositAmountDue, quote.currency)}</strong>
                        </div>
                        <div className="d-flex justify-content-between">
                          <span className="text-secondary">Remaining Balance</span>
                          <span>{formatCurrency(quote.balanceDue, quote.currency)}</span>
                        </div>
                      </div>
                    </>
                  ) : null}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </PublicLayout>
  );
}
