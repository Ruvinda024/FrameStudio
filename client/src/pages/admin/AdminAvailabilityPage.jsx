import React, { useCallback, useEffect, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import GoldButton from '../../components/common/GoldButton';
import { ErrorState, LoadingState } from '../../components/common/StateFeedback';
import {
  createAvailabilityBlockApi,
  deleteAvailabilityBlockApi,
  fetchAdminAvailabilityApi,
  fetchAdminPhotographersFullApi,
} from '../../services/adminApi';

export default function AdminAvailabilityPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getUTCFullYear());
  const [month, setMonth] = useState(now.getUTCMonth() + 1);
  const [photographerId, setPhotographerId] = useState('');

  const [board, setBoard] = useState(null);
  const [photographers, setPhotographers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [blockForm, setBlockForm] = useState({
    photographerId: '',
    dateSlot: new Date(Date.now() + 86400000 * 5).toISOString().split('T')[0],
    timePeriod: 'full_day',
    reason: 'Studio Maintenance / Private Reserve',
  });
  const [feedback, setFeedback] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [availRes, phRes] = await Promise.all([
        fetchAdminAvailabilityApi({ year, month, photographerId }),
        fetchAdminPhotographersFullApi(),
      ]);
      setBoard(availRes.data);
      setPhotographers(phRes.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load availability board.');
    } finally {
      setLoading(false);
    }
  }, [year, month, photographerId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreateBlock = async (e) => {
    e.preventDefault();
    setFeedback('');
    try {
      await createAvailabilityBlockApi({
        photographerId: blockForm.photographerId ? Number(blockForm.photographerId) : null,
        dateSlot: blockForm.dateSlot,
        timePeriod: blockForm.timePeriod,
        reason: blockForm.reason,
      });
      setFeedback('Manual availability block added.');
      await load();
    } catch (err) {
      setFeedback(err.message);
    }
  };

  const handleDeleteBlock = async (id) => {
    setFeedback('');
    try {
      await deleteAvailabilityBlockApi(id);
      await load();
    } catch (err) {
      setFeedback(err.message);
    }
  };

  return (
    <AdminLayout title="Availability & Schedule Management" breadcrumbs={['Availability']}>
      {feedback && <div className="alert alert-info small mb-4">{feedback}</div>}

      <div className="row g-4 mb-4">
        <div className="col-lg-5">
          <div className="p-4 bg-white border border-secondary-subtle h-100">
            <h2 className="h5 mb-3">Create Manual Availability Block</h2>
            <form onSubmit={handleCreateBlock} className="d-flex flex-column gap-3">
              <div>
                <label className="fs-label">Scope (Entire Studio or Photographer)</label>
                <select className="fs-select py-2" value={blockForm.photographerId} onChange={(e) => setBlockForm({ ...blockForm, photographerId: e.target.value })}>
                  <option value="">Entire Studio Closed / Reserved</option>
                  {photographers.map((p) => (
                    <option key={p.id} value={p.id}>{p.display_name}</option>
                  ))}
                </select>
              </div>
              <div className="row g-2">
                <div className="col-6">
                  <label className="fs-label">Date</label>
                  <input type="date" className="fs-input py-2" value={blockForm.dateSlot} onChange={(e) => setBlockForm({ ...blockForm, dateSlot: e.target.value })} required />
                </div>
                <div className="col-6">
                  <label className="fs-label">Window</label>
                  <select className="fs-select py-2" value={blockForm.timePeriod} onChange={(e) => setBlockForm({ ...blockForm, timePeriod: e.target.value })}>
                    <option value="full_day">Full Day</option>
                    <option value="morning">Morning</option>
                    <option value="afternoon">Afternoon</option>
                    <option value="evening">Evening</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="fs-label">Reason *</label>
                <input className="fs-input py-2" value={blockForm.reason} onChange={(e) => setBlockForm({ ...blockForm, reason: e.target.value })} required />
              </div>
              <GoldButton type="submit" variant="dark" size="sm">Block Date / Slot</GoldButton>
            </form>
          </div>
        </div>

        <div className="col-lg-7">
          <div className="p-4 bg-white border border-secondary-subtle h-100">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <h2 className="h5 mb-0">Monthly Calendar Filter</h2>
              <div className="d-flex gap-2">
                <select className="fs-select py-1" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
                  {Array.from({ length: 12 }).map((_, i) => (
                    <option key={i + 1} value={i + 1}>Month {i + 1}</option>
                  ))}
                </select>
                <input type="number" className="fs-input py-1" style={{ width: 90 }} value={year} onChange={(e) => setYear(Number(e.target.value))} />
                <select className="fs-select py-1" value={photographerId} onChange={(e) => setPhotographerId(e.target.value)}>
                  <option value="">All Crew</option>
                  {photographers.map((p) => (
                    <option key={p.id} value={p.id}>{p.display_name}</option>
                  ))}
                </select>
              </div>
            </div>

            {loading && <LoadingState dark={false} message="Loading schedules..." />}
            {error && <ErrorState dark={false} message={error} onRetry={load} />}

            {!loading && !error && board && (
              <div className="fs-calendar-grid">
                {board.calendar.days.map((d) => (
                  <div key={d.date} className={`fs-calendar-cell status-${d.status}`} style={{ minHeight: 46 }}>
                    <span className="fw-semibold">{d.day}</span>
                    <span className="fs-calendar-crew">{d.availableCrewCount} open</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {!loading && !error && board && (
        <div className="row g-4">
          <div className="col-lg-6">
            <div className="p-4 bg-white border border-secondary-subtle">
              <h2 className="h5 mb-3">Blocks &amp; Assigned Locks ({board.blocks.length})</h2>
              <ul className="list-unstyled small mb-0">
                {board.blocks.map((b) => (
                  <li key={b.id} className="py-2 border-bottom border-secondary-subtle d-flex justify-content-between align-items-center">
                    <div>
                      <strong>{b.date_slot}</strong> · {b.photographer_name || 'Entire Studio'} ({b.status})
                      <div className="text-muted">{b.reason}</div>
                    </div>
                    {!b.booking_id && (
                      <button className="btn btn-sm btn-outline-danger" onClick={() => handleDeleteBlock(b.id)}>Remove</button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="col-lg-6">
            <div className="p-4 bg-white border border-secondary-subtle">
              <h2 className="h5 mb-3">Scheduled Bookings ({board.scheduledBookings.length})</h2>
              <ul className="list-unstyled small mb-0">
                {board.scheduledBookings.map((sb) => (
                  <li key={sb.order_code} className="py-2 border-bottom border-secondary-subtle">
                    <strong>{sb.event_date}</strong> · {sb.order_code} — {sb.event_type} ({sb.photographer_name || 'Unassigned'})
                    <div className="text-muted">{sb.event_location} · {sb.workflow_status}</div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
