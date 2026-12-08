import React from 'react';
import { Link } from 'react-router-dom';
import AdminLayout from '../../components/admin/AdminLayout';
import GoldButton from '../../components/common/GoldButton';
import { EmptyState } from '../../components/common/StateFeedback';
import { useNotifications } from '../../context/NotificationContext';

export default function AdminNotificationsPage() {
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications();

  return (
    <AdminLayout
      title="Admin Notification Center"
      breadcrumbs={['Notifications']}
      actions={
        <div className="d-flex flex-wrap gap-2">
          <GoldButton variant="outline-gold" size="sm" to="/admin/emails">
            Email Automation &amp; Logs
          </GoldButton>
          {unreadCount > 0 && (
            <GoldButton variant="gold" size="sm" onClick={markAllAsRead}>
              Mark All Read ({unreadCount})
            </GoldButton>
          )}
        </div>
      }
    >
      {notifications.length === 0 ? (
        <EmptyState dark={false} icon="bi-bell" title="No notifications yet" />
      ) : (
        <div className="d-flex flex-column gap-3">
          {notifications.map((n) => (
            <div key={n.id} className={`p-4 bg-white border ${!n.isRead ? 'border-dark' : 'border-secondary-subtle'}`}>
              <div className="d-flex justify-content-between align-items-start gap-3">
                <div>
                  <div className="small text-uppercase fs-text-gold mb-1">{n.type.replace(/_/g, ' ')}</div>
                  <h2 className="h5 mb-1">{n.title}</h2>
                  <p className="small text-muted mb-1">{n.message}</p>
                  <div className="small text-secondary">{new Date(n.createdAt).toLocaleString()}</div>
                </div>
                <div className="d-flex gap-2">
                  {!n.isRead && (
                    <button className="btn btn-sm btn-outline-dark" onClick={() => markAsRead(n.id)}>
                      Mark Read
                    </button>
                  )}
                  {n.actionUrl && (
                    <Link to={n.actionUrl} className="btn btn-sm btn-dark text-warning">Open</Link>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </AdminLayout>
  );
}
