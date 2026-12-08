import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import BrandMark from '../common/BrandMark';
import GoldButton from '../common/GoldButton';
import NotificationBell from '../notifications/NotificationBell';
import { useAuth } from '../../context/AuthContext';

const PRIMARY_LINKS = [
  { label: 'About', to: '/about' },
  { label: 'Portfolio', to: '/portfolio' },
  { label: 'Packages', to: '/packages' },
  { label: 'Artists', to: '/photographers' },
  { label: 'Testimonials', to: '/testimonials' },
  { label: 'Contact', to: '/contact' },
];

export default function Navbar({ onBookInquiry }) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setServicesOpen(false);
    setAccountOpen(false);
  }, [pathname]);

  const handleBookClick = () => {
    setMobileOpen(false);
    if (onBookInquiry && !isAuthenticated) {
      onBookInquiry();
      return;
    }
    navigate('/book');
  };

  const handleLogout = async () => {
    setMobileOpen(false);
    setAccountOpen(false);
    await logout();
    navigate('/');
  };

  const isServicesActive = pathname.startsWith('/services');

  return (
    <>
      <header className={`fs-navbar ${scrolled || pathname !== '/' ? 'is-scrolled' : ''}`}>
        <div className="container">
          <nav className="fs-nav-grid" aria-label="Primary Navigation">
            <Link to="/" className="text-decoration-none fs-nav-brand">
              <BrandMark light />
            </Link>

            <ul className="fs-nav-desktop list-unstyled mb-0 fs-nav-links">
              <li>
                <NavLink to="/about" className={({ isActive }) => `fs-nav-link ${isActive ? 'active' : ''}`}>
                  About
                </NavLink>
              </li>

              <li
                className="position-relative"
                onMouseEnter={() => setServicesOpen(true)}
                onMouseLeave={() => setServicesOpen(false)}
              >
                <button
                  type="button"
                  className={`fs-nav-link bg-transparent border-0 d-inline-flex align-items-center gap-1 ${
                    isServicesActive ? 'active' : ''
                  }`}
                  onClick={() => setServicesOpen((prev) => !prev)}
                  aria-expanded={servicesOpen}
                >
                  Services <i className="bi bi-chevron-down" style={{ fontSize: '0.65rem' }} />
                </button>

                {servicesOpen && (
                  <div className="fs-nav-dropdown">
                    <NavLink
                      to="/services/photography"
                      className="fs-nav-dropdown-item"
                      onClick={() => setServicesOpen(false)}
                    >
                      <div className="fw-semibold text-light small text-uppercase" style={{ letterSpacing: '0.12em' }}>
                        Photography Services
                      </div>
                      <div className="small text-secondary">Weddings, editorial fashion &amp; portraits</div>
                    </NavLink>
                    <NavLink
                      to="/services/videography"
                      className="fs-nav-dropdown-item"
                      onClick={() => setServicesOpen(false)}
                    >
                      <div className="fw-semibold text-light small text-uppercase" style={{ letterSpacing: '0.12em' }}>
                        Videography Services
                      </div>
                      <div className="small text-secondary">4K anamorphic films, aerials &amp; brand cinema</div>
                    </NavLink>
                  </div>
                )}
              </li>

              {PRIMARY_LINKS.filter((item) => item.to !== '/about').map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    className={({ isActive }) => `fs-nav-link ${isActive ? 'active' : ''}`}
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>

            <div className="fs-nav-desktop fs-nav-actions">
              {isAuthenticated && <NotificationBell />}
              {isAuthenticated && user ? (
                <div
                  className="position-relative"
                  onMouseEnter={() => setAccountOpen(true)}
                  onMouseLeave={() => setAccountOpen(false)}
                >
                  <button
                    type="button"
                    className="fs-btn fs-btn-outline-gold fs-btn-sm d-inline-flex align-items-center gap-2"
                    onClick={() => setAccountOpen((prev) => !prev)}
                    aria-expanded={accountOpen}
                  >
                    <i className="bi bi-person-circle" />
                    <span>{user.fullName?.split(' ')[0] || 'Account'}</span>
                    <i className="bi bi-chevron-down" style={{ fontSize: '0.65rem' }} />
                  </button>

                  {accountOpen && (
                    <div className="fs-nav-dropdown" style={{ right: 0, left: 'auto', minWidth: '250px' }}>
                      <div className="px-3 py-2 border-bottom border-secondary-subtle mb-1">
                        <div className="small text-light fw-semibold text-truncate">{user.fullName || user.email}</div>
                        <div className="small text-secondary text-uppercase" style={{ fontSize: '0.68rem', letterSpacing: '0.12em' }}>
                          {user.role} · {user.isEmailVerified ? 'Verified' : 'Unverified'}
                        </div>
                      </div>
                      <NavLink to="/dashboard" className="fs-nav-dropdown-item" onClick={() => setAccountOpen(false)}>
                        <span className="small text-light">My Bookings &amp; Invoices</span>
                      </NavLink>
                      <NavLink to="/galleries" className="fs-nav-dropdown-item" onClick={() => setAccountOpen(false)}>
                        <span className="small text-light">Private Client Galleries</span>
                      </NavLink>
                      {['photographer', 'manager', 'admin', 'super_admin'].includes(user.role) && (
                        <NavLink to="/photographer" className="fs-nav-dropdown-item" onClick={() => setAccountOpen(false)}>
                          <span className="small fs-text-gold">Photographer Workspace</span>
                        </NavLink>
                      )}
                      {['manager', 'admin', 'super_admin'].includes(user.role) && (
                        <>
                          <NavLink to="/admin" className="fs-nav-dropdown-item" onClick={() => setAccountOpen(false)}>
                            <span className="small fs-text-gold fw-semibold">Admin Studio Console</span>
                          </NavLink>
                          <NavLink to="/admin/bookings" className="fs-nav-dropdown-item" onClick={() => setAccountOpen(false)}>
                            <span className="small text-light">Admin Bookings Desk</span>
                          </NavLink>
                          <NavLink to="/admin/galleries" className="fs-nav-dropdown-item" onClick={() => setAccountOpen(false)}>
                            <span className="small text-light">Admin Galleries</span>
                          </NavLink>
                        </>
                      )}
                      <NavLink to="/notifications" className="fs-nav-dropdown-item" onClick={() => setAccountOpen(false)}>
                        <span className="small text-light">Notifications &amp; Alerts</span>
                      </NavLink>
                      <NavLink to="/profile" className="fs-nav-dropdown-item" onClick={() => setAccountOpen(false)}>
                        <span className="small text-light">My Profile &amp; Security</span>
                      </NavLink>
                      {!user.isEmailVerified && (
                        <NavLink to="/verify-email" className="fs-nav-dropdown-item" onClick={() => setAccountOpen(false)}>
                          <span className="small fs-text-gold">Verify Email Address</span>
                        </NavLink>
                      )}
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="fs-nav-dropdown-item bg-transparent border-0 w-100 text-start"
                      >
                        <span className="small text-danger">Sign Out</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <GoldButton variant="outline-gold" size="sm" to="/login">
                  Sign In
                </GoldButton>
              )}

              <GoldButton variant="gold" size="sm" onClick={handleBookClick}>
                <span className="fs-book-long">Book Consultation</span>
                <span className="fs-book-short">Book Now</span>
              </GoldButton>
            </div>

            <button
              className="btn text-light border border-secondary-subtle px-2 py-1 fs-nav-toggle"
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <i className="bi bi-list fs-4" />
            </button>
          </nav>
        </div>
      </header>

      {mobileOpen && (
        <>
          <div
            className="offcanvas-backdrop fade show"
            onClick={() => setMobileOpen(false)}
            style={{ zIndex: 1040 }}
          />
          <div
            className="offcanvas offcanvas-end show fs-offcanvas"
            tabIndex="-1"
            role="dialog"
            aria-modal="true"
            style={{ zIndex: 1045, visibility: 'visible' }}
          >
            <div className="offcanvas-header border-bottom border-secondary-subtle px-4 py-3">
              <Link to="/" onClick={() => setMobileOpen(false)}>
                <BrandMark light />
              </Link>
              <button
                type="button"
                className="btn-close btn-close-white"
                aria-label="Close menu"
                onClick={() => setMobileOpen(false)}
              />
            </div>
            <div className="offcanvas-body d-flex flex-column justify-content-between p-4">
              <ul className="list-unstyled d-flex flex-column gap-2 mt-2">
                <li>
                  <Link to="/" className="fs-5 font-display text-light d-block py-2 border-bottom border-secondary-subtle" onClick={() => setMobileOpen(false)}>
                    Home
                  </Link>
                </li>
                <li>
                  <Link to="/about" className="fs-5 font-display text-light d-block py-2 border-bottom border-secondary-subtle" onClick={() => setMobileOpen(false)}>
                    About Atelier
                  </Link>
                </li>
                <li>
                  <Link to="/services/photography" className="fs-5 font-display text-light d-block py-2 border-bottom border-secondary-subtle" onClick={() => setMobileOpen(false)}>
                    Photography Services
                  </Link>
                </li>
                <li>
                  <Link to="/services/videography" className="fs-5 font-display text-light d-block py-2 border-bottom border-secondary-subtle" onClick={() => setMobileOpen(false)}>
                    Videography Services
                  </Link>
                </li>
                <li>
                  <Link to="/portfolio" className="fs-5 font-display text-light d-block py-2 border-bottom border-secondary-subtle" onClick={() => setMobileOpen(false)}>
                    Portfolio
                  </Link>
                </li>
                <li>
                  <Link to="/packages" className="fs-5 font-display text-light d-block py-2 border-bottom border-secondary-subtle" onClick={() => setMobileOpen(false)}>
                    Packages &amp; Pricing
                  </Link>
                </li>
                <li>
                  <Link to="/photographers" className="fs-5 font-display text-light d-block py-2 border-bottom border-secondary-subtle" onClick={() => setMobileOpen(false)}>
                    Photographers
                  </Link>
                </li>
                <li>
                  <Link to="/testimonials" className="fs-5 font-display text-light d-block py-2 border-bottom border-secondary-subtle" onClick={() => setMobileOpen(false)}>
                    Testimonials
                  </Link>
                </li>
                <li>
                  <Link to="/faq" className="fs-5 font-display text-light d-block py-2 border-bottom border-secondary-subtle" onClick={() => setMobileOpen(false)}>
                    FAQ
                  </Link>
                </li>
                <li>
                  <Link to="/contact" className="fs-5 font-display text-light d-block py-2 border-bottom border-secondary-subtle" onClick={() => setMobileOpen(false)}>
                    Contact
                  </Link>
                </li>
              </ul>

              <div className="d-grid gap-2 pt-4">
                <GoldButton variant="gold" to="/book" onClick={() => setMobileOpen(false)}>
                  Book Session
                </GoldButton>
                {isAuthenticated ? (
                  <>
                    <GoldButton variant="outline-gold" to="/dashboard" onClick={() => setMobileOpen(false)}>
                      My Bookings
                    </GoldButton>
                    <GoldButton variant="outline-gold" to="/galleries" onClick={() => setMobileOpen(false)}>
                      Private Galleries
                    </GoldButton>
                    {['photographer', 'manager', 'admin', 'super_admin'].includes(user?.role) && (
                      <GoldButton variant="outline-gold" to="/photographer" onClick={() => setMobileOpen(false)}>
                        Photographer Studio
                      </GoldButton>
                    )}
                    {['manager', 'admin', 'super_admin'].includes(user?.role) && (
                      <GoldButton variant="gold" to="/admin" onClick={() => setMobileOpen(false)}>
                        Admin Studio Console
                      </GoldButton>
                    )}
                    <GoldButton variant="outline-gold" to="/notifications" onClick={() => setMobileOpen(false)}>
                      Notifications
                    </GoldButton>
                    <GoldButton variant="outline-gold" to="/profile" onClick={() => setMobileOpen(false)}>
                      My Profile ({user?.role})
                    </GoldButton>
                    <GoldButton variant="outline-gold" onClick={handleLogout}>
                      Sign Out
                    </GoldButton>
                  </>
                ) : (
                  <>
                    <GoldButton variant="outline-gold" to="/login" onClick={() => setMobileOpen(false)}>
                      Sign In
                    </GoldButton>
                    <GoldButton variant="outline-gold" to="/register" onClick={() => setMobileOpen(false)}>
                      Create Account
                    </GoldButton>
                  </>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}
