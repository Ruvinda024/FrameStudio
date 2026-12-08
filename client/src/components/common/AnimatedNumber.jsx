import React, { useEffect, useRef } from 'react';
import { animate, useInView, useReducedMotion } from 'framer-motion';

/**
 * Counts up to `value` once it scrolls into view. When `value` changes later
 * (e.g. after a refresh) it animates from the old number to the new one.
 * `format` turns the in-between number into text (currency, separators...).
 */
export default function AnimatedNumber({
  value = 0,
  format = (n) => Math.round(n).toLocaleString(),
  duration = 1.4,
  delay = 0,
  className = '',
}) {
  const ref = useRef(null);
  const shown = useRef(0);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const target = Number(value) || 0;

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (reduce) {
      shown.current = target;
      el.textContent = format(target);
      return undefined;
    }
    if (!inView) return undefined;
    const controls = animate(shown.current, target, {
      duration,
      delay,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => {
        shown.current = v;
        el.textContent = format(v);
      },
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, target, reduce, duration, delay]);

  return (
    <span ref={ref} className={className}>
      {format(reduce ? target : 0)}
    </span>
  );
}
