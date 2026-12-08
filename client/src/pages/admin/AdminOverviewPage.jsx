import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MotionConfig, motion } from 'framer-motion';
import AdminLayout from '../../components/admin/AdminLayout';
import { RevenueBarChart, StatusDistributionBar } from '../../components/admin/AdminCharts';
import { KpiCard, RevenueHero, OverviewSkeleton } from '../../components/admin/OverviewWidgets';
import { useAuth } from '../../context/AuthContext';
import { ErrorState } from '../../components/common/StateFeedback';
import { fetchAdminOverviewApi } from '../../services/adminApi';
import { formatCurrency } from '../../services/api';
import '../../styles/admin-overview.css';

const EASE = [0.22, 1, 0.36, 1];

const stagger = (gap = 0.05, delay = 0) => ({
  hidden: {},
  show: { transition: { staggerChildren: gap, delayChildren: delay } },
});
const rise = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
};

const STATUS_TONE = {
  pending_payment: 'warning',
  confirmed: 'success',
  photographer_assigned: 'primary',
  event_completed: 'success',
  editing: 'secondary',
  gallery_delivered: 'success',
  cancelled: 'danger',
};

function StatusPill({ status }) {
  const tone = STATUS_TONE[status] || 'secondary';
  return (
    <span
      className={`badge rounded-pill fw-medium text-capitalize border bg-${tone}-subtle text-${tone}-emphasis border-${tone}-subtle`}
    >
      {String(status || '').replace(/_/g, ' ')}
    </span>
  );
}

function MiniBar({ pct = 0, delay = 0 }) {
  const safe = Math.max(0, Math.min(100, pct));
  return (
    <div
      className="progress flex-grow-1 fs-ov-progress"
      role="progressbar"
      aria-valuenow={Math.round(safe)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <motion.div
        className="progress-bar fs-ov-progress-bar"
        initial={{ width: 0 }}
        whileInView={{ width: `${safe}%` }}
        viewport={{ once: true }}
        transition={{ duration: 0.9, delay, ease: EASE }}
      />
    </div>
  );
}

export default function AdminOverviewPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatedAt, setUpdatedAt] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminOverviewApi();
      setData(res.data);
      setUpdatedAt(new Date());
    } catch (err) {
      setError(err.message || 'Unable to load overview metrics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const { user } = useAuth();
  const k = data?.kpis || {};
  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const first = user?.fullName?.split(' ')[0] || 'there';
  const num = (key) => Number(k[key] || 0);
  const totalB = num('totalBookings');
  const galleriesAll = num('deliveredGalleries') + num('pendingGalleries');
  const share = (n, d) => (d > 0 ? (n / d) * 100 : 0);
  const attention = [
    { n: num('pendingBookings'), text: 'bookings awaiting payment', to: '/admin/bookings', tone: 'warning' },
    { n: num('pendingGalleries'), text: 'galleries to deliver', to: '/admin/galleries', tone: 'warning' },
  ].filter((a) => a.n > 0);

  const actions = (
    <>
      {updatedAt && (
        <span className="small text-muted align-self-center">
          Updated {updatedAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
        </span>
      )}
      <button
        type="button"
        className="btn btn-sm btn-outline-dark d-inline-flex align-items-center gap-2"
        onClick={load}
        disabled={loading}
      >
        <i className={`bi bi-arrow-clockwise ${loading ? 'fs-ov-spin' : ''}`} aria-hidden="true" />
        Refresh
      </button>
    </>
  );

  const maxPkg = Math.max(...(data?.popularPackages || []).map((p) => Number(p.bookingCount || 0)), 1);

  return (
    <AdminLayout title="Executive Overview" breadcrumbs={['Overview']} actions={actions}>
      <MotionConfig reducedMotion="user">
        {loading && !data && <OverviewSkeleton />}
        {error && <ErrorState dark={false} message={error} onRetry={load} />}

        {!error && data && (
          <>
            <motion.div variants={stagger(0.06)} initial="hidden" animate="show">
              <motion.div className="fs-ov-greet" variants={rise}>
                <div>
                  <div className="fs-ov-greet-date">
                    {new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}
                  </div>
                  <h2>{hello}, <em>{first}</em>.</h2>
                </div>
                <div className="fs-ov-attn">
                  {attention.length === 0 && <span className="fs-ov-ok"><i className="bi bi-check2-circle" /> Everything is up to date</span>}
                  {attention.map((a) => (
                    <Link key={a.text} to={a.to} className="fs-ov-pill">
                      <span className="fs-ov-dot" /> <strong>{a.n}</strong> {a.text}
                    </Link>
                  ))}
                </div>
              </motion.div>

              <motion.div variants={rise} className="mb-2">
                <RevenueHero k={k} points={data.charts?.monthlyRevenue || []} />
              </motion.div>

              <motion.div variants={rise} className="fs-ov-group">Bookings pipeline</motion.div>
              <div className="row row-cols-2 row-cols-md-3 row-cols-xl-5 g-3">
                {[
                  { label: 'Total bookings', key: 'totalBookings', icon: 'bi-calendar2-check', tone: 'gold', to: '/admin/bookings' },
                  { label: 'Pending', key: 'pendingBookings', icon: 'bi-clock-history', tone: 'warning', to: '/admin/bookings', ring: true },
                  { label: 'Confirmed / active', key: 'confirmedBookings', icon: 'bi-check2-circle', tone: 'success', to: '/admin/bookings', ring: true },
                  { label: 'Completed shoots', key: 'completedBookings', icon: 'bi-camera-reels', tone: 'success', to: '/admin/bookings', ring: true },
                  { label: 'Cancelled', key: 'cancelledBookings', icon: 'bi-x-circle', tone: 'danger', to: '/admin/bookings', ring: true },
                ].map((c) => (
                  <motion.div className="col" key={c.key} variants={rise}>
                    <KpiCard label={c.label} value={k[c.key]} icon={c.icon} tone={c.tone} to={c.to} pct={c.ring ? share(num(c.key), totalB) : null} />
                  </motion.div>
                ))}
              </div>

              <motion.div variants={rise} className="fs-ov-group">Clients &amp; galleries</motion.div>
              <div className="row row-cols-2 row-cols-xl-4 g-3 mb-4">
                {[
                  { label: 'Total customers', key: 'totalCustomers', icon: 'bi-people', tone: 'gold', to: '/admin/customers' },
                  { label: 'Photographers', key: 'totalPhotographers', icon: 'bi-camera', tone: 'secondary', to: '/admin/photographers' },
                  { label: 'Delivered galleries', key: 'deliveredGalleries', icon: 'bi-images', tone: 'success', to: '/admin/galleries', ring: true },
                  { label: 'Pending galleries', key: 'pendingGalleries', icon: 'bi-image', tone: 'warning', to: '/admin/galleries', ring: true },
                ].map((c) => (
                  <motion.div className="col" key={c.key} variants={rise}>
                    <KpiCard label={c.label} value={k[c.key]} icon={c.icon} tone={c.tone} to={c.to} pct={c.ring ? share(num(c.key), galleriesAll) : null} />
                  </motion.div>
                ))}
              </div>
            </motion.div>

            {/* Charts */}
            <div className="row g-4 mb-4">
              <div className="col-lg-4">
                <RevenueBarChart
                  title="Monthly Verified Revenue"
                  data={data.charts.monthlyRevenue}
                  valueKey="revenue"
                  labelKey="month"
                  isCurrency
                />
              </div>
              <div className="col-lg-4">
                <RevenueBarChart
                  title="Monthly Booking Trends"
                  data={data.charts.bookingTrends}
                  valueKey="bookingsCount"
                  labelKey="month"
                  isCurrency={false}
                />
              </div>
              <div className="col-lg-4">
                <StatusDistributionBar data={data.charts.statusDistribution} />
              </div>
            </div>

            {/* Popular packages & photographer performance */}
            <div className="row g-4 mb-4">
              <div className="col-lg-6">
                <div className="fs-admin-panel-card">
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <h2 className="h5 mb-0">Popular Packages</h2>
                    <Link to="/admin/packages" className="small text-decoration-none">Manage &rarr;</Link>
                  </div>
                  <div className="table-responsive">
                    <table className="table table-sm align-middle mb-0">
                      <thead>
                        <tr className="small text-muted">
                          <th>Package</th>
                          <th>Bookings</th>
                          <th className="text-end">Booked Value</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.popularPackages.map((p, i) => (
                          <tr key={p.id}>
                            <td className="fw-medium">{p.name}</td>
                            <td style={{ minWidth: 140 }}>
                              <div className="d-flex align-items-center gap-2">
                                <span className="fw-semibold" style={{ width: 26 }}>{p.bookingCount}</span>
                                <MiniBar pct={(Number(p.bookingCount || 0) / maxPkg) * 100} delay={0.1 + i * 0.08} />
                              </div>
                            </td>
                            <td className="text-end">{formatCurrency(p.bookedValue)}</td>
                          </tr>
                        ))}
                        {data.popularPackages.length === 0 && (
                          <tr>
                            <td colSpan={3} className="text-center text-muted py-4">No packages booked yet.</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="col-lg-6">
                <div className="fs-admin-panel-card">
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <h2 className="h5 mb-0">Photographer Performance</h2>
                    <Link to="/admin/photographers" className="small text-decoration-none">Manage &rarr;</Link>
                  </div>
                  <div className="table-responsive">
                    <table className="table table-sm align-middle mb-0">
                      <thead>
                        <tr className="small text-muted">
                          <th>Artist</th>
                          <th>Assigned</th>
                          <th>Completed</th>
                          <th className="text-end">Galleries</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.photographerPerformance.map((p, i) => {
                          const assigned = Number(p.assignedBookings || 0);
                          const done = Number(p.completedBookings || 0);
                          return (
                            <tr key={p.id}>
                              <td className="fw-medium">{p.display_name}</td>
                              <td>{assigned}</td>
                              <td style={{ minWidth: 140 }}>
                                <div className="d-flex align-items-center gap-2">
                                  <span className="fw-semibold" style={{ width: 26 }}>{done}</span>
                                  <MiniBar pct={assigned > 0 ? (done / assigned) * 100 : 0} delay={0.1 + i * 0.08} />
                                </div>
                              </td>
                              <td className="text-end">{p.galleriesCount}</td>
                            </tr>
                          );
                        })}
                        {data.photographerPerformance.length === 0 && (
                          <tr>
                            <td colSpan={4} className="text-center text-muted py-4">No photographers added yet.</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>

            {/* Recent bookings, registrations & activity */}
            <div className="row g-4">
              <div className="col-lg-4">
                <div className="fs-admin-panel-card">
                  <h2 className="h5 mb-3">Recent Bookings</h2>
                  <motion.ul
                    className="list-unstyled small mb-0 fs-ov-list"
                    variants={stagger(0.07)}
                    initial="hidden"
                    whileInView="show"
                    viewport={{ once: true, amount: 0.2 }}
                  >
                    {data.recentBookings.map((b) => (
                      <motion.li
                        key={b.id}
                        variants={rise}
                        className="py-2 px-2 border-bottom border-secondary-subtle d-flex justify-content-between gap-2"
                      >
                        <div>
                          <div className="fw-semibold">{b.order_code} &middot; {b.contact_name}</div>
                          <div className="text-muted">{b.package_name} ({b.event_date})</div>
                        </div>
                        <span className="align-self-center">
                          <StatusPill status={b.workflow_status} />
                        </span>
                      </motion.li>
                    ))}
                    {data.recentBookings.length === 0 && <li className="text-muted">No bookings yet.</li>}
                  </motion.ul>
                </div>
              </div>

              <div className="col-lg-4">
                <div className="fs-admin-panel-card">
                  <h2 className="h5 mb-3">Recent Registrations</h2>
                  <motion.ul
                    className="list-unstyled small mb-0 fs-ov-list"
                    variants={stagger(0.07)}
                    initial="hidden"
                    whileInView="show"
                    viewport={{ once: true, amount: 0.2 }}
                  >
                    {data.recentCustomers.map((c) => (
                      <motion.li
                        key={c.id}
                        variants={rise}
                        className="py-2 px-2 border-bottom border-secondary-subtle d-flex align-items-center gap-2"
                      >
                        <span className="fs-ov-avatar" aria-hidden="true">
                          {String(c.full_name || c.email || '?').trim().charAt(0).toUpperCase()}
                        </span>
                        <div className="flex-grow-1 text-truncate">
                          <div className="fw-semibold text-truncate">{c.full_name || 'Customer'}</div>
                          <div className="text-muted text-truncate">{c.email}</div>
                        </div>
                        <span
                          className={`badge rounded-pill fw-medium border ${
                            c.is_email_verified
                              ? 'bg-success-subtle text-success-emphasis border-success-subtle'
                              : 'bg-warning-subtle text-warning-emphasis border-warning-subtle'
                          }`}
                        >
                          {c.is_email_verified ? 'Verified' : 'Pending'}
                        </span>
                      </motion.li>
                    ))}
                    {data.recentCustomers.length === 0 && <li className="text-muted">No customers yet.</li>}
                  </motion.ul>
                </div>
              </div>

              <div className="col-lg-4">
                <div className="fs-admin-panel-card">
                  <h2 className="h5 mb-3">Recent Audit Activity</h2>
                  <motion.ul
                    className="list-unstyled small mb-0 fs-ov-list fs-ov-tl"
                    variants={stagger(0.07)}
                    initial="hidden"
                    whileInView="show"
                    viewport={{ once: true, amount: 0.2 }}
                  >
                    {data.recentActivities.map((a) => (
                      <motion.li key={a.id} variants={rise} className="py-2 border-bottom border-secondary-subtle">
                        <div className="fw-semibold">{a.action}</div>
                        <div className="text-muted">
                          {a.actor_email || 'System'} &middot; {new Date(a.created_at).toLocaleString()}
                        </div>
                      </motion.li>
                    ))}
                    {data.recentActivities.length === 0 && <li className="text-muted">No activity logs yet.</li>}
                  </motion.ul>
                </div>
              </div>
            </div>
          </>
        )}
      </MotionConfig>
    </AdminLayout>
  );
}
