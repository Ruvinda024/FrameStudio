import React, { useEffect, useState } from 'react';
import { fetchPackageDetail, formatCurrency } from '../../services/api';
import GoldButton from '../common/GoldButton';

export default function PackagePreviewModal({ slug, onClose, onProceedToInquiry }) {
  const [pkg, setPkg] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedAddOns, setSelectedAddOns] = useState({});

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setError('');
    setSelectedAddOns({});

    fetchPackageDetail(slug)
      .then((res) => {
        if (active) setPkg(res.data);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load package details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  if (!slug) return null;

  const toggleAddOn = (addOn) => {
    setSelectedAddOns((prev) => {
      const next = { ...prev };
      if (next[addOn.id]) {
        delete next[addOn.id];
      } else {
        next[addOn.id] = 1;
      }
      return next;
    });
  };

  const addOnsTotal = (pkg?.recommendedAddOns || []).reduce((sum, addOn) => {
    const qty = selectedAddOns[addOn.id] || 0;
    return sum + addOn.price * qty;
  }, 0);

  const estimatedTotal = (pkg?.base_price || 0) + addOnsTotal;
  const estimatedDeposit = pkg ? Math.round((estimatedTotal * pkg.deposit_percentage) / 100) : 0;

  return (
    <div
      className="modal fade show d-block fs-modal"
      tabIndex="-1"
      role="dialog"
      aria-modal="true"
      style={{ backgroundColor: 'rgba(5, 5, 7, 0.85)' }}
      onClick={onClose}
    >
      <div
        className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-content">
          <div className="modal-header">
            <div>
              <span className="fs-eyebrow mb-2">Collection Specification</span>
              <h4 className="modal-title font-display text-light">
                {pkg?.name || 'Loading Package...'}
              </h4>
            </div>
            <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
          </div>

          <div className="modal-body">
            {loading && (
              <div className="text-center py-5 text-secondary">
                <div className="spinner-border text-warning spinner-border-sm me-2" />
                Loading package details from studio catalog...
              </div>
            )}

            {error && <div className="alert alert-danger">{error}</div>}

            {!loading && pkg && (
              <>
                <p className="fs-text-muted-light mb-4">{pkg.description}</p>

                <div className="row g-3 mb-4 p-3 border border-secondary-subtle rounded-1">
                  <div className="col-6 col-sm-3">
                    <div className="small text-secondary text-uppercase">Duration</div>
                    <div className="fw-semibold text-light">{pkg.duration_hours} Hours</div>
                  </div>
                  <div className="col-6 col-sm-3">
                    <div className="small text-secondary text-uppercase">Turnaround</div>
                    <div className="fw-semibold text-light">{pkg.turnaround_days} Days</div>
                  </div>
                  <div className="col-12 col-sm-6">
                    <div className="small text-secondary text-uppercase">Deliverables</div>
                    <div className="fw-semibold fs-text-gold">{pkg.deliverables_summary}</div>
                  </div>
                </div>

                <h6 className="text-uppercase small mb-3" style={{ letterSpacing: '0.16em', color: 'var(--fs-gold-light)' }}>
                  Included in Collection
                </h6>
                <ul className="fs-package-feature-list mb-4">
                  {pkg.features.map((feat) => (
                    <li key={feat.id}>
                      <i className="bi bi-check2-circle fs-text-gold mt-1" />
                      <span>{feat.text}</span>
                    </li>
                  ))}
                </ul>

                {pkg.recommendedAddOns?.length > 0 && (
                  <>
                    <h6 className="text-uppercase small mb-3" style={{ letterSpacing: '0.16em', color: 'var(--fs-gold-light)' }}>
                      Optional Studio Enhancements (Estimate Preview)
                    </h6>
                    <div className="d-flex flex-column gap-2 mb-4">
                      {pkg.recommendedAddOns.map((addOn) => {
                        const checked = Boolean(selectedAddOns[addOn.id]);
                        return (
                          <label
                            key={addOn.id}
                            className={`p-3 border rounded-1 d-flex justify-content-between align-items-center gap-3 ${
                              checked ? 'border-warning bg-black' : 'border-secondary-subtle'
                            }`}
                            style={{ cursor: 'pointer' }}
                          >
                            <div className="d-flex align-items-start gap-3">
                              <input
                                type="checkbox"
                                className="form-check-input mt-1"
                                checked={checked}
                                onChange={() => toggleAddOn(addOn)}
                              />
                              <div>
                                <div className="fw-medium text-light">{addOn.name}</div>
                                <div className="small text-secondary">{addOn.description}</div>
                              </div>
                            </div>
                            <span className="fw-semibold fs-text-gold text-nowrap">
                              + {formatCurrency(addOn.price, addOn.currency)}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </>
                )}

                <div className="p-3 border border-warning-subtle bg-black d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-3">
                  <div>
                    <div className="small text-secondary text-uppercase">Estimated Collection Total</div>
                    <div className="font-display fs-3 fs-text-gold">
                      {formatCurrency(estimatedTotal, pkg.currency)}
                    </div>
                    <div className="small text-secondary">
                      {pkg.deposit_percentage}% Booking Deposit: {formatCurrency(estimatedDeposit, pkg.currency)}
                    </div>
                  </div>
                  <GoldButton
                    variant="gold"
                    onClick={() => {
                      const pickedNames = (pkg.recommendedAddOns || [])
                        .filter((a) => selectedAddOns[a.id])
                        .map((a) => a.name);
                      onProceedToInquiry(pkg, pickedNames);
                      onClose();
                    }}
                  >
                    Reserve / Inquire Now
                  </GoldButton>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
