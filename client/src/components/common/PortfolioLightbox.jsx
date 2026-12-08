import React, { useEffect } from 'react';
import GoldButton from './GoldButton';

export default function PortfolioLightbox({ items = [], activeIndex, onClose, onSelectIndex }) {
  const item = activeIndex !== null && activeIndex >= 0 ? items[activeIndex] : null;

  useEffect(() => {
    if (!item) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && items.length > 1) {
        onSelectIndex((activeIndex + 1) % items.length);
      }
      if (e.key === 'ArrowLeft' && items.length > 1) {
        onSelectIndex((activeIndex - 1 + items.length) % items.length);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [item, activeIndex, items.length, onClose, onSelectIndex]);

  if (!item) return null;

  return (
    <div
      className="modal fade show d-block fs-modal"
      tabIndex="-1"
      role="dialog"
      aria-modal="true"
      style={{ backgroundColor: 'rgba(5, 5, 7, 0.9)' }}
      onClick={onClose}
    >
      <div
        className="modal-dialog modal-xl modal-dialog-centered"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-content">
          <div className="modal-header">
            <div>
              <span className="fs-eyebrow mb-2">
                {item.category_name} · {item.media_type === 'video' ? 'Cinema Film' : 'Still Photography'}
              </span>
              <h4 className="modal-title font-display text-light">{item.title}</h4>
            </div>
            <div className="d-flex align-items-center gap-2">
              {items.length > 1 && (
                <>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary text-light"
                    aria-label="Previous work"
                    onClick={() => onSelectIndex((activeIndex - 1 + items.length) % items.length)}
                  >
                    <i className="bi bi-chevron-left" />
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary text-light"
                    aria-label="Next work"
                    onClick={() => onSelectIndex((activeIndex + 1) % items.length)}
                  >
                    <i className="bi bi-chevron-right" />
                  </button>
                </>
              )}
              <button
                type="button"
                className="btn-close ms-2"
                aria-label="Close"
                onClick={onClose}
              />
            </div>
          </div>
          <div className="modal-body">
            <div className="row g-4 align-items-center">
              <div className="col-lg-8">
                <img
                  src={item.image_url}
                  alt={item.title}
                  className="w-100 rounded-1"
                  style={{ maxHeight: '70vh', objectFit: 'cover' }}
                />
              </div>
              <div className="col-lg-4">
                <p className="fs-text-muted-light mb-4">{item.caption}</p>
                <dl className="row g-2 small border-top border-secondary-subtle pt-3">
                  <dt className="col-5 text-secondary text-uppercase">Location</dt>
                  <dd className="col-7 text-light">{item.location || 'Colombo Studio'}</dd>
                  <dt className="col-5 text-secondary text-uppercase">Lead Artist</dt>
                  <dd className="col-7 text-light">{item.photographer_name || 'FrameStudio Atelier'}</dd>
                  <dt className="col-5 text-secondary text-uppercase">System</dt>
                  <dd className="col-7 text-light">{item.camera_gear || 'Cinema Prime'}</dd>
                  <dt className="col-5 text-secondary text-uppercase">Year</dt>
                  <dd className="col-7 text-light">{item.shot_year || '2026'}</dd>
                </dl>
                <div className="mt-4 d-grid gap-2">
                  <GoldButton
                    variant="gold"
                    to="/contact"
                    state={{
                      prefill: {
                        serviceInterest: item.category_name,
                        subject: `Commission Inquiry: ${item.title}`,
                        message: `I loved "${item.title}" in your ${item.category_name} portfolio and would like to discuss a similar aesthetic for my event.`,
                      },
                    }}
                    onClick={onClose}
                  >
                    Commission Similar Aesthetic
                  </GoldButton>
                  <GoldButton variant="outline-gold" size="sm" to="/packages" onClick={onClose}>
                    Explore Packages &amp; Pricing
                  </GoldButton>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
