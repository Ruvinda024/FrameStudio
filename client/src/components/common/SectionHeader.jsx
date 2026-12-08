import React from 'react';
import { motion } from 'framer-motion';

const EASE = [0.22, 1, 0.36, 1];

export default function SectionHeader({
  eyebrow,
  title,
  subtitle,
  align = 'left',
  dark = true,
  className = '',
}) {
  const isCentered = align === 'center';
  const titleWords = typeof title === 'string' ? title.split(' ') : null;

  return (
    <motion.div
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.3 }}
      className={`${isCentered ? 'text-center mx-auto' : ''} ${className}`}
      style={{ maxWidth: isCentered ? '680px' : '640px' }}
    >
      {eyebrow && (
        <motion.div
          variants={{ hidden: { opacity: 0, x: -16 }, show: { opacity: 1, x: 0 } }}
          transition={{ duration: 0.6, ease: EASE }}
          className={`mb-3 ${isCentered ? 'd-flex justify-content-center' : ''}`}
        >
          <span className="fs-eyebrow">{eyebrow}</span>
        </motion.div>
      )}

      <h2
        className="display-5 fw-medium mb-3"
        style={{ color: dark ? 'var(--fs-ink-light)' : 'var(--fs-ink-dark)' }}
      >
        {titleWords
          ? titleWords.map((word, i) => (
              <React.Fragment key={`${word}-${i}`}>
                <span className="fs-word-mask">
                  <motion.span
                    className="fs-word"
                    variants={{ hidden: { y: '110%' }, show: { y: 0 } }}
                    transition={{ duration: 0.8, delay: 0.1 + i * 0.05, ease: EASE }}
                  >
                    {word}
                  </motion.span>
                </span>{' '}
              </React.Fragment>
            ))
          : title}
      </h2>

      <motion.span
        className={`fs-title-rule ${isCentered ? 'mx-auto' : ''}`}
        variants={{ hidden: { scaleX: 0 }, show: { scaleX: 1 } }}
        transition={{ duration: 0.9, delay: 0.35, ease: EASE }}
        aria-hidden="true"
      />

      {subtitle && (
        <motion.p
          variants={{ hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0 } }}
          transition={{ duration: 0.7, delay: 0.4, ease: EASE }}
          className="mb-0"
          style={{
            color: dark ? 'var(--fs-ink-light-muted)' : 'var(--fs-ink-muted)',
            fontSize: '1.03rem',
          }}
        >
          {subtitle}
        </motion.p>
      )}
    </motion.div>
  );
}
