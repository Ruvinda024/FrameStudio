import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../../components/auth/AuthLayout';
import GoogleSignInButton from '../../components/auth/GoogleSignInButton';
import GoldButton from '../../components/common/GoldButton';

export default function GoogleLoginPage() {
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  return (
    <AuthLayout
      eyebrow="Google OAuth 2.0"
      title="Instant Access With"
      emphasis="Google Sign-In"
      subtitle="Authenticate securely using Google Identity Services. New Google users receive a verified customer account automatically."
      image="https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=1400&q=85"
    >
      <div className="mb-4">
        <span className="fs-eyebrow mb-2">Federated Sign-In</span>
        <h1 className="h2 mb-2" style={{ color: 'var(--fs-ink-dark)' }}>
          Sign In or Join with Google
        </h1>
        <p className="small fs-text-muted-dark mb-0">
          Your Google ID token is verified cryptographically on our server. If your email already
          has a FrameStudio account, it will be linked safely.
        </p>
      </div>

      {error && (
        <div className="alert alert-danger small mb-4" role="alert">
          {error}
        </div>
      )}

      <div className="p-4 border border-secondary-subtle bg-light mb-4">
        <label className="form-check-label d-flex align-items-center justify-content-center gap-2 small mb-4">
          <input
            type="checkbox"
            className="form-check-input mt-0"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
          />
          <span>Keep me signed in for 30 days</span>
        </label>

        <GoogleSignInButton
          rememberMe={rememberMe}
          text="continue_with"
          onSuccess={() => navigate('/profile', { replace: true })}
          onError={(msg) => setError(msg)}
        />
      </div>

      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 pt-3 border-top border-secondary-subtle">
        <GoldButton variant="outline-dark" size="sm" to="/login">
          Use Email &amp; Password
        </GoldButton>
        <Link to="/register" className="small text-decoration-none" style={{ color: 'var(--fs-gold-dark)' }}>
          Create Password Account &rarr;
        </Link>
      </div>
    </AuthLayout>
  );
}
