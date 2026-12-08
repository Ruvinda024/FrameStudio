import React, { useCallback, useEffect, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import GoldButton from '../../components/common/GoldButton';
import { ErrorState, LoadingState } from '../../components/common/StateFeedback';
import {
  fetchAdminAnalyticsApi,
  formatCurrency,
  getAnalyticsCsvUrl,
  getAnalyticsPdfUrl,
} from '../../services/api';

export default function AdminAnalyticsPage() {
  const today = new Date().toISOString().split('T')[0];
  const oneYearAgo = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const [startDate, setStartDate] = useState(oneYearAgo);
  const [endDate, setEndDate] = useState(today);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminAnalyticsApi({ startDate, endDate });
      setData(res.data);
    } catch (err) {
      setError(err.message || 'Unable to load analytics.');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  return (
    <AdminLayout
      title="Analytics & Financial Reports"
      breadcrumbs={[{ label: 'Analytics & Reports' }]}
      actions={
        <div className="d-flex flex-wrap gap-2">
          <a href={getAnalyticsCsvUrl({ startDate, endDate })} className="fs-btn fs-btn-gold fs-btn-sm">
            <i className="bi bi-filetype-csv" /> Export CSV Report
          </a>
          <a href={getAnalyticsPdfUrl({ startDate, endDate })} className="fs-btn fs-btn-outline-gold fs-btn-sm">
            <i className="bi bi-file-earmark-pdf" /> Download PDF Summary
          </a>
        </div>
      }
    >
      <section className="fs-surface-ivory p-3 p-md-4 border border-secondary-subtle">
        <div className="container-fluid px-0">
          {/* Date Range Filter */}
          <div className="p-4 bg-white border border-secondary-subtle mb-4">
            <div className="row g-3 align-items-end">
              <div className="col-md-4">
                <label htmlFor="anStart" className="fs-label">Start Date</label>
                <input
                  id="anStart"
                  type="date"
                  className="fs-input py-2"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="col-md-4">
                <label htmlFor="anEnd" className="fs-label">End Date</label>
                <input
                  id="anEnd"
                  type="date"
                  className="fs-input py-2"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
              <div className="col-md-4 d-grid">
                <GoldButton variant="dark" size="sm" onClick={loadAnalytics}>
                  Apply Reporting Window
                </GoldButton>
              </div>
            </div>
          </div>

          {loading && <LoadingState dark={false} message="Computing live studio metrics..." />}
          {error && <ErrorState dark={false} message={error} onRetry={loadAnalytics} />}

          {!loading && !error && data && (
            <>
              <div className="row g-3 mb-5">
                <div className="col-md-6 col-xl-3">
                  <div className="p-4 bg-black text-light border border-warning-subtle h-100">
                    <div className="small text-uppercase fs-text-gold mb-1">Verified Revenue</div>
                    <div className="font-display fs-2 text-light">
                      {formatCurrency(data.revenue.verifiedRevenue)}
                    </div>
                    <div className="small text-secondary">
                      {data.revenue.succeededPaymentsCount} succeeded transaction(s)
                    </div>
                  </div>
                </div>
                <div className="col-md-6 col-xl-3">
                  <div className="p-4 bg-white border border-secondary-subtle h-100">
                    <div className="small text-uppercase fs-text-muted-dark mb-1">Active Customers</div>
                    <div className="font-display fs-2" style={{ color: 'var(--fs-ink-dark)' }}>
                      {data.customers.total}
                    </div>
                    <div className="small text-muted">
                      {data.customers.newInRange} new · {data.customers.verified} verified
                    </div>
                  </div>
                </div>
                <div className="col-md-6 col-xl-3">
                  <div className="p-4 bg-white border border-secondary-subtle h-100">
                    <div className="small text-uppercase fs-text-muted-dark mb-1">Bookings in Range</div>
                    <div className="font-display fs-2" style={{ color: 'var(--fs-ink-dark)' }}>
                      {data.bookings.totalInRange}
                    </div>
                    <div className="small text-muted">
                      Confirmed: {data.bookings.byStatus?.confirmed?.count || 0}
                    </div>
                  </div>
                </div>
                <div className="col-md-6 col-xl-3">
                  <div className="p-4 bg-white border border-secondary-subtle h-100">
                    <div className="small text-uppercase fs-text-muted-dark mb-1">Gallery Delivery</div>
                    <div className="font-display fs-2" style={{ color: 'var(--fs-ink-dark)' }}>
                      {data.galleries.published} / {data.galleries.total}
                    </div>
                    <div className="small text-muted">
                      {data.galleries.totalMediaItems} assets · {data.galleries.totalDownloads} downloads
                    </div>
                  </div>
                </div>
              </div>

              <div className="row g-4">
                <div className="col-lg-6">
                  <div className="p-4 bg-white border border-secondary-subtle h-100">
                    <h2 className="h4 mb-3" style={{ color: 'var(--fs-ink-dark)' }}>
                      Monthly Verified Revenue
                    </h2>
                    {data.revenue.monthly.length === 0 ? (
                      <p className="small text-muted mb-0">No verified payment transactions recorded in this date range.</p>
                    ) : (
                      <div className="table-responsive">
                        <table className="table table-sm align-middle mb-0">
                          <thead>
                            <tr className="small text-uppercase text-muted">
                              <th>Month</th>
                              <th>Transactions</th>
                              <th className="text-end">Verified Revenue</th>
                            </tr>
                          </thead>
                          <tbody>
                            {data.revenue.monthly.map((m) => (
                              <tr key={m.month}>
                                <td className="fw-medium">{m.month}</td>
                                <td>{m.transactions}</td>
                                <td className="text-end fw-semibold">{formatCurrency(m.revenue)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>

                <div className="col-lg-6">
                  <div className="p-4 bg-white border border-secondary-subtle h-100">
                    <h2 className="h4 mb-3" style={{ color: 'var(--fs-ink-dark)' }}>
                      Photographer Performance
                    </h2>
                    <div className="table-responsive">
                      <table className="table table-sm align-middle mb-0">
                        <thead>
                          <tr className="small text-uppercase text-muted">
                            <th>Artist</th>
                            <th>Bookings</th>
                            <th>Galleries</th>
                            <th className="text-end">Assets</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.photographers.map((p) => (
                            <tr key={p.id}>
                              <td>
                                <div className="fw-medium">{p.displayName}</div>
                                <div className="small text-muted text-uppercase">{p.specialty}</div>
                              </td>
                              <td>{p.assignedBookings}</td>
                              <td>{p.galleriesCount}</td>
                              <td className="text-end fw-semibold">{p.uploadedMediaCount}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </section>
    </AdminLayout>
  );
}
