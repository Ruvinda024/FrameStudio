import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { formatCurrency } from '../../services/api';

const EASE = [0.22, 1, 0.36, 1];

export function RevenueBarChart({ data = [], valueKey = 'revenue', labelKey = 'month', isCurrency = true, title }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const reduce = useReducedMotion();
  const maxVal = Math.max(...data.map((d) => Number(d[valueKey] || 0)), 1);

  if (data.length === 0) {
    return (
      <div className="fs-admin-panel-card">
        <h3 className="h5 mb-3" style={{ color: 'var(--fs-ink-dark)' }}>{title}</h3>
        <div className="fs-ov-ghost" aria-hidden="true">
          {[38, 62, 45, 80, 55, 92, 68].map((h, i) => (
            <span key={i} style={{ height: `${h}%`, animationDelay: `${i * 0.14}s` }} />
          ))}
        </div>
        <div className="text-center small text-muted mt-3">No recorded data for this period yet.</div>
      </div>
    );
  }

  return (
    <div className="fs-admin-panel-card">
      <div className="d-flex justify-content-between align-items-center mb-3" style={{ minHeight: '28px' }}>
        <h3 className="h5 mb-0" style={{ color: 'var(--fs-ink-dark)' }}>{title}</h3>
        {hoveredIdx !== null && data[hoveredIdx] && (
          <span className="badge bg-dark text-warning">
            {data[hoveredIdx][labelKey]}:{' '}
            {isCurrency ? formatCurrency(data[hoveredIdx][valueKey]) : data[hoveredIdx][valueKey]}
          </span>
        )}
      </div>

      <div className="d-flex align-items-end gap-2 pt-3" style={{ height: '190px' }}>
        {data.map((item, idx) => {
          const val = Number(item[valueKey] || 0);
          const pct = Math.max(8, Math.round((val / maxVal) * 100));
          return (
            <div
              key={item[labelKey]}
              className="flex-grow-1 d-flex flex-column align-items-center h-100 justify-content-end"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              style={{ cursor: 'pointer' }}
            >
              <motion.div
                className={`w-100 fs-ov-bar ${hoveredIdx === idx ? 'is-active' : ''}`}
                style={{ maxWidth: '42px' }}
                initial={{ height: reduce ? `${pct}%` : 0 }}
                whileInView={{ height: `${pct}%` }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: reduce ? 0 : 0.8, delay: reduce ? 0 : idx * 0.06, ease: EASE }}
              />
              <div className="small text-muted mt-2 text-truncate" style={{ fontSize: '0.68rem', maxWidth: '52px' }}>
                {String(item[labelKey]).slice(-5)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const STATUS_COLORS = {
  pending_payment: '#e0a800',
  confirmed: '#198754',
  photographer_assigned: '#0d6efd',
  event_completed: '#20c997',
  editing: '#6f42c1',
  gallery_delivered: '#c9a96e',
  cancelled: '#dc3545',
};

export function StatusDistributionBar({ data = [] }) {
  const reduce = useReducedMotion();
  const total = data.reduce((s, d) => s + Number(d.count || 0), 0);

  return (
    <div className="fs-admin-panel-card">
      <h3 className="h5 mb-3" style={{ color: 'var(--fs-ink-dark)' }}>
        Booking Status Distribution
      </h3>

      {total === 0 ? (
        <div className="py-5 text-center small text-muted">No bookings recorded yet.</div>
      ) : (
        <>
          <div className="d-flex rounded-1 overflow-hidden mb-4 bg-body-secondary" style={{ height: '24px' }}>
            {data.map((d, idx) => {
              const pct = (Number(d.count) / total) * 100;
              return (
                <motion.div
                  key={d.status}
                  title={`${d.status.replace(/_/g, ' ')}: ${d.count}`}
                  style={{ backgroundColor: STATUS_COLORS[d.status] || '#6c757d', borderRight: '2px solid #fff' }}
                  initial={{ width: reduce ? `${pct}%` : 0 }}
                  whileInView={{ width: `${pct}%` }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: reduce ? 0 : 0.9, delay: reduce ? 0 : 0.15 + idx * 0.1, ease: EASE }}
                />
              );
            })}
          </div>

          <div className="row g-2 small">
            {data.map((d) => (
              <div className="col-12 d-flex justify-content-between align-items-center fs-ov-legend" key={d.status}>
                <span className="d-inline-flex align-items-center gap-2 text-capitalize">
                  <span
                    className="rounded-circle d-inline-block"
                    style={{ width: 10, height: 10, backgroundColor: STATUS_COLORS[d.status] || '#6c757d' }}
                  />
                  {d.status.replace(/_/g, ' ')}
                </span>
                <span>
                  <strong>{d.count}</strong>
                  <span className="text-muted ms-1">({Math.round((Number(d.count) / total) * 100)}%)</span>
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
