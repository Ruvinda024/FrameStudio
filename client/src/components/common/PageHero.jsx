import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useTransform } from 'framer-motion';

const EASE = [0.22, 1, 0.36, 1];

export default function PageHero({
  eyebrow,
  title,
  emphasis,
  subtitle,
  backgroundImage,
  breadcrumbs = [],
  children,
}) {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const bgY = useTransform(scrollYProgress, [0, 1], ['0%', '28%']);
  const fade = useTransform(scrollYProgress, [0, 0.9], [1, 0.15]);

  const titleWords = typeof title === 'string' ? title.split(' ') : [];

  return (
    <section className="fs-page-hero fs-grain" ref={ref}>
      {backgroundImage && (
        <motion.div
          className="fs-page-hero-bg"
          style={{ backgroundImage: `url(${backgroundImage})`, y: bgY }}
          aria-hidden="true"
        />
      )}
      <div className="fs-page-hero-scrim" aria-hidden="true" />
      <span className="fs-orb fs-orb-1" aria-hidden="true" />

      <div className="container position-relative" style={{ zIndex: 2 }}>
        {breadcrumbs.length > 0 && (
          <motion.nav
            aria-label="Breadcrumb"
            className="mb-3"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE }}
          >
            <ol className="breadcrumb mb-0 small text-uppercase" style={{ letterSpacing: '0.14em' }}>
              <li className="breadcrumb-item">
                <Link to="/" className="text-secondary text-decoration-none">
                  Home
                </Link>
              </li>
              {breadcrumbs.map((crumb, idx) => {
                const isLast = idx === breadcrumbs.length - 1;
                return (
                  <li
                    key={crumb.label}
                    className={`breadcrumb-item ${isLast ? 'active fs-text-gold' : ''}`}
                    aria-current={isLast ? 'page' : undefined}
                  >
                    {crumb.to && !isLast ? (
                      <Link to={crumb.to} className="text-secondary text-decoration-none">
                        {crumb.label}
                      </Link>
                    ) : (
                      crumb.label
                    )}
                  </li>
                );
              })}
            </ol>
          </motion.nav>
        )}

        <motion.div style={{ opacity: fade, maxWidth: '780px' }}>
          {eyebrow && (
            <motion.div
              className="mb-3"
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.1, ease: EASE }}
            >
              <span className="fs-eyebrow">{eyebrow}</span>
            </motion.div>
          )}

          <h1 className="display-3 fw-medium text-light mb-3">
            {titleWords.length > 0
              ? titleWords.map((word, i) => (
                  <React.Fragment key={`${word}-${i}`}>
                    <span className="fs-word-mask">
                      <motion.span
                        className="fs-word"
                        initial={{ y: '115%' }}
                        animate={{ y: 0 }}
                        transition={{ duration: 0.9, delay: 0.15 + i * 0.07, ease: EASE }}
                      >
                        {word}
                      </motion.span>
                    </span>{' '}
                  </React.Fragment>
                ))
              : title}
            {emphasis && (
              <span className="fs-word-mask">
                <motion.em
                  className="fs-word is-accent fst-italic"
                  initial={{ y: '115%' }}
                  animate={{ y: 0 }}
                  transition={{ duration: 0.9, delay: 0.3 + titleWords.length * 0.07, ease: EASE }}
                >
                  {emphasis}
                </motion.em>
              </span>
            )}
          </h1>

          {subtitle && (
            <motion.p
              className="lead mb-0 fs-text-muted-light"
              style={{ maxWidth: '640px' }}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.55, ease: EASE }}
            >
              {subtitle}
            </motion.p>
          )}

          {children && (
            <motion.div
              className="mt-4"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.7, ease: EASE }}
            >
              {children}
            </motion.div>
          )}
        </motion.div>
      </div>
    </section>
  );
}
