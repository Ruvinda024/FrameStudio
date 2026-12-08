import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from '../../components/auth/AuthLayout';
import AuthField from '../../components/auth/AuthField';
import GoogleSignInButton from '../../components/auth/GoogleSignInButton';
import { useAuth } from '../../context/AuthContext';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget = location.state?.from?.pathname || '/profile';

  const [form, setForm] = useState({ email: '', password: '', rememberMe: true });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await login(form);
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setError(err.details?.[0]?.message || err.message || 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      mode="login"
      eyebrow="Client Access"
      title="Welcome back to"
      emphasis="FrameStudio"
      subtitle="Sign in to manage your client profile, verify booking readiness, and open your private digital gallery vault."
    >
      <div className="mb-4">
        <h1 className="fs-card-title">Welcome back</h1>
        <p className="small fs-text-muted-dark mb-0">Sign in to continue to your studio account.</p>
      </div>

      {error && <div className="alert alert-danger small d-flex gap-2 align-items-start" role="alert"><i className="bi bi-exclamation-circle mt-1" />{error}</div>}

      <form onSubmit={handleSubmit} className="d-grid gap-3" noValidate={false}>
        <AuthField id="loginEmail" label="Email address" icon="bi-envelope" type="email" autoComplete="email" value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })} valid={EMAIL_RE.test(form.email)} required />
        <AuthField id="loginPassword" label="Password" icon="bi-lock" type="password" autoComplete="current-password" value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })} required />

        <div className="d-flex justify-content-between align-items-center">
          <div className="form-check form-switch mb-0">
            <input className="form-check-input fs-switch" type="checkbox" role="switch" id="rememberMe" checked={form.rememberMe}
              onChange={(e) => setForm({ ...form, rememberMe: e.target.checked })} />
            <label className="form-check-label small" htmlFor="rememberMe">Keep me signed in</label>
          </div>
          <Link to="/forgot-password" className="small text-decoration-none fs-link-gold">Forgot password?</Link>
        </div>

        <button type="submit" className="btn fs-submit" disabled={submitting}>
          <span>{submitting ? 'Signing in…' : 'Sign in'}</span>
          {!submitting && <i className="bi bi-arrow-right" />}
        </button>
      </form>

      <div className="fs-or"><span>or continue with</span></div>

      <GoogleSignInButton rememberMe={form.rememberMe} onSuccess={() => navigate(redirectTarget, { replace: true })} onError={(msg) => setError(msg)} />

      <p className="small text-center mt-4 mb-0 fs-text-muted-dark">
        New to FrameStudio? <Link to="/register" className="fw-semibold fs-link-gold">Create a client account</Link>
      </p>
    </AuthLayout>
  );
}
