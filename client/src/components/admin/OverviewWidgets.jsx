import React from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import AnimatedNumber from '../common/AnimatedNumber';
import { formatCurrency } from '../../services/api';

const EASE = [0.22, 1, 0.36, 1];

export const CHIP = {
  gold: 'fs-ov-chip-gold',
  secondary: 'bg-secondary-subtle text-secondary-emphasis',
  warning: 'bg-warning-subtle text-warning-emphasis',
  success: 'bg-success-subtle text-success-emphasis',
  danger: 'bg-danger-subtle text-danger-emphasis',
};
export const TONE_HEX = { gold: '#c9a96e', secondary: '#6c757d', warning: '#e0a800', success: '#198754', danger: '#dc3545' };

/* Share-of-total ring that draws itself */
export function Ring({ pct = 0, color }) {
  const reduce = useReducedMotion();
  const R = 18;
  const C = 2 * Math.PI * R;
  const p = Math.max(0, Math.min(100, pct));
  const end = C * (1 - p / 100);
  return (
    <svg className="fs-ov-ring" viewBox="0 0 44 44" role="img" aria-label={`${Math.round(p)} percent`}>
      <circle cx="22" cy="22" r={R} className="fs-ov-ring-track" />
      <motion.circle
        cx="22" cy="22" r={R} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round"
        strokeDasharray={C} transform="rotate(-90 22 22)"
        initial={{ strokeDashoffset: reduce ? end : C }}
        whileInView={{ strokeDashoffset: end }}
        viewport={{ once: true }}
        transition={{ duration: reduce ? 0 : 1.1, delay: 0.3, ease: EASE }}
      />
      <text x="22" y="25.5" textAnchor="middle" className="fs-ov-ring-text">{Math.round(p)}%</text>
    </svg>
  );
}

/* Card with a cursor-following spotlight; clickable through to its module */
export function KpiCard({ label, value, icon, tone = 'secondary', to, pct }) {
  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
  };
  return (
    <Link to={to} className="fs-ov-kpi" style={{ '--tone': TONE_HEX[tone] }} onMouseMove={onMove}>
      <span className="fs-ov-kpi-glow" aria-hidden="true" />
      <div className="fs-ov-kpi-top">
        <span className={`fs-ov-chip ${CHIP[tone]}`} aria-hidden="true"><i className={`bi ${icon}`} /></span>
        <span className="fs-ov-kpi-label">{label}</span>
      </div>
      <div className="fs-ov-kpi-bottom">
        <div className="fs-ov-kpi-value"><AnimatedNumber value={value} /></div>
        {pct != null && <Ring pct={pct} color={TONE_HEX[tone]} />}
      </div>
    </Link>
  );
}

/* Trend line that draws itself; when there is no revenue yet, a pulse "waits" for the first payment */
function Trend({ points = [] }) {
  const reduce = useReducedMotion();
  const W = 320, H = 96, PAD = 8;
  const vals = points.map((p) => Number(p.revenue || 0));
  const max = Math.max(...vals, 0);

  if (!points.length || max <= 0) {
    return (
      <div>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="fs-ov-spark" aria-hidden="true">
          <path d="M8 60 H118 l10 -30 l14 62 l14 -46 l9 14 H312" className="fs-ov-ecg-ghost" vectorEffect="non-scaling-stroke" />
          <path d="M8 60 H118 l10 -30 l14 62 l14 -46 l9 14 H312" className="fs-ov-ecg" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="fs-ov-spark-axis"><span>Waiting for the first verified payment</span></div>
      </div>
    );
  }
  const yOf = (v) => H - PAD - (v / max) * (H - PAD * 2 - 6);
  const pts = vals.length === 1
    ? [{ x: PAD, y: yOf(vals[0]) }, { x: W - PAD, y: yOf(vals[0]) }]
    : vals.map((v, i) => ({ x: PAD + i * ((W - PAD * 2) / (vals.length - 1)), y: yOf(v) }));
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const area = `${line} L${pts[pts.length - 1].x.toFixed(1)} ${H} L${pts[0].x.toFixed(1)} ${H} Z`;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="fs-ov-spark" role="img" aria-label="Monthly verified revenue trend">
        <defs>
          <linearGradient id="fsOvArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#c9a96e" stopOpacity="0.4" /><stop offset="1" stopColor="#c9a96e" stopOpacity="0" />
          </linearGradient>
        </defs>
        <motion.path d={area} fill="url(#fsOvArea)" initial={{ opacity: reduce ? 1 : 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: reduce ? 0 : 1.1 }} />
        <motion.path d={line} fill="none" stroke="#e2c997" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke"
          initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: reduce ? 0 : 1.3, delay: reduce ? 0 : 0.45, ease: EASE }} />
      </svg>
      <div className="fs-ov-spark-axis">
        <span>{points[0].month}</span>{points.length > 1 && <span>{points[points.length - 1].month}</span>}
      </div>
    </div>
  );
}

export function RevenueHero({ k = {}, points = [] }) {
  const verified = Number(k.verifiedRevenue || 0);
  const pending = Number(k.pendingPaymentAmount || 0);
  const outstanding = Number(k.outstandingBalances || 0);
  const base = verified + outstanding;
  const pct = base > 0 ? (verified / base) * 100 : 0;

  return (
    <div className="fs-ov-hero">
      <span className="fs-ov-orb fs-ov-orb-a" aria-hidden="true" />
      <span className="fs-ov-orb fs-ov-orb-b" aria-hidden="true" />
      <div className="row g-4 position-relative align-items-center">
        <div className="col-lg-6">
          <div className="fs-ov-hero-label"><i className="bi bi-cash-stack" aria-hidden="true" /> Verified revenue</div>
          <div className="fs-ov-hero-value">
            <AnimatedNumber value={verified} format={formatCurrency} duration={1.7} delay={0.2} />
          </div>

          <div className="fs-ov-collect">
            <div className="d-flex justify-content-between">
              <small>Collection progress</small>
              <small><AnimatedNumber value={pct} format={(n) => `${Math.round(n)}%`} delay={0.5} /></small>
            </div>
            <div className="fs-ov-track">
              <motion.span className="fs-ov-fill" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 1.3, delay: 0.5, ease: EASE }} />
            </div>
          </div>

          <div className="fs-ov-hero-split">
            <div className="fs-ov-hero-stat">
              <small><i className="bi bi-hourglass-split me-1" aria-hidden="true" />Pending payments</small>
              <strong><AnimatedNumber value={pending} format={formatCurrency} delay={0.6} /></strong>
            </div>
            <div className="fs-ov-hero-stat">
              <small><i className="bi bi-wallet2 me-1" aria-hidden="true" />Outstanding balances</small>
              <strong><AnimatedNumber value={outstanding} format={formatCurrency} delay={0.7} /></strong>
            </div>
          </div>
        </div>

        <div className="col-lg-6">
          <div className="fs-ov-glass">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="fs-ov-glass-title">Revenue trend</span>
              <Link to="/admin/payments" className="fs-ov-glass-link">Payments &rarr;</Link>
            </div>
            <Trend points={points} />
          </div>
        </div>
      </div>
    </div>
  );
}

export function OverviewSkeleton() {
  return (
    <div className="placeholder-glow" aria-busy="true" aria-label="Loading studio metrics">
      <span className="fs-ov-skel placeholder w-100 mb-4" style={{ height: 250 }} />
      <div className="row row-cols-2 row-cols-md-3 row-cols-xl-5 g-3 mb-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div className="col" key={i}><span className="fs-ov-skel placeholder w-100" style={{ height: 118 }} /></div>
        ))}
      </div>
      <div className="row g-4">
        {[0, 1, 2].map((i) => (
          <div className="col-lg-4" key={i}><span className="fs-ov-skel placeholder w-100" style={{ height: 240 }} /></div>
        ))}
      </div>
    </div>
  );
}
