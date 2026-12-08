import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AuthLayout from '../../components/auth/AuthLayout';
import GoldButton from '../../components/common/GoldButton';
import { resetPasswordApi } from '../../services/api';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const tokenFromUrl = searchParams.get('token') || '';

  const [form, setForm] = useState({
    token: tokenFromUrl,
    password: '',
    confirmPassword: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState('');
  const [details, setDetails] = useState([]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setDetails([]);

    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      setSubmitting(false);
      return;
    }

    try {
      await resetPasswordApi(form);
      setCompleted(true);
    } catch (err) {
      setError(err.message || 'Unable to reset password.');
      setDetails(err.details || []);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Password Security"
      title="Choose a New"
      emphasis="Account Password"
      subtitle="Completing a password reset invalidates all prior sessions across devices for your security."
    >
      <div className="mb-4">
        <span className="fs-eyebrow mb-2">Reset Password</span>
        <h1 className="h2 mb-1" style={{ color: 'var(--fs-ink-dark)' }}>
          Set New Password
        </h1>
      </div>

      {completed ? (
        <div className="alert alert-success" role="alert">
          <div className="fw-semibold mb-1">Password Updated Successfully</div>
          <p className="small mb-3">
            All previous sessions have been closed. You may now sign in with your new password.
          </p>
          <GoldButton variant="dark" size="sm" to="/login">
            Sign In Now
          </GoldButton>
        </div>
      ) : (
        <>
          {error && (
            <div className="alert alert-danger small" role="alert">
              <div className="fw-semibold">{error}</div>
              {details.length > 0 && (
                <ul className="mb-0 mt-1 ps-3">
                  {details.map((d, idx) => (
                    <li key={idx}>{d.message}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="row g-3">
            {!tokenFromUrl && (
              <div className="col-12">
                <label htmlFor="resetToken" className="fs-label">Reset Token</label>
                <input
                  id="resetToken"
                  type="text"
                  className="fs-input"
                  placeholder="Paste the token from your reset email"
                  value={form.token}
                  onChange={(e) => setForm({ ...form, token: e.target.value })}
                  required
                />
              </div>
            )}

            <div className="col-12">
              <label htmlFor="resetPass" className="fs-label">New Password *</label>
              <input
                id="resetPass"
                type="password"
                className="fs-input"
                placeholder="Min 8 chars, upper, lower, number"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
              />
            </div>

            <div className="col-12">
              <label htmlFor="resetConfirm" className="fs-label">Confirm New Password *</label>
              <input
                id="resetConfirm"
                type="password"
                className="fs-input"
                placeholder="Re-enter new password"
                value={form.confirmPassword}
                onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                required
              />
            </div>

            <div className="col-12 d-grid pt-1">
              <GoldButton type="submit" variant="dark" disabled={submitting}>
                {submitting ? 'Updating Password...' : 'Update Password'}
              </GoldButton>
            </div>
          </form>

          <div className="mt-4 small">
            <Link to="/forgot-password" className="text-decoration-none" style={{ color: 'var(--fs-gold-dark)' }}>
              Need a new reset link? Request again &rarr;
            </Link>
          </div>
        </>
      )}
    </AuthLayout>
  );
}
