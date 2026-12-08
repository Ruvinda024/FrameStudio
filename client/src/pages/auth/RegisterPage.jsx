import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../../components/auth/AuthLayout';
import AuthField from '../../components/auth/AuthField';
import PasswordMeter from '../../components/auth/PasswordMeter';
import GoogleSignInButton from '../../components/auth/GoogleSignInButton';
import { useAuth } from '../../context/AuthContext';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '', confirmPassword: '', acceptTerms: false });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState([]);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setFieldErrors([]);

    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      setSubmitting(false);
      return;
    }
    if (!form.acceptTerms) {
      setError('Please accept the Terms and Conditions and Privacy Policy.');
      setSubmitting(false);
      return;
    }
    try {
      const res = await register(form);
      navigate('/profile', { replace: true, state: { justRegistered: true, emailDelivery: res.data?.emailDelivery } });
    } catch (err) {
      setError(err.message || 'Registration failed.');
      setFieldErrors(err.details || []);
    } finally {
      setSubmitting(false);
    }
  };

  const match = form.confirmPassword && form.confirmPassword === form.password;

  return (
    <AuthLayout
      mode="register"
      eyebrow="Client Membership"
      title="Create your"
      emphasis="FrameStudio account"
      subtitle="Register to track bookings, save favourite portfolio frames, and unlock private 4K delivery vaults."
    >
      <div className="mb-4">
        <h1 className="fs-card-title">Join FrameStudio</h1>
        <p className="small fs-text-muted-dark mb-0">Takes under a minute. Your details stay private.</p>
      </div>

      {error && (
        <div className="alert alert-danger small" role="alert">
          <div className="fw-semibold"><i className="bi bi-exclamation-circle me-2" />{error}</div>
          {fieldErrors.length > 0 && <ul className="mb-0 mt-1 ps-4">{fieldErrors.map((item, i) => <li key={i}>{item.message}</li>)}</ul>}
        </div>
      )}

      <form onSubmit={handleSubmit} className="row g-3">
        <div className="col-12"><AuthField id="regName" label="Full name" icon="bi-person" autoComplete="name" value={form.fullName} onChange={set('fullName')} valid={form.fullName.trim().length > 2} required /></div>
        <div className="col-12"><AuthField id="regEmail" label="Email address" icon="bi-envelope" type="email" autoComplete="email" value={form.email} onChange={set('email')} valid={EMAIL_RE.test(form.email)} required /></div>
        <div className="col-12"><AuthField id="regPhone" label="Phone (+94 77 123 4567)" icon="bi-telephone" type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} valid={form.phone.replace(/\D/g, '').length >= 9} required /></div>

        <div className="col-12 col-sm-6">
          <AuthField id="regPass" label="Password" icon="bi-lock" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} required />
        </div>
        <div className="col-12 col-sm-6">
          <AuthField id="regConfirm" label="Confirm password" icon="bi-shield-check" type="password" autoComplete="new-password" value={form.confirmPassword} onChange={set('confirmPassword')} required />
        </div>
        <div className="col-12 d-flex flex-wrap justify-content-between gap-2 mt-2">
          <PasswordMeter value={form.password} />
          {form.confirmPassword && (
            <small style={{ color: match ? '#198754' : '#dc3545' }}>{match ? '\u2713 Passwords match' : 'Passwords do not match yet'}</small>
          )}
        </div>

        <div className="col-12">
          <label className="form-check-label d-flex align-items-start gap-2 small">
            <input type="checkbox" className="form-check-input mt-1 fs-switch-check" checked={form.acceptTerms} onChange={(e) => setForm({ ...form, acceptTerms: e.target.checked })} required />
            <span>
              I accept the <Link to="/terms-and-conditions" target="_blank" className="fs-link-gold">Terms &amp; Conditions</Link> and{' '}
              <Link to="/privacy-policy" target="_blank" className="fs-link-gold">Privacy Policy</Link>.
            </span>
          </label>
        </div>

        <div className="col-12 d-grid pt-1">
          <button type="submit" className="btn fs-submit" disabled={submitting}>
            <span>{submitting ? 'Creating account…' : 'Create client account'}</span>
            {!submitting && <i className="bi bi-arrow-right" />}
          </button>
        </div>
      </form>

      <div className="fs-or"><span>or register with</span></div>

      <GoogleSignInButton text="signup_with" onSuccess={() => navigate('/profile', { replace: true })} onError={(msg) => setError(msg)} />

      <p className="small text-center mt-4 mb-0 fs-text-muted-dark">
        Already registered? <Link to="/login" className="fw-semibold fs-link-gold">Sign in here</Link>
      </p>
    </AuthLayout>
  );
}
