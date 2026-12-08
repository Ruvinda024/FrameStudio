import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PublicLayout from '../../components/layout/PublicLayout';
import PageHero from '../../components/common/PageHero';
import GoldButton from '../../components/common/GoldButton';
import { EmptyState } from '../../components/common/StateFeedback';
import { useNotifications } from '../../context/NotificationContext';
import { fetchNotificationPrefsApi, saveNotificationPrefsApi } from '../../services/api';

export default function NotificationsPage() {
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications();
  const [prefs, setPrefs] = useState({
    emailEnabled: true,
    realtimeEnabled: true,
    bookingUpdates: true,
    bookingReminders: true,
    galleryUpdates: true,
    expirationReminders: true,
    marketingEmails: true,
    promotionalOffers: true,
  });
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefsMsg, setPrefsMsg] = useState('');

  useEffect(() => {
    fetchNotificationPrefsApi()
      .then((res) => {
        if (res.data) setPrefs(res.data);
      })
      .catch(() => {});
  }, []);

  const handleSavePrefs = async (e) => {
    e.preventDefault();
    setSavingPrefs(true);
    setPrefsMsg('');
    try {
      const res = await saveNotificationPrefsApi(prefs);
      setPrefs(res.data);
      setPrefsMsg('Notification preferences updated.');
    } finally {
      setSavingPrefs(false);
    }
  };

  return (
    <PublicLayout>
      <PageHero
        eyebrow="Real-Time Studio Feed"
        title="Notifications &"
        emphasis="Preferences"
        subtitle="Stay updated on booking confirmations, PayHere receipts, photographer assignments, and private gallery deliveries."
        breadcrumbs={[{ label: 'Notifications' }]}
      />

      <section className="fs-section fs-surface-ivory">
        <div className="container">
          <div className="row g-5">
            <div className="col-lg-8">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h2 className="h4 mb-0" style={{ color: 'var(--fs-ink-dark)' }}>
                  Inbox ({unreadCount} unread)
                </h2>
                {unreadCount > 0 && (
                  <GoldButton variant="outline-dark" size="sm" onClick={markAllAsRead}>
                    Mark All Read
                  </GoldButton>
                )}
              </div>

              {notifications.length === 0 ? (
                <EmptyState
                  dark={false}
                  icon="bi-bell"
                  title="No notifications yet"
                  message="Real-time updates for bookings, payments, and delivered galleries will appear here."
                />
              ) : (
                <div className="d-flex flex-column gap-3">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`p-4 bg-white border ${!n.isRead ? 'border-dark' : 'border-secondary-subtle'}`}
                    >
                      <div className="d-flex justify-content-between align-items-start gap-3">
                        <div>
                          <div className="small text-uppercase fs-text-gold mb-1">{n.type.replace(/_/g, ' ')}</div>
                          <h3 className="h5 mb-1" style={{ color: 'var(--fs-ink-dark)' }}>{n.title}</h3>
                          <p className="small fs-text-muted-dark mb-2">{n.message}</p>
                          <div className="small text-muted">
                            {new Date(n.createdAt).toLocaleString()}
                          </div>
                        </div>
                        <div className="d-flex flex-column align-items-end gap-2">
                          {!n.isRead && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-dark"
                              onClick={() => markAsRead(n.id)}
                            >
                              Mark Read
                            </button>
                          )}
                          {n.actionUrl && (
                            <Link to={n.actionUrl} className="small fw-semibold text-decoration-none" style={{ color: 'var(--fs-gold-dark)' }}>
                              Open &rarr;
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="col-lg-4">
              <div className="p-4 bg-white border border-secondary-subtle">
                <h3 className="h5 mb-3" style={{ color: 'var(--fs-ink-dark)' }}>
                  Alert Preferences
                </h3>
                {prefsMsg && <div className="alert alert-success small py-2">{prefsMsg}</div>}
                <form onSubmit={handleSavePrefs} className="d-flex flex-column gap-3 small">
                  {[
                    { key: 'realtimeEnabled', label: 'Live Socket.IO Alerts' },
                    { key: 'emailEnabled', label: 'General Email Updates' },
                    { key: 'bookingUpdates', label: 'Booking & Schedule Alerts' },
                    { key: 'bookingReminders', label: 'Upcoming Event Reminders' },
                    { key: 'galleryUpdates', label: 'Gallery Delivery & Media Alerts' },
                    { key: 'expirationReminders', label: 'Gallery Expiration Reminders' },
                    { key: 'marketingEmails', label: 'Studio Newsletters & Stories' },
                    { key: 'promotionalOffers', label: 'Promotional Offers & Discounts' },
                  ].map((opt) => (
                    <label key={opt.key} className="form-check-label d-flex justify-content-between align-items-center">
                      <span>{opt.label}</span>
                      <input
                        type="checkbox"
                        className="form-check-input"
                        checked={Boolean(prefs[opt.key])}
                        onChange={(e) => setPrefs({ ...prefs, [opt.key]: e.target.checked })}
                      />
                    </label>
                  ))}
                  <p className="text-muted mb-0" style={{ fontSize: '0.75rem' }}>
                    Essential account verification, password security notices, and verified payment receipts remain active automatically.
                  </p>
                  <GoldButton type="submit" variant="dark" size="sm" disabled={savingPrefs}>
                    {savingPrefs ? 'Saving...' : 'Save Preferences'}
                  </GoldButton>
                </form>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
