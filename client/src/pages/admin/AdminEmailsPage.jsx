import React, { useCallback, useEffect, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import GoldButton from '../../components/common/GoldButton';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateFeedback';
import {
  fetchEmailDashboardApi,
  fetchEmailLogDetailApi,
  fetchEmailLogsApi,
  fetchEmailTemplatePreviewApi,
  fetchEmailTemplatesApi,
  processEmailQueueApi,
  retryEmailLogApi,
  runEmailRemindersApi,
  testSmtpEmailApi,
  updateAdminRecipientsApi,
  updateEmailTemplateApi,
} from '../../services/adminApi';

const STATUS_BADGE = {
  sent: 'text-bg-success',
  pending: 'text-bg-warning',
  failed: 'text-bg-danger',
};

export default function AdminEmailsPage() {
  const [tab, setTab] = useState('logs');
  const [dash, setDash] = useState(null);
  const [logsData, setLogsData] = useState({ items: [], pagination: { page: 1, totalPages: 1 } });
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [busy, setBusy] = useState(false);

  // Filters
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  // Log Inspector
  const [inspectedLog, setInspectedLog] = useState(null);

  // Template Editor & Preview
  const [selectedKey, setSelectedKey] = useState('welcome');
  const [tplForm, setTplForm] = useState(null);
  const [previewHtml, setPreviewHtml] = useState('');
  const [previewViewport, setPreviewViewport] = useState('desktop');

  // SMTP & Recipients
  const [recipientsCsv, setRecipientsCsv] = useState('');
  const [testRecipient, setTestRecipient] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dRes, lRes, tRes] = await Promise.all([
        fetchEmailDashboardApi(),
        fetchEmailLogsApi({ status: statusFilter, category: categoryFilter, search, page }),
        fetchEmailTemplatesApi(),
      ]);
      setDash(dRes.data);
      setRecipientsCsv(dRes.data?.recipientsConfig?.customRecipientsCsv || '');
      setLogsData(lRes.data);
      setTemplates(tRes.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load email dashboard.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, categoryFilter, search, page]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const loadTemplatePreview = useCallback(async (key) => {
    if (!key) return;
    try {
      const res = await fetchEmailTemplatePreviewApi(key);
      const t = res.data.template;
      setTplForm({
        name: t.name,
        subjectTemplate: t.subject_template,
        eyebrow: t.eyebrow,
        headingTemplate: t.heading_template,
        bodyHtmlTemplate: t.body_html_template,
        ctaLabel: t.cta_label || '',
        footerNote: t.footer_note || '',
        isActive: t.is_active,
        variables: t.variables || [],
      });
      setPreviewHtml(res.data.rendered.html);
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
    }
  }, []);

  useEffect(() => {
    if (tab === 'templates') {
      loadTemplatePreview(selectedKey);
    }
  }, [tab, selectedKey, loadTemplatePreview]);

  const handleRetry = async (logId) => {
    setBusy(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await retryEmailLogApi(logId);
      setFeedback({ type: res.data.sent ? 'success' : 'warning', text: res.message });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleFlushQueue = async () => {
    setBusy(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await processEmailQueueApi();
      setFeedback({ type: 'success', text: res.message });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleRunReminders = async () => {
    setBusy(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await runEmailRemindersApi();
      const d = res.data;
      setFeedback({
        type: 'success',
        text: `Reminders sweep finished — Bookings: ${d.bookingReminders}, Balances: ${d.balanceReminders}, Expiring Galleries: ${d.galleryExpiring}, Expired Galleries: ${d.galleryExpired}.`,
      });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveTemplate = async (e) => {
    e.preventDefault();
    if (!tplForm) return;
    setBusy(true);
    setFeedback({ type: '', text: '' });
    try {
      await updateEmailTemplateApi(selectedKey, tplForm);
      setFeedback({ type: 'success', text: `Template "${selectedKey}" updated cleanly.` });
      await loadTemplatePreview(selectedKey);
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleSendTest = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await testSmtpEmailApi(testRecipient.trim() || undefined);
      setFeedback({ type: res.data.sent ? 'success' : 'warning', text: res.message });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRecipients = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFeedback({ type: '', text: '' });
    try {
      await updateAdminRecipientsApi(recipientsCsv);
      setFeedback({ type: 'success', text: 'Admin alert recipients saved.' });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const openLogInspector = async (id) => {
    try {
      const res = await fetchEmailLogDetailApi(id);
      setInspectedLog(res.data);
    } catch (err) {
      setFeedback({ type: 'danger', text: err.message });
    }
  };

  const metrics = dash?.metrics || { totalEmails: 0, sentCount: 0, failedCount: 0, pendingCount: 0 };
  const smtp = dash?.smtpStatus;

  return (
    <AdminLayout
      title="Email Automation & Notification Logs"
      breadcrumbs={[{ label: 'Email Automation' }]}
      actions={
        <div className="d-flex flex-wrap gap-2">
          <GoldButton variant="outline-gold" size="sm" disabled={busy} onClick={handleFlushQueue}>
            <i className="bi bi-arrow-repeat me-1" /> Process Queue
          </GoldButton>
          <GoldButton variant="gold" size="sm" disabled={busy} onClick={handleRunReminders}>
            <i className="bi bi-alarm me-1" /> Run Scheduled Reminders
          </GoldButton>
        </div>
      }
    >
      {feedback.text && (
        <div className={`alert alert-${feedback.type || 'info'} small mb-4`}>{feedback.text}</div>
      )}

      {loading && !dash ? (
        <LoadingState message="Loading email metrics and templates..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadAll} />
      ) : (
        <>
          {/* KPI Summary Row */}
          <div className="row g-3 mb-4">
            <div className="col-6 col-xl-3">
              <div className="p-3 bg-dark border border-secondary-subtle text-light h-100">
                <div className="small text-secondary text-uppercase">Total Logged Emails</div>
                <div className="fs-3 font-display fs-text-gold mt-1">{metrics.totalEmails}</div>
              </div>
            </div>
            <div className="col-6 col-xl-3">
              <div className="p-3 bg-dark border border-secondary-subtle text-light h-100">
                <div className="small text-secondary text-uppercase">Delivered (Sent)</div>
                <div className="fs-3 font-display text-success mt-1">{metrics.sentCount}</div>
              </div>
            </div>
            <div className="col-6 col-xl-3">
              <div className="p-3 bg-dark border border-secondary-subtle text-light h-100">
                <div className="small text-secondary text-uppercase">Failed Deliveries</div>
                <div className="fs-3 font-display text-danger mt-1">{metrics.failedCount}</div>
              </div>
            </div>
            <div className="col-6 col-xl-3">
              <div className="p-3 bg-dark border border-secondary-subtle text-light h-100">
                <div className="small text-secondary text-uppercase">SMTP Status</div>
                <div className="mt-2 d-flex align-items-center gap-2">
                  <span className={`badge ${smtp?.connected ? 'text-bg-success' : 'text-bg-warning'}`}>
                    {smtp?.connected ? 'Connected' : smtp?.configured ? 'Verify Failed' : 'Not Configured'}
                  </span>
                  <span className="small text-secondary text-truncate">{smtp?.queueDriver}</span>
                </div>
              </div>
            </div>
          </div>

          {/* 14-Day Trend Bar */}
          {dash?.trends?.length > 0 && (
            <div className="p-3 p-md-4 bg-dark border border-secondary-subtle mb-4">
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
                <div className="small text-uppercase fs-text-gold">14-Day Email Delivery Volume</div>
                <div className="d-flex gap-3 small text-secondary">
                  <span><i className="bi bi-square-fill me-1" style={{ color: '#c9a96e' }} />Sent</span>
                  <span><i className="bi bi-square-fill me-1" style={{ color: '#dc3545' }} />Failed</span>
                </div>
              </div>
              <div className="d-flex align-items-end gap-2 gap-md-3" style={{ height: '150px' }}>
                {(() => {
                  const maxDay = Math.max(1, ...dash.trends.map((x) => x.sentCount + x.failedCount));
                  const px = (n) => (n > 0 ? Math.max(4, Math.round((n / maxDay) * 100)) : 0);
                  return dash.trends.map((t) => (
                    <div
                      key={t.day}
                      className="flex-fill d-flex flex-column justify-content-end align-items-center h-100"
                      title={`${t.day}: ${t.sentCount} sent, ${t.failedCount} failed`}
                      style={{ minWidth: 0 }}
                    >
                      <div className="small text-light mb-1" style={{ fontSize: '0.7rem' }}>
                        {t.sentCount + t.failedCount}
                      </div>
                      <div className="w-100 d-flex flex-column justify-content-end" style={{ maxWidth: '56px' }}>
                        {t.failedCount > 0 && (
                          <div style={{ height: `${px(t.failedCount)}px`, backgroundColor: '#dc3545', borderRadius: '3px 3px 0 0' }} />
                        )}
                        {t.sentCount > 0 && (
                          <div
                            style={{
                              height: `${px(t.sentCount)}px`,
                              backgroundColor: '#c9a96e',
                              borderRadius: t.failedCount > 0 ? 0 : '3px 3px 0 0',
                            }}
                          />
                        )}
                      </div>
                      <div className="text-secondary mt-2 text-nowrap" style={{ fontSize: '0.66rem' }}>
                        {t.day.slice(5)}
                      </div>
                    </div>
                  ));
                })()}
              </div>
            </div>
          )}

          {/* Navigation Tabs */}
          <ul className="nav nav-tabs border-secondary-subtle mb-4">
            {[
              { id: 'logs', label: 'Delivery Logs' },
              { id: 'failed', label: `Failed Queue (${dash?.failedRecent?.length || 0})` },
              { id: 'templates', label: `HTML Templates (${templates.length})` },
              { id: 'smtp', label: 'SMTP & Admin Recipients' },
            ].map((t) => (
              <li className="nav-item" key={t.id}>
                <button
                  type="button"
                  className={`nav-link small ${tab === t.id ? 'active bg-warning text-dark fw-semibold' : 'text-light'}`}
                  onClick={() => setTab(t.id)}
                >
                  {t.label}
                </button>
              </li>
            ))}
          </ul>

          {/* TAB 1: Delivery Logs */}
          {tab === 'logs' && (
            <div className="p-4 bg-white border border-secondary-subtle">
              <div className="row g-2 mb-3">
                <div className="col-md-5">
                  <input
                    type="search"
                    className="fs-input py-2"
                    placeholder="Search recipient email, subject, or template..."
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                  />
                </div>
                <div className="col-md-3">
                  <select
                    className="fs-select py-2"
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="all">All Delivery Statuses</option>
                    <option value="sent">Sent</option>
                    <option value="pending">Pending / Queued</option>
                    <option value="failed">Failed</option>
                  </select>
                </div>
                <div className="col-md-4">
                  <select
                    className="fs-select py-2"
                    value={categoryFilter}
                    onChange={(e) => {
                      setCategoryFilter(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="all">All Categories</option>
                    <option value="essential">Essential Security / Receipt</option>
                    <option value="booking">Booking</option>
                    <option value="payment">Payment</option>
                    <option value="gallery">Gallery</option>
                    <option value="admin">Admin Alert</option>
                    <option value="marketing">Marketing</option>
                  </select>
                </div>
              </div>

              {logsData.items.length === 0 ? (
                <EmptyState dark={false} icon="bi-envelope-open" title="No email logs match your filter" />
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover align-middle small mb-3">
                    <thead>
                      <tr className="text-uppercase text-muted">
                        <th>ID / Template</th>
                        <th>Recipient &amp; Subject</th>
                        <th>Status</th>
                        <th>Attempts</th>
                        <th>Timestamp</th>
                        <th className="text-end">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {logsData.items.map((row) => (
                        <tr key={row.id}>
                          <td>
                            <div className="fw-semibold">#{row.id}</div>
                            <span className="badge text-bg-light border">{row.template_key}</span>
                          </td>
                          <td>
                            <div className="fw-medium">{row.recipient_email}</div>
                            <div className="text-muted text-truncate" style={{ maxWidth: '300px' }}>
                              {row.subject}
                              {row.has_attachment && (
                                <span className="ms-2 badge text-bg-secondary">PDF</span>
                              )}
                            </div>
                          </td>
                          <td>
                            <span className={`badge text-uppercase ${STATUS_BADGE[row.status] || 'text-bg-secondary'}`}>
                              {row.status}
                            </span>
                            {row.error_message && (
                              <div className="text-danger mt-1 text-truncate" style={{ maxWidth: '180px' }}>
                                {row.error_message}
                              </div>
                            )}
                          </td>
                          <td>
                            {row.attempts} / {row.max_attempts}
                          </td>
                          <td className="text-muted">
                            {new Date(row.sent_at || row.last_attempt_at || row.created_at).toLocaleString()}
                          </td>
                          <td className="text-end">
                            <div className="d-flex justify-content-end gap-1">
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-dark"
                                onClick={() => openLogInspector(row.id)}
                              >
                                Inspect
                              </button>
                              {row.status !== 'sent' && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-warning"
                                  disabled={busy}
                                  onClick={() => handleRetry(row.id)}
                                >
                                  Retry
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {logsData.pagination.totalPages > 1 && (
                <div className="d-flex justify-content-between align-items-center small">
                  <span>
                    Page {logsData.pagination.page} of {logsData.pagination.totalPages} ({logsData.pagination.total} records)
                  </span>
                  <div className="d-flex gap-2">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-dark"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-dark"
                      disabled={page >= logsData.pagination.totalPages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Failed Deliveries */}
          {tab === 'failed' && (
            <div className="p-4 bg-white border border-secondary-subtle">
              <h2 className="h5 mb-3">Recent Failed Email Deliveries</h2>
              {(!dash?.failedRecent || dash.failedRecent.length === 0) ? (
                <EmptyState
                  dark={false}
                  icon="bi-check-circle"
                  title="Zero failed deliveries"
                  message="All recent emails have either succeeded or are queued cleanly."
                />
              ) : (
                <div className="table-responsive">
                  <table className="table table-sm align-middle small mb-0">
                    <thead>
                      <tr className="text-uppercase text-muted">
                        <th>ID</th>
                        <th>Recipient</th>
                        <th>Template</th>
                        <th>Error Message</th>
                        <th>Attempts</th>
                        <th className="text-end">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dash.failedRecent.map((f) => (
                        <tr key={f.id}>
                          <td>#{f.id}</td>
                          <td>{f.recipient_email}</td>
                          <td>{f.template_key}</td>
                          <td className="text-danger">{f.error_message || 'Unknown transport error'}</td>
                          <td>{f.attempts}/{f.max_attempts}</td>
                          <td className="text-end">
                            <button
                              type="button"
                              className="btn btn-sm btn-warning"
                              disabled={busy}
                              onClick={() => handleRetry(f.id)}
                            >
                              Retry Now
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: HTML Template Editor & Responsive Preview */}
          {tab === 'templates' && (
            <div className="row g-4">
              <div className="col-lg-5">
                <form onSubmit={handleSaveTemplate} className="p-4 bg-white border border-secondary-subtle">
                  <div className="mb-3">
                    <label className="fs-label">Select Email Template</label>
                    <select
                      className="fs-select py-2"
                      value={selectedKey}
                      onChange={(e) => setSelectedKey(e.target.value)}
                    >
                      {templates.map((t) => (
                        <option key={t.template_key} value={t.template_key}>
                          [{t.category}] {t.name} ({t.template_key})
                        </option>
                      ))}
                    </select>
                  </div>

                  {tplForm && (
                    <>
                      <div className="mb-3">
                        <label className="fs-label">Subject Line Template</label>
                        <input
                          type="text"
                          className="fs-input py-2"
                          value={tplForm.subjectTemplate}
                          onChange={(e) => setTplForm({ ...tplForm, subjectTemplate: e.target.value })}
                          required
                        />
                      </div>
                      <div className="row g-2 mb-3">
                        <div className="col-6">
                          <label className="fs-label">Eyebrow</label>
                          <input
                            type="text"
                            className="fs-input py-2"
                            value={tplForm.eyebrow}
                            onChange={(e) => setTplForm({ ...tplForm, eyebrow: e.target.value })}
                          />
                        </div>
                        <div className="col-6">
                          <label className="fs-label">CTA Button Label</label>
                          <input
                            type="text"
                            className="fs-input py-2"
                            value={tplForm.ctaLabel}
                            onChange={(e) => setTplForm({ ...tplForm, ctaLabel: e.target.value })}
                          />
                        </div>
                      </div>
                      <div className="mb-3">
                        <label className="fs-label">Heading Template</label>
                        <input
                          type="text"
                          className="fs-input py-2"
                          value={tplForm.headingTemplate}
                          onChange={(e) => setTplForm({ ...tplForm, headingTemplate: e.target.value })}
                          required
                        />
                      </div>
                      <div className="mb-3">
                        <label className="fs-label">Body HTML (Auto-Sanitized on Save)</label>
                        <textarea
                          rows={6}
                          className="fs-textarea font-monospace small"
                          value={tplForm.bodyHtmlTemplate}
                          onChange={(e) => setTplForm({ ...tplForm, bodyHtmlTemplate: e.target.value })}
                          required
                        />
                        {tplForm.variables?.length > 0 && (
                          <div className="small text-muted mt-1">
                            Variables:{' '}
                            {tplForm.variables.map((v) => (
                              <code key={v} className="me-2">{`{{${v}}}`}</code>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="mb-3">
                        <label className="fs-label">Footer Note</label>
                        <input
                          type="text"
                          className="fs-input py-2"
                          value={tplForm.footerNote}
                          onChange={(e) => setTplForm({ ...tplForm, footerNote: e.target.value })}
                        />
                      </div>
                      <label className="form-check-label d-flex align-items-center gap-2 small mb-3">
                        <input
                          type="checkbox"
                          className="form-check-input mt-0"
                          checked={tplForm.isActive}
                          onChange={(e) => setTplForm({ ...tplForm, isActive: e.target.checked })}
                        />
                        <span>Template enabled for automated sending</span>
                      </label>
                      <GoldButton type="submit" variant="dark" size="sm" disabled={busy}>
                        {busy ? 'Saving...' : 'Save & Refresh Preview'}
                      </GoldButton>
                    </>
                  )}
                </form>
              </div>

              <div className="col-lg-7">
                <div className="p-3 bg-dark border border-secondary-subtle h-100">
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <span className="small text-uppercase fs-text-gold">Responsive Template Preview</span>
                    <div className="btn-group btn-group-sm">
                      <button
                        type="button"
                        className={`btn ${previewViewport === 'desktop' ? 'btn-warning text-dark' : 'btn-outline-secondary text-light'}`}
                        onClick={() => setPreviewViewport('desktop')}
                      >
                        Desktop
                      </button>
                      <button
                        type="button"
                        className={`btn ${previewViewport === 'mobile' ? 'btn-warning text-dark' : 'btn-outline-secondary text-light'}`}
                        onClick={() => setPreviewViewport('mobile')}
                      >
                        Mobile (375px)
                      </button>
                    </div>
                  </div>
                  <div className="d-flex justify-content-center bg-black p-2">
                    <iframe
                      title="Email Template Preview"
                      sandbox=""
                      srcDoc={previewHtml}
                      style={{
                        width: previewViewport === 'mobile' ? '375px' : '100%',
                        height: '580px',
                        border: '1px solid rgba(201,169,110,0.25)',
                        backgroundColor: '#0A0A0C',
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: SMTP & Recipients */}
          {tab === 'smtp' && (
            <div className="row g-4">
              <div className="col-lg-6">
                <div className="p-4 bg-white border border-secondary-subtle h-100">
                  <h2 className="h5 mb-3">SMTP Transport Health (Secrets Redacted)</h2>
                  <ul className="list-unstyled small mb-4">
                    <li className="py-2 border-bottom d-flex justify-content-between">
                      <span className="text-muted">Configured</span>
                      <span className="fw-semibold">{smtp?.configured ? 'Yes' : 'No'}</span>
                    </li>
                    <li className="py-2 border-bottom d-flex justify-content-between">
                      <span className="text-muted">Live Handshake</span>
                      <span className={`fw-semibold ${smtp?.connected ? 'text-success' : 'text-danger'}`}>
                        {smtp?.message}
                      </span>
                    </li>
                    <li className="py-2 border-bottom d-flex justify-content-between">
                      <span className="text-muted">SMTP Host / Service</span>
                      <span className="fw-semibold">{smtp?.host}</span>
                    </li>
                    <li className="py-2 border-bottom d-flex justify-content-between">
                      <span className="text-muted">Port / TLS Secure</span>
                      <span className="fw-semibold">{smtp?.port} ({smtp?.secure ? 'TLS' : 'STARTTLS'})</span>
                    </li>
                    <li className="py-2 border-bottom d-flex justify-content-between">
                      <span className="text-muted">Queue Worker Driver</span>
                      <span className="fw-semibold">{smtp?.queueDriver}</span>
                    </li>
                  </ul>

                  <form onSubmit={handleSendTest} className="d-flex gap-2 align-items-end">
                    <div className="flex-grow-1">
                      <label className="fs-label">Send Test Email To</label>
                      <input
                        type="email"
                        className="fs-input py-2"
                        placeholder="admin@yourdomain.com (blank = your email)"
                        value={testRecipient}
                        onChange={(e) => setTestRecipient(e.target.value)}
                      />
                    </div>
                    <GoldButton type="submit" variant="dark" size="sm" disabled={busy}>
                      Send Test
                    </GoldButton>
                  </form>
                </div>
              </div>

              <div className="col-lg-6">
                <form onSubmit={handleSaveRecipients} className="p-4 bg-white border border-secondary-subtle h-100">
                  <h2 className="h5 mb-2">Configurable Admin Notification Recipients</h2>
                  <p className="small text-muted mb-3">
                    Specify comma-separated email addresses to receive automated operational alerts (registrations, bookings, PayHere events, cancellations, inquiries, galleries) in addition to active studio admin accounts.
                  </p>
                  <div className="mb-3">
                    <label className="fs-label">Additional Recipient Emails (Comma-Separated)</label>
                    <input
                      type="text"
                      className="fs-input py-2"
                      placeholder="concierge@framestudio.lk, studio-ops@framestudio.lk"
                      value={recipientsCsv}
                      onChange={(e) => setRecipientsCsv(e.target.value)}
                    />
                  </div>
                  <div className="mb-3 small">
                    <div className="text-muted mb-1">Active Effective Recipients:</div>
                    <div className="d-flex flex-wrap gap-1">
                      {(dash?.recipientsConfig?.effectiveRecipients || []).map((em) => (
                        <span key={em} className="badge text-bg-light border">{em}</span>
                      ))}
                    </div>
                  </div>
                  <GoldButton type="submit" variant="gold" size="sm" disabled={busy}>
                    Save Alert Recipients
                  </GoldButton>
                </form>
              </div>
            </div>
          )}
        </>
      )}

      {/* Email Log Inspector Modal */}
      {inspectedLog && (
        <div className="modal d-block" style={{ backgroundColor: 'rgba(10,10,12,0.82)' }} role="dialog" aria-modal="true">
          <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
            <div className="modal-content bg-black text-light border border-warning-subtle rounded-0">
              <div className="modal-header border-secondary-subtle">
                <div>
                  <div className="small fs-text-gold text-uppercase">Email Log #{inspectedLog.id} · {inspectedLog.template_key}</div>
                  <h3 className="h6 mb-0">{inspectedLog.subject}</h3>
                </div>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setInspectedLog(null)}
                />
              </div>
              <div className="modal-body">
                <div className="small mb-3">
                  <div><strong>To:</strong> {inspectedLog.recipient_email}</div>
                  <div><strong>Status:</strong> {inspectedLog.status} | <strong>Message ID:</strong> {inspectedLog.provider_message_id || 'N/A'}</div>
                  {inspectedLog.error_message && (
                    <div className="text-danger mt-1"><strong>Error:</strong> {inspectedLog.error_message}</div>
                  )}
                </div>
                <iframe
                  title="Email Content Preview"
                  sandbox=""
                  srcDoc={inspectedLog.body_html}
                  style={{ width: '100%', height: '420px', border: '1px solid rgba(255,255,255,0.12)' }}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
