import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useNotifications } from '../../context/NotificationContext';

export default function NotificationBell() {
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications();
  const [open, setOpen] = useState(false);

  return (
    <div
      className="position-relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        className="btn btn-sm btn-outline-secondary text-light border-secondary-subtle position-relative"
        onClick={() => setOpen((p) => !p)}
        aria-label="Notifications"
      >
        <i className="bi bi-bell" />
        {unreadCount > 0 && (
          <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-warning text-dark" style={{ fontSize: '0.62rem' }}>
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="fs-nav-dropdown p-0"
          style={{ right: 0, left: 'auto', width: '320px', maxHeight: '420px', overflowY: 'auto' }}
        >
          <div className="d-flex justify-content-between align-items-center px-3 py-2 border-bottom border-secondary-subtle">
            <span className="small text-uppercase fs-text-gold fw-semibold" style={{ letterSpacing: '0.12em' }}>
              Notifications
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                className="btn btn-link btn-sm p-0 text-secondary text-decoration-none"
                onClick={markAllAsRead}
              >
                Mark all read
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <div className="p-3 small text-secondary text-center">No notifications yet.</div>
          ) : (
            notifications.slice(0, 6).map((n) => (
              <div
                key={n.id}
                className={`p-3 border-bottom border-secondary-subtle ${!n.isRead ? 'bg-dark' : ''}`}
              >
                <div className="d-flex justify-content-between gap-2">
                  <div className="small fw-semibold text-light">{n.title}</div>
                  {!n.isRead && (
                    <button
                      type="button"
                      className="btn btn-link btn-sm p-0 fs-text-gold text-decoration-none"
                      onClick={() => markAsRead(n.id)}
                      title="Mark read"
                    >
                      &bull;
                    </button>
                  )}
                </div>
                <div className="small text-secondary mb-1">{n.message}</div>
                {n.actionUrl && (
                  <Link
                    to={n.actionUrl}
                    className="small fs-text-gold text-decoration-none"
                    onClick={() => {
                      if (!n.isRead) markAsRead(n.id);
                      setOpen(false);
                    }}
                  >
                    Open &rarr;
                  </Link>
                )}
              </div>
            ))
          )}

          <div className="p-2 text-center">
            <Link
              to="/notifications"
              className="small text-light text-decoration-none"
              onClick={() => setOpen(false)}
            >
              View All &amp; Preferences
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
