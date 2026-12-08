import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AuthLayout from '../../components/auth/AuthLayout';
import GoldButton from '../../components/common/GoldButton';
import { useAuth } from '../../context/AuthContext';
import { resendVerificationEmailApi, verifyEmailTokenApi } from '../../services/api';

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const { user, refreshUser } = useAuth();

  const [status, setStatus] = useState(token ? 'verifying' : 'idle');
  const [message, setMessage] = useState('');
  const [resendEmail, setResendEmail] = useState(user?.email || '');
  const [resending, setResending] = useState(false);
  const [resendMsg, setResendMsg] = useState('');
  const [resendError, setResendError] = useState('');

  useEffect(() => {
    if (!token) return;
    let active = true;
    setStatus('verifying');

    verifyEmailTokenApi(token)
      .then(async (res) => {
        if (!active) return;
        setStatus('verified');
        setMessage(res.message || 'Your email address has been verified.');
        await refreshUser();
      })
      .catch((err) => {
        if (!active) return;
        setStatus('error');
        setMessage(err.message || 'Verification link is invalid or expired.');
      });

    return () => {
      active = false;
    };
  }, [token, refreshUser]);

  const handleResend = async (e) => {
    e.preventDefault();
    setResending(true);
    setResendMsg('');
    setResendError('');

    try {
      const res = await resendVerificationEmailApi(user ? '' : resendEmail);
      setResendMsg(res.message);
    } catch (err) {
      setResendError(err.message || 'Unable to resend verification email.');
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Account Verification"
      title="Verify Your"
      emphasis="Email Address"
      subtitle="Email verification secures booking confirmations, receipts, and private digital gallery delivery notifications."
    >
      <div className="mb-4">
        <span className="fs-eyebrow mb-2">Email Verification</span>
        <h1 className="h2 mb-1" style={{ color: 'var(--fs-ink-dark)' }}>
          Confirm Your Email
        </h1>
      </div>

      {status === 'verifying' && (
        <div className="p-4 border border-secondary-subtle text-center mb-4">
          <div className="spinner-border text-warning mb-3" role="status" />
          <p className="mb-0 small text-muted">Verifying your single-use token...</p>
        </div>
      )}

      {status === 'verified' && (
        <div className="alert alert-success mb-4" role="alert">
          <div className="fw-semibold mb-1">
            <i className="bi bi-patch-check-fill me-2" />
            Email Verified
          </div>
          <div className="small">{message}</div>
          <div className="mt-3">
            <GoldButton variant="dark" size="sm" to={user ? '/profile' : '/login'}>
              {user ? 'Go to My Profile' : 'Sign In Now'}
            </GoldButton>
          </div>
        </div>
      )}

      {status === 'error' && (
        <div className="alert alert-danger mb-4" role="alert">
          <div className="fw-semibold mb-1">Verification Unsuccessful</div>
          <div className="small">{message}</div>
        </div>
      )}

      {status !== 'verified' && (
        <div className="p-4 border border-secondary-subtle bg-light">
          <h2 className="h5 mb-2" style={{ color: 'var(--fs-ink-dark)' }}>
            Request a New Verification Link
          </h2>
          <p className="small fs-text-muted-dark mb-3">
            Tokens expire after 24 hours and can only be used once. Request a fresh link below.
          </p>

          {resendMsg && <div className="alert alert-info small">{resendMsg}</div>}
          {resendError && <div className="alert alert-danger small">{resendError}</div>}

          <form onSubmit={handleResend} className="row g-3">
            {!user && (
              <div className="col-12">
                <label htmlFor="resendEmailInput" className="fs-label">Account Email</label>
                <input
                  id="resendEmailInput"
                  type="email"
                  className="fs-input"
                  placeholder="you@domain.com"
                  value={resendEmail}
                  onChange={(e) => setResendEmail(e.target.value)}
                  required
                />
              </div>
            )}
            <div className="col-12 d-flex flex-wrap gap-2 justify-content-between align-items-center">
              <GoldButton type="submit" variant="dark" size="sm" disabled={resending}>
                {resending ? 'Sending...' : 'Send Verification Email'}
              </GoldButton>
              <Link to="/login" className="small text-decoration-none" style={{ color: 'var(--fs-gold-dark)' }}>
                Back to Sign In
              </Link>
            </div>
          </form>
        </div>
      )}
    </AuthLayout>
  );
}
