import { motion } from 'framer-motion';
import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import BrandMark from '../common/BrandMark';
import NotificationBell from '../notifications/NotificationBell';
import { useAuth } from '../../context/AuthContext';

const NAV_GROUPS = [
  {
    heading: 'Overview',
    items: [
      { label: 'Executive Overview', to: '/admin', icon: 'bi-speedometer2', end: true, staffOk: true },
    ],
  },
  {
    heading: 'Operations',
    items: [
      { label: 'Bookings', to: '/admin/bookings', icon: 'bi-calendar-check', staffOk: true },
      { label: 'Availability', to: '/admin/availability', icon: 'bi-calendar3', staffOk: true },
      { label: 'Galleries', to: '/admin/galleries', icon: 'bi-images', staffOk: true },
    ],
  },
  {
    heading: 'Clients & Catalog',
    items: [
      { label: 'Customers', to: '/admin/customers', icon: 'bi-people', staffOk: false },
      { label: 'Photographers', to: '/admin/photographers', icon: 'bi-camera', staffOk: false },
      { label: 'Packages', to: '/admin/packages', icon: 'bi-box-seam', staffOk: false },
    ],
  },
  {
    heading: 'Finance & Reports',
    items: [
      { label: 'Payments & Refunds', to: '/admin/payments', icon: 'bi-credit-card', staffOk: false },
      { label: 'Coupons', to: '/admin/coupons', icon: 'bi-ticket-perforated', staffOk: false },
      { label: 'Reports & Analytics', to: '/admin/analytics', icon: 'bi-bar-chart-line', staffOk: false },
    ],
  },
  {
    heading: 'Engagement & System',
    items: [
      { label: 'Reviews', to: '/admin/reviews', icon: 'bi-star', staffOk: true },
      { label: 'Contact Inquiries', to: '/admin/inquiries', icon: 'bi-envelope', staffOk: true },
      { label: 'Notifications', to: '/admin/notifications', icon: 'bi-bell', staffOk: true },
      { label: 'Email Automation', to: '/admin/emails', icon: 'bi-envelope-paper', staffOk: false },
      { label: 'Audit Logs', to: '/admin/audit-logs', icon: 'bi-shield-check', staffOk: false },
      { label: 'Settings & Roles', to: '/admin/settings', icon: 'bi-gear', staffOk: false },
    ],
  },
];

export default function AdminLayout({ title, breadcrumbs = [], actions = null, children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickJump, setQuickJump] = useState('');
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const isFullAdmin = ['admin', 'super_admin'].includes(String(user?.role).toLowerCase());
  const allItems = NAV_GROUPS.flatMap((g) => g.items).filter((i) => isFullAdmin || i.staffOk);
  const quickMatches = quickJump.trim()
    ? allItems.filter((i) => i.label.toLowerCase().includes(quickJump.trim().toLowerCase()))
    : [];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="fs-admin-shell">
      {sidebarOpen && (
        <div className="fs-admin-backdrop d-lg-none" onClick={() => setSidebarOpen(false)} />
      )}

      <aside className={`fs-admin-sidebar ${sidebarOpen ? 'is-open' : ''}`}>
        <div className="p-3 px-4 border-bottom border-secondary-subtle d-flex justify-content-between align-items-center">
          <Link to="/" className="text-decoration-none">
            <BrandMark light />
          </Link>
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary d-lg-none"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <i className="bi bi-x-lg" />
          </button>
        </div>

        <div className="p-3 overflow-y-auto flex-grow-1">
          {NAV_GROUPS.map((group) => {
            const visible = group.items.filter((item) => isFullAdmin || item.staffOk);
            if (visible.length === 0) return null;
            return (
              <div key={group.heading} className="mb-3">
                <div className="px-2 mb-1 text-uppercase text-secondary" style={{ fontSize: '0.66rem', letterSpacing: '0.18em' }}>
                  {group.heading}
                </div>
                <ul className="list-unstyled mb-0 d-flex flex-column gap-1">
                  {visible.map((item) => (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={Boolean(item.end)}
                        onClick={() => setSidebarOpen(false)}
                        className={({ isActive }) => `fs-admin-nav-item ${isActive ? 'is-active' : ''}`}
                      >
                        <i className={`bi ${item.icon}`} />
                        <span>{item.label}</span>
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        <div className="p-3 border-top border-secondary-subtle small">
          <Link to="/" className="text-secondary text-decoration-none d-flex align-items-center gap-2">
            <i className="bi bi-box-arrow-up-right fs-text-gold" />
            <span>View Public Storefront</span>
          </Link>
        </div>
      </aside>

      <div className="fs-admin-main">
        <header className="fs-admin-topbar px-3 px-md-4 py-3 d-flex justify-content-between align-items-center gap-3">
          <div className="d-flex align-items-center gap-3">
            <button
              type="button"
              className="btn btn-sm btn-outline-light d-lg-none"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin navigation"
            >
              <i className="bi bi-list fs-5" />
            </button>
            <div>
              <nav aria-label="Breadcrumb" className="small text-secondary">
                <Link to="/admin" className="text-secondary text-decoration-none">Admin</Link>
                {breadcrumbs.map((b, idx) => {
                  const label = typeof b === 'string' ? b : b?.label || '';
                  const to = typeof b === 'object' ? b?.to : null;
                  return (
                    <span key={`${label}-${idx}`}>
                      {' / '}
                      {to ? (
                        <Link to={to} className="text-secondary text-decoration-none">{label}</Link>
                      ) : (
                        <span className="fs-text-gold">{label}</span>
                      )}
                    </span>
                  );
                })}
              </nav>
              <h1 className="h4 text-light mb-0">{title}</h1>
            </div>
          </div>

          <div className="d-flex align-items-center gap-3">
            <div className="position-relative d-none d-md-block" style={{ width: '220px' }}>
              <input
                type="search"
                className="fs-input py-1 px-3 small"
                placeholder="Quick jump module..."
                value={quickJump}
                onChange={(e) => setQuickJump(e.target.value)}
              />
              {quickMatches.length > 0 && (
                <div className="fs-nav-dropdown" style={{ width: '100%' }}>
                  {quickMatches.slice(0, 6).map((m) => (
                    <Link
                      key={m.to}
                      to={m.to}
                      className="fs-nav-dropdown-item small text-light"
                      onClick={() => setQuickJump('')}
                    >
                      <i className={`bi ${m.icon} me-2 fs-text-gold`} />
                      {m.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <NotificationBell />

            <div className="position-relative">
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary text-light d-inline-flex align-items-center gap-2"
                onClick={() => setUserMenuOpen((p) => !p)}
              >
                <i className="bi bi-person-badge fs-text-gold" />
                <span className="d-none d-sm-inline">{user?.fullName?.split(' ')[0] || 'Admin'}</span>
              </button>
              {userMenuOpen && (
                <div className="fs-nav-dropdown" style={{ right: 0, left: 'auto', minWidth: '210px' }}>
                  <div className="px-3 py-2 border-bottom border-secondary-subtle small">
                    <div className="text-light fw-semibold">{user?.fullName}</div>
                    <div className="text-warning text-uppercase" style={{ fontSize: '0.68rem' }}>{user?.role}</div>
                  </div>
                  <Link to="/profile" className="fs-nav-dropdown-item small text-light" onClick={() => setUserMenuOpen(false)}>
                    My Profile
                  </Link>
                  <button type="button" className="fs-nav-dropdown-item bg-transparent border-0 w-100 text-start small text-danger" onClick={handleLogout}>
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="p-3 p-md-4 flex-grow-1 bg-light text-dark">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            {actions && <div className="mb-4 d-flex flex-wrap justify-content-end gap-2">{actions}</div>}
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
}
