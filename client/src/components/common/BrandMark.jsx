import React from 'react';

export default function BrandMark({ light = true }) {
  return (
    <span className="d-inline-flex align-items-center gap-2">
      <span className="fs-brand-mark" aria-hidden="true">
        <i className="bi bi-camera" />
      </span>
      <span
        className="fs-brand-wordmark"
        style={{ color: light ? 'var(--fs-ink-light)' : 'var(--fs-ink-dark)' }}
      >
        Frame<span className="fs-text-gold">Studio</span>
      </span>
    </span>
  );
}
