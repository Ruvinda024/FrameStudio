import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthLayout from '../../components/auth/AuthLayout';
import GoldButton from '../../components/common/GoldButton';
import { forgotPasswordApi } from '../../services/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [smtpConfigured, setSmtpConfigured] = useState(true);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setStatusMessage('');

    try {
      const res = await forgotPasswordApi(email);
      setStatusMessage(res.message);
      setSmtpConfigured(Boolean(res.data?.smtpConfigured));
    } catch (err) {
      setError(err.message || 'Unable to process password reset request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Account Recovery"
      title="Recover Access to"
      emphasis="Your Studio Account"
      subtitle="Enter your registered email address and we will issue a secure single-use reset link valid for 60 minutes."
    >
      <div className="mb-4">
        <span className="fs-eyebrow mb-2">Forgot Password</span>
        <h1 className="h2 mb-1" style={{ color: 'var(--fs-ink-dark)' }}>
          Reset Password Request
        </h1>
        <p className="small fs-text-muted-dark mb-0">
          Remembered your password?{' '}
          <Link to="/login" className="fw-semibold text-decoration-underline" style={{ color: 'var(--fs-gold-dark)' }}>
            Return to sign in
          </Link>
        </p>
      </div>

      {statusMessage && (
        <div className={`alert ${smtpConfigured ? 'alert-success' : 'alert-warning'} small`} role="alert">
          {statusMessage}
        </div>
      )}

      {error && (
        <div className="alert alert-danger small" role="alert">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="row g-3">
        <div className="col-12">
          <label htmlFor="forgotEmail" className="fs-label">Registered Email Address</label>
          <input
            id="forgotEmail"
            type="email"
            className="fs-input"
            placeholder="you@domain.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="col-12 d-grid pt-1">
          <GoldButton type="submit" variant="dark" disabled={submitting}>
            {submitting ? 'Sending Reset Link...' : 'Send Password Reset Link'}
          </GoldButton>
        </div>
      </form>
    </AuthLayout>
  );
}
