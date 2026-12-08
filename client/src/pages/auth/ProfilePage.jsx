import React, { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import PublicLayout from '../../components/layout/PublicLayout';
import PageHero from '../../components/common/PageHero';
import GoldButton from '../../components/common/GoldButton';
import { ErrorState, LoadingState } from '../../components/common/StateFeedback';
import { useAuth } from '../../context/AuthContext';
import {
  changePasswordApi,
  fetchProfileApi,
  resendVerificationEmailApi,
  updateProfileApi,
  uploadAvatarApi,
} from '../../services/api';

export default function ProfilePage() {
  const { refreshUser, logout } = useAuth();
  const location = useLocation();
  const justRegistered = Boolean(location.state?.justRegistered);
  const initialEmailDelivery = location.state?.emailDelivery;

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [detailsForm, setDetailsForm] = useState({
    fullName: '',
    phone: '',
    addressLine1: '',
    city: '',
    country: 'Sri Lanka',
    preferredContact: 'email',
    notes: '',
  });
  const [savingDetails, setSavingDetails] = useState(false);
  const [detailsStatus, setDetailsStatus] = useState({ type: '', text: '' });

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarStatus, setAvatarStatus] = useState({ type: '', text: '' });

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordStatus, setPasswordStatus] = useState({ type: '', text: '' });

  const [resendingVerify, setResendingVerify] = useState(false);
  const [verifyFeedback, setVerifyFeedback] = useState('');

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchProfileApi();
      const data = res.data;
      setProfile(data);
      setDetailsForm({
        fullName: data.fullName || '',
        phone: data.phone || '',
        addressLine1: data.addressLine1 || '',
        city: data.city || '',
        country: data.country || 'Sri Lanka',
        preferredContact: data.preferredContact || 'email',
        notes: data.notes || '',
      });
    } catch (err) {
      setError(err.message || 'Unable to load profile.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSaveDetails = async (e) => {
    e.preventDefault();
    setSavingDetails(true);
    setDetailsStatus({ type: '', text: '' });
    try {
      const res = await updateProfileApi(detailsForm);
      setProfile(res.data);
      await refreshUser();
      setDetailsStatus({ type: 'success', text: res.message || 'Profile updated.' });
    } catch (err) {
      setDetailsStatus({
        type: 'danger',
        text: err.details?.[0]?.message || err.message || 'Could not update profile.',
      });
    } finally {
      setSavingDetails(false);
    }
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    setAvatarStatus({ type: '', text: '' });
    try {
      const res = await uploadAvatarApi(file);
      setProfile(res.data.profile);
      await refreshUser();
      setAvatarStatus({ type: 'success', text: 'Profile picture updated.' });
    } catch (err) {
      setAvatarStatus({ type: 'danger', text: err.message || 'Failed to upload image.' });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setSavingPassword(true);
    setPasswordStatus({ type: '', text: '' });

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordStatus({ type: 'danger', text: 'New passwords do not match.' });
      setSavingPassword(false);
      return;
    }

    try {
      const res = await changePasswordApi(passwordForm);
      setPasswordStatus({ type: 'success', text: res.message || 'Password updated.' });
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      await loadProfile();
    } catch (err) {
      setPasswordStatus({
        type: 'danger',
        text: err.details?.[0]?.message || err.message || 'Could not change password.',
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleResendVerification = async () => {
    setResendingVerify(true);
    setVerifyFeedback('');
    try {
      const res = await resendVerificationEmailApi();
      setVerifyFeedback(res.message);
    } catch (err) {
      setVerifyFeedback(err.message || 'Could not resend verification email.');
    } finally {
      setResendingVerify(false);
    }
  };

  return (
    <PublicLayout>
      <PageHero
        eyebrow="Client Account"
        title="My FrameStudio"
        emphasis="Profile"
        subtitle="Manage your personal details, profile portrait, security credentials, and email verification status."
        breadcrumbs={[{ label: 'Profile' }]}
      />

      <section className="fs-section fs-surface-ivory">
        <div className="container">
          {loading && <LoadingState dark={false} message="Loading account profile..." />}
          {error && <ErrorState dark={false} message={error} onRetry={loadProfile} />}

          {!loading && !error && profile && (
            <>
              {justRegistered && (
                <div className="alert alert-success mb-4" role="alert">
                  <div className="fw-semibold">Welcome to FrameStudio, {profile.fullName}!</div>
                  <div className="small">
                    {initialEmailDelivery?.sent
                      ? 'We sent a verification link to your email address. Please check your inbox.'
                      : 'Your account is active. Configure SMTP credentials in server/.env to deliver verification emails.'}
                  </div>
                </div>
              )}

              {!profile.isEmailVerified && (
                <div className="p-4 mb-4 bg-white border border-warning d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
                  <div>
                    <div className="fw-semibold text-dark">
                      <i className="bi bi-envelope-exclamation text-warning me-2" />
                      Email Verification Pending
                    </div>
                    <div className="small fs-text-muted-dark">
                      Verify <strong>{profile.email}</strong> to receive booking confirmations and
                      private gallery notifications.
                    </div>
                    {verifyFeedback && <div className="small text-primary mt-1">{verifyFeedback}</div>}
                  </div>
                  <GoldButton
                    variant="dark"
                    size="sm"
                    onClick={handleResendVerification}
                    disabled={resendingVerify}
                  >
                    {resendingVerify ? 'Sending...' : 'Resend Verification Email'}
                  </GoldButton>
                </div>
              )}

              <div className="row g-4">
                {/* Left Column: Avatar & Account Summary */}
                <div className="col-lg-4">
                  <div className="p-4 bg-white border border-secondary-subtle mb-4 text-center">
                    <div className="mx-auto mb-3 position-relative" style={{ width: 120, height: 120 }}>
                      {profile.avatarUrl ? (
                        <img
                          src={profile.avatarUrl}
                          alt={profile.fullName}
                          className="rounded-circle object-fit-cover w-100 h-100 border border-warning"
                        />
                      ) : (
                        <div className="rounded-circle w-100 h-100 bg-dark text-warning d-flex align-items-center justify-content-center font-display fs-1 border border-warning">
                          {(profile.fullName || profile.email)[0].toUpperCase()}
                        </div>
                      )}
                    </div>

                    <h2 className="h4 mb-1" style={{ color: 'var(--fs-ink-dark)' }}>
                      {profile.fullName || 'FrameStudio Client'}
                    </h2>
                    <div className="small fs-text-muted-dark mb-3">{profile.email}</div>

                    <div className="d-flex justify-content-center flex-wrap gap-2 mb-4">
                      <span className="badge bg-dark text-warning text-uppercase px-3 py-2" style={{ letterSpacing: '0.12em' }}>
                        {profile.role}
                      </span>
                      <span
                        className={`badge ${
                          profile.isEmailVerified ? 'bg-success-subtle text-success' : 'bg-warning-subtle text-dark'
                        } px-3 py-2`}
                      >
                        {profile.isEmailVerified ? 'Email Verified' : 'Unverified'}
                      </span>
                      {profile.googleLinked && (
                        <span className="badge bg-light text-dark border px-3 py-2">
                          <i className="bi bi-google me-1" /> Google Linked
                        </span>
                      )}
                    </div>

                    <label className="fs-btn fs-btn-outline-dark fs-btn-sm w-100" style={{ cursor: 'pointer' }}>
                      <i className="bi bi-camera" />
                      {uploadingAvatar ? 'Uploading Photo...' : 'Update Profile Picture'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="d-none"
                        onChange={handleAvatarChange}
                        disabled={uploadingAvatar}
                      />
                    </label>
                    {avatarStatus.text && (
                      <div className={`small mt-2 text-${avatarStatus.type === 'danger' ? 'danger' : 'success'}`}>
                        {avatarStatus.text}
                      </div>
                    )}
                  </div>

                  <div className="p-4 bg-black text-light border border-warning-subtle">
                    <div className="small text-uppercase fs-text-gold mb-3" style={{ letterSpacing: '0.16em' }}>
                      Account Metadata
                    </div>
                    <dl className="row g-2 small mb-4">
                      <dt className="col-5 text-secondary">Account ID</dt>
                      <dd className="col-7">FS-{String(profile.id).padStart(5, '0')}</dd>
                      <dt className="col-5 text-secondary">Role</dt>
                      <dd className="col-7 text-uppercase">{profile.role}</dd>
                      <dt className="col-5 text-secondary">Joined</dt>
                      <dd className="col-7">
                        {profile.createdAt ? new Date(profile.createdAt).toLocaleDateString() : '—'}
                      </dd>
                      <dt className="col-5 text-secondary">Last Login</dt>
                      <dd className="col-7">
                        {profile.lastLoginAt ? new Date(profile.lastLoginAt).toLocaleString() : '—'}
                      </dd>
                    </dl>
                    <GoldButton variant="outline-gold" size="sm" className="w-100" onClick={logout}>
                      Sign Out of Studio
                    </GoldButton>
                  </div>
                </div>

                {/* Right Column: Personal Details & Password Forms */}
                <div className="col-lg-8 d-flex flex-column gap-4">
                  <div className="p-4 p-md-5 bg-white border border-secondary-subtle">
                    <h3 className="h4 mb-3" style={{ color: 'var(--fs-ink-dark)' }}>
                      Personal Details &amp; Contact Preferences
                    </h3>

                    {detailsStatus.text && (
                      <div className={`alert alert-${detailsStatus.type} small`} role="alert">
                        {detailsStatus.text}
                      </div>
                    )}

                    <form onSubmit={handleSaveDetails} className="row g-3">
                      <div className="col-md-6">
                        <label htmlFor="profName" className="fs-label">Full Name *</label>
                        <input
                          id="profName"
                          type="text"
                          className="fs-input"
                          value={detailsForm.fullName}
                          onChange={(e) => setDetailsForm({ ...detailsForm, fullName: e.target.value })}
                          required
                        />
                      </div>
                      <div className="col-md-6">
                        <label htmlFor="profPhone" className="fs-label">Phone Number</label>
                        <input
                          id="profPhone"
                          type="tel"
                          className="fs-input"
                          value={detailsForm.phone}
                          onChange={(e) => setDetailsForm({ ...detailsForm, phone: e.target.value })}
                        />
                      </div>
                      <div className="col-md-6">
                        <label htmlFor="profAddress" className="fs-label">Address Line</label>
                        <input
                          id="profAddress"
                          type="text"
                          className="fs-input"
                          value={detailsForm.addressLine1}
                          onChange={(e) => setDetailsForm({ ...detailsForm, addressLine1: e.target.value })}
                        />
                      </div>
                      <div className="col-md-3">
                        <label htmlFor="profCity" className="fs-label">City</label>
                        <input
                          id="profCity"
                          type="text"
                          className="fs-input"
                          value={detailsForm.city}
                          onChange={(e) => setDetailsForm({ ...detailsForm, city: e.target.value })}
                        />
                      </div>
                      <div className="col-md-3">
                        <label htmlFor="profCountry" className="fs-label">Country</label>
                        <input
                          id="profCountry"
                          type="text"
                          className="fs-input"
                          value={detailsForm.country}
                          onChange={(e) => setDetailsForm({ ...detailsForm, country: e.target.value })}
                        />
                      </div>
                      <div className="col-md-6">
                        <label htmlFor="profContactPref" className="fs-label">Preferred Contact Method</label>
                        <select
                          id="profContactPref"
                          className="fs-select"
                          value={detailsForm.preferredContact}
                          onChange={(e) => setDetailsForm({ ...detailsForm, preferredContact: e.target.value })}
                        >
                          <option value="email">Email</option>
                          <option value="phone">Phone Call</option>
                          <option value="whatsapp">WhatsApp</option>
                        </select>
                      </div>
                      <div className="col-12">
                        <label htmlFor="profNotes" className="fs-label">Creative / Accessibility Notes</label>
                        <textarea
                          id="profNotes"
                          rows="3"
                          className="fs-textarea"
                          placeholder="Share any preferred communication windows or aesthetic preferences..."
                          value={detailsForm.notes}
                          onChange={(e) => setDetailsForm({ ...detailsForm, notes: e.target.value })}
                        />
                      </div>
                      <div className="col-12 d-flex justify-content-end pt-2">
                        <GoldButton type="submit" variant="dark" size="sm" disabled={savingDetails}>
                          {savingDetails ? 'Saving Changes...' : 'Save Personal Details'}
                        </GoldButton>
                      </div>
                    </form>
                  </div>

                  <div className="p-4 p-md-5 bg-white border border-secondary-subtle">
                    <h3 className="h4 mb-1" style={{ color: 'var(--fs-ink-dark)' }}>
                      {profile.hasPassword ? 'Change Password' : 'Set Account Password'}
                    </h3>
                    <p className="small fs-text-muted-dark mb-3">
                      {profile.hasPassword
                        ? 'Update your password regularly to keep your private gallery vault secure.'
                        : 'Your account was created via Google Sign-In. Set an optional password to sign in with email too.'}
                    </p>

                    {passwordStatus.text && (
                      <div className={`alert alert-${passwordStatus.type} small`} role="alert">
                        {passwordStatus.text}
                      </div>
                    )}

                    <form onSubmit={handlePasswordSubmit} className="row g-3">
                      {profile.hasPassword && (
                        <div className="col-12">
                          <label htmlFor="curPass" className="fs-label">Current Password *</label>
                          <input
                            id="curPass"
                            type="password"
                            className="fs-input"
                            value={passwordForm.currentPassword}
                            onChange={(e) =>
                              setPasswordForm({ ...passwordForm, currentPassword: e.target.value })
                            }
                            required
                          />
                        </div>
                      )}
                      <div className="col-md-6">
                        <label htmlFor="newPass" className="fs-label">New Password *</label>
                        <input
                          id="newPass"
                          type="password"
                          className="fs-input"
                          placeholder="Min 8 chars, upper, lower, number"
                          value={passwordForm.newPassword}
                          onChange={(e) =>
                            setPasswordForm({ ...passwordForm, newPassword: e.target.value })
                          }
                          required
                        />
                      </div>
                      <div className="col-md-6">
                        <label htmlFor="confNewPass" className="fs-label">Confirm Password *</label>
                        <input
                          id="confNewPass"
                          type="password"
                          className="fs-input"
                          value={passwordForm.confirmPassword}
                          onChange={(e) =>
                            setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })
                          }
                          required
                        />
                      </div>
                      <div className="col-12 d-flex justify-content-end pt-2">
                        <GoldButton type="submit" variant="dark" size="sm" disabled={savingPassword}>
                          {savingPassword ? 'Updating...' : profile.hasPassword ? 'Change Password' : 'Set Password'}
                        </GoldButton>
                      </div>
                    </form>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </section>
    </PublicLayout>
  );
}
