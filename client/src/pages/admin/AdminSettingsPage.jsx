import React, { useCallback, useEffect, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import GoldButton from '../../components/common/GoldButton';
import { ErrorState, LoadingState } from '../../components/common/StateFeedback';
import { useAuth } from '../../context/AuthContext';
import {
  fetchAdminSettingsApi,
  fetchStaffAccountsApi,
  updateAdminSettingsApi,
  updateUserRoleApi,
} from '../../services/adminApi';

export default function AdminSettingsPage() {
  const { user } = useAuth();
  const [settings, setSettings] = useState({});
  const [integrations, setIntegrations] = useState({});
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sRes, stRes] = await Promise.all([
        fetchAdminSettingsApi(),
        fetchStaffAccountsApi(),
      ]);
      setSettings(sRes.data?.settings || {});
      setIntegrations(sRes.data?.integrations || {});
      setStaff(stRes.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback('');
    try {
      const res = await updateAdminSettingsApi(settings);
      setSettings(res.data?.settings || settings);
      setFeedback('Studio settings saved.');
    } catch (err) {
      setFeedback(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleRoleChange = async (userId, nextRole) => {
    setFeedback('');
    try {
      const res = await updateUserRoleApi(userId, nextRole);
      setStaff(res.data || []);
      setFeedback('User role updated.');
    } catch (err) {
      setFeedback(err.message);
    }
  };

  return (
    <AdminLayout title="Studio Settings & Role Permissions" breadcrumbs={['Settings']}>
      {feedback && <div className="alert alert-info small mb-4">{feedback}</div>}
      {loading && <LoadingState dark={false} message="Loading settings..." />}
      {error && <ErrorState dark={false} message={error} onRetry={load} />}

      {!loading && !error && (
        <div className="row g-4">
          <div className="col-lg-7">
            <form onSubmit={handleSaveSettings} className="p-4 bg-white border border-secondary-subtle row g-3 mx-0">
              <h2 className="h5 mb-2">Business, Booking &amp; Gallery Configuration</h2>
              {[
                { key: 'studio_name', label: 'Studio Brand Name' },
                { key: 'studio_tagline', label: 'Studio Tagline' },
                { key: 'studio_email', label: 'Concierge Email' },
                { key: 'studio_phone', label: 'Phone Number' },
                { key: 'studio_address', label: 'Colombo Studio Address' },
                { key: 'galle_atelier_address', label: 'Galle Studio Address' },
                { key: 'default_currency', label: 'Currency (LKR / USD)' },
                { key: 'default_deposit_percent', label: 'Default Deposit %' },
                { key: 'tax_rate_percent', label: 'Tax Rate %' },
                { key: 'booking_lead_days', label: 'Minimum Booking Lead Days' },
                { key: 'gallery_default_expiry_days', label: 'Default Gallery Expiry (Days)' },
                { key: 'admin_alerts_email', label: 'Admin Alerts Email' },
              ].map((field) => (
                <div className="col-md-6" key={field.key}>
                  <label className="fs-label">{field.label}</label>
                  <input
                    className="fs-input py-2"
                    value={settings[field.key] ?? ''}
                    onChange={(e) => setSettings({ ...settings, [field.key]: e.target.value })}
                  />
                </div>
              ))}
              <div className="col-12 d-flex justify-content-end pt-2">
                <GoldButton type="submit" variant="dark" size="sm" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Studio Settings'}
                </GoldButton>
              </div>
            </form>
          </div>

          <div className="col-lg-5 d-flex flex-column gap-4">
            <div className="p-4 bg-black text-light border border-warning-subtle">
              <h2 className="h5 text-light mb-3">External Integration Readiness</h2>
              <p className="small text-secondary mb-3">
                Secrets remain strictly in server environment variables and are never sent to the browser.
              </p>
              <ul className="list-unstyled small mb-0 d-flex flex-column gap-2">
                {[
                  ['PayHere Payment Gateway', integrations.payhereConfigured ? (integrations.payhereSandbox ? 'Sandbox Ready' : 'Live Ready') : 'Not Configured'],
                  ['Google OAuth 2.0', integrations.googleOAuthConfigured ? 'Configured' : 'Not Configured'],
                  ['Nodemailer SMTP', integrations.smtpConfigured ? 'Configured' : 'Not Configured'],
                  ['Cloudinary Private Storage', integrations.cloudinaryConfigured ? 'Configured' : 'Using Local Private Storage'],
                ].map(([label, state]) => (
                  <li key={label} className="d-flex justify-content-between py-1 border-bottom border-secondary-subtle">
                    <span className="text-secondary">{label}</span>
                    <strong className="fs-text-gold">{state}</strong>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-4 bg-white border border-secondary-subtle">
              <h2 className="h5 mb-2">Role-Based Access Control</h2>
              <p className="small text-muted mb-3">
                Only <strong>Super Admin</strong> may assign or revoke Admin / Super Admin roles.
              </p>
              <div className="table-responsive" style={{ maxHeight: 340 }}>
                <table className="table table-sm align-middle mb-0 small">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Role</th>
                    </tr>
                  </thead>
                  <tbody>
                    {staff.map((u) => (
                      <tr key={u.id}>
                        <td>
                          <div className="fw-medium">{u.full_name || u.email}</div>
                          <div className="text-muted">{u.email}</div>
                        </td>
                        <td>
                          <select
                            className="fs-select py-1"
                            value={u.role}
                            disabled={u.id === user?.id}
                            onChange={(e) => handleRoleChange(u.id, e.target.value)}
                          >
                            <option value="customer">customer</option>
                            <option value="photographer">photographer</option>
                            <option value="manager">manager</option>
                            <option value="admin">admin</option>
                            <option value="super_admin">super_admin</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
