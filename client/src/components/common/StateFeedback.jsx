import React from 'react';
import GoldButton from './GoldButton';

export function LoadingState({ message = 'Curating studio collection...', dark = true }) {
  return (
    <div className={`py-5 text-center ${dark ? 'text-light' : 'text-dark'}`}>
      <div className="spinner-border text-warning mb-3" role="status" aria-hidden="true" />
      <p className={`mb-0 small text-uppercase ${dark ? 'text-secondary' : 'fs-text-muted-dark'}`} style={{ letterSpacing: '0.16em' }}>
        {message}
      </p>
    </div>
  );
}

export function ErrorState({
  title = 'Unable to reach studio database',
  message,
  onRetry,
  dark = true,
}) {
  return (
    <div
      className={`p-4 p-md-5 border text-center my-4 ${
        dark ? 'border-warning-subtle bg-dark bg-opacity-50 text-light' : 'border-warning bg-white text-dark'
      }`}
    >
      <i className="bi bi-exclamation-diamond fs-2 fs-text-gold d-block mb-3" />
      <h3 className="h4 mb-2">{title}</h3>
      <p className={`mb-4 mx-auto ${dark ? 'fs-text-muted-light' : 'fs-text-muted-dark'}`} style={{ maxWidth: '540px' }}>
        {message || 'Ensure MySQL and the FrameStudio backend server are running, then retry.'}
      </p>
      {onRetry && (
        <GoldButton variant={dark ? 'gold' : 'dark'} size="sm" onClick={onRetry}>
          <i className="bi bi-arrow-clockwise" /> Retry Connection
        </GoldButton>
      )}
    </div>
  );
}

export function EmptyState({
  icon = 'bi-camera',
  title = 'No matching entries found',
  message = 'Try clearing your active filter or adjusting your search query.',
  actionLabel,
  onAction,
  dark = true,
}) {
  return (
    <div
      className={`p-5 border text-center my-4 ${
        dark ? 'border-secondary-subtle bg-dark bg-opacity-25 text-light' : 'border-secondary-subtle bg-white text-dark'
      }`}
    >
      <i className={`bi ${icon} fs-2 fs-text-gold d-block mb-3`} />
      <h3 className="h4 mb-2">{title}</h3>
      <p className={`mb-4 mx-auto ${dark ? 'fs-text-muted-light' : 'fs-text-muted-dark'}`} style={{ maxWidth: '480px' }}>
        {message}
      </p>
      {actionLabel && onAction && (
        <GoldButton variant={dark ? 'outline-gold' : 'outline-dark'} size="sm" onClick={onAction}>
          {actionLabel}
        </GoldButton>
      )}
    </div>
  );
}
