import React from 'react';
import { motion } from 'framer-motion';

const LEVELS = [
  { label: 'Too short', color: '#dc3545' },
  { label: 'Weak', color: '#dc3545' },
  { label: 'Fair', color: '#e0a800' },
  { label: 'Good', color: '#9c7c45' },
  { label: 'Strong', color: '#198754' },
];

export default function PasswordMeter({ value = '' }) {
  const checks = [
    value.length >= 8,
    /[a-z]/.test(value) && /[A-Z]/.test(value),
    /\d/.test(value),
    /[^A-Za-z0-9]/.test(value) || value.length >= 12,
  ];
  const score = value ? checks.filter(Boolean).length : 0;
  const level = LEVELS[score];

  return (
    <div className="fs-pw-meter" aria-live="polite">
      <div className="fs-pw-bars">
        {[0, 1, 2, 3].map((i) => (
          <motion.span key={i} animate={{ backgroundColor: i < score ? level.color : '#e6e1d6', scaleY: i < score ? 1 : 0.6 }} transition={{ duration: 0.3 }} />
        ))}
      </div>
      <small style={{ color: value ? level.color : '#8a8578' }}>
        {value ? level.label : '8+ characters with upper, lower and a number'}
      </small>
    </div>
  );
}
