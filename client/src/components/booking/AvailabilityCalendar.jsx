import React, { useCallback, useEffect, useState } from 'react';
import { fetchAvailabilityMonthApi } from '../../services/api';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function AvailabilityCalendar({
  selectedDate,
  onSelectDate,
  serviceType = 'all',
  photographerId = '',
}) {
  const initialDate = selectedDate ? new Date(`${selectedDate}T00:00:00Z`) : new Date();
  const [viewYear, setViewYear] = useState(initialDate.getUTCFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getUTCMonth() + 1);
  const [days, setDays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMonth = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAvailabilityMonthApi({
        year: viewYear,
        month: viewMonth,
        serviceType,
        photographerId,
      });
      setDays(res.data?.days || []);
    } catch (err) {
      setError(err.message || 'Unable to load monthly availability.');
    } finally {
      setLoading(false);
    }
  }, [viewYear, viewMonth, serviceType, photographerId]);

  useEffect(() => {
    loadMonth();
  }, [loadMonth]);

  const goPrevMonth = () => {
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const firstWeekday = new Date(Date.UTC(viewYear, viewMonth - 1, 1)).getUTCDay();
  const selectedDayInfo = days.find((d) => d.date === selectedDate);

  return (
    <div className="fs-calendar-card border border-secondary-subtle bg-white p-3 p-md-4">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <button
          type="button"
          className="btn btn-sm btn-outline-dark rounded-0"
          onClick={goPrevMonth}
          aria-label="Previous month"
        >
          <i className="bi bi-chevron-left" />
        </button>
        <div className="font-display h5 mb-0" style={{ color: 'var(--fs-ink-dark)' }}>
          {MONTH_NAMES[viewMonth - 1]} {viewYear}
        </div>
        <button
          type="button"
          className="btn btn-sm btn-outline-dark rounded-0"
          onClick={goNextMonth}
          aria-label="Next month"
        >
          <i className="bi bi-chevron-right" />
        </button>
      </div>

      <div className="fs-calendar-grid fs-calendar-header small text-uppercase text-muted mb-2">
        {WEEKDAYS.map((day) => (
          <div key={day} className="text-center py-1">
            {day}
          </div>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-4 small text-muted">Loading calendar availability...</div>
      ) : error ? (
        <div className="alert alert-warning small mb-0">{error}</div>
      ) : (
        <div className="fs-calendar-grid">
          {Array.from({ length: firstWeekday }).map((_, idx) => (
            <div key={`empty-${idx}`} className="fs-calendar-cell is-empty" />
          ))}

          {days.map((item) => {
            const isSelectable = item.status === 'available' || item.status === 'pending';
            const isSelected = selectedDate === item.date;

            return (
              <button
                key={item.date}
                type="button"
                disabled={!isSelectable}
                onClick={() => isSelectable && onSelectDate?.(item.date, item)}
                title={item.reason || `${item.availableCrewCount} crew slot(s) open`}
                className={`fs-calendar-cell status-${item.status} ${isSelected ? 'is-selected' : ''}`}
              >
                <span className="fw-semibold">{item.day}</span>
                {isSelectable && (
                  <span className="fs-calendar-crew">
                    {item.availableCrewCount} open
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      <div className="d-flex flex-wrap gap-3 mt-3 pt-3 border-top border-secondary-subtle small text-muted">
        <span className="d-inline-flex align-items-center gap-1">
          <span className="fs-cal-dot dot-available" /> Available
        </span>
        <span className="d-inline-flex align-items-center gap-1">
          <span className="fs-cal-dot dot-pending" /> Pending Hold
        </span>
        <span className="d-inline-flex align-items-center gap-1">
          <span className="fs-cal-dot dot-confirmed" /> Booked / Full
        </span>
        <span className="d-inline-flex align-items-center gap-1">
          <span className="fs-cal-dot dot-blocked" /> Studio Blocked
        </span>
      </div>

      {selectedDayInfo && (
        <div className="mt-3 p-2 px-3 bg-light border small text-dark">
          <strong>{selectedDayInfo.date}:</strong>{' '}
          {selectedDayInfo.reason || `${selectedDayInfo.availableCrewCount} of ${selectedDayInfo.totalCrewCount} studio crews available.`}
        </div>
      )}
    </div>
  );
}
