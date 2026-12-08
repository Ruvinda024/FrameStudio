import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import PublicLayout from '../layout/PublicLayout';
import '../../styles/auth-stage.css';

const EASE = [0.22, 1, 0.36, 1];
const SLIDE_MS = 7000;
const U = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1800&q=80`;
const SLIDES = [
  { src: U('photo-1519741497674-611481863552'), tag: 'Weddings' },
  { src: U('photo-1583939003579-730e3918a45a'), tag: 'Portraits' },
  { src: U('photo-1509631179647-0177331693ae'), tag: 'Editorial' },
  { src: U('photo-1520854221256-17451cc331bf'), tag: 'Cinema' },
];
const PERKS = [
  ['bi-shield-lock', 'Encrypted sessions'],
  ['bi-lock', 'Private 4K vaults'],
  ['bi-patch-check', 'Verified bookings'],
];

/* module-level clock: the slideshow keeps its place when you flip between Sign in and Create account */
const T0 = Date.now();
let lastMode = null;
const slideNow = () => Math.floor((Date.now() - T0) / SLIDE_MS) % SLIDES.length;

function Words({ text = '', delay = 0 }) {
  return text.split(' ').map((w, i) => (
    <span className="fs-stage-word" key={`${w}-${i}`}>
      <motion.span initial={{ y: '115%' }} animate={{ y: 0 }} transition={{ duration: 0.85, delay: delay + i * 0.08, ease: EASE }}>
        {w}&nbsp;
      </motion.span>
    </span>
  ));
}

export default function AuthLayout({ eyebrow = 'Client Portal', title, emphasis, subtitle, mode, children }) {
  const [idx, setIdx] = useState(slideNow);
  const [zoomDelay] = useState(() => -((Date.now() - T0) % 28000));
  const [fromMode] = useState(lastMode);

  useEffect(() => {
    let iv;
    const first = setTimeout(() => {
      setIdx(slideNow());
      iv = setInterval(() => setIdx(slideNow()), SLIDE_MS);
    }, SLIDE_MS - ((Date.now() - T0) % SLIDE_MS));
    return () => { clearTimeout(first); clearInterval(iv); };
  }, []);
  useEffect(() => { lastMode = mode || null; }, [mode]);

  const progressDelay = -((Date.now() - T0) % SLIDE_MS);
  const pos = (m) => (m === 'register' ? '100%' : '0%');

  return (
    <PublicLayout>
      <section className="fs-stage">
        <div className="fs-stage-bg" aria-hidden="true">
          {SLIDES.map((s, i) => (
            <div key={s.src} className={`fs-stage-slide ${i === idx ? 'is-on' : ''}`} style={{ backgroundImage: `url(${s.src})`, animationDelay: `${zoomDelay}ms` }} />
          ))}
        </div>
        <span className="fs-stage-orb fs-stage-orb-a" aria-hidden="true" />
        <span className="fs-stage-orb fs-stage-orb-b" aria-hidden="true" />
        <div className="fs-stage-grain" aria-hidden="true" />

        <div className="container position-relative">
          <div className="row align-items-center gy-4">
            {/* editorial side */}
            <div className={`${mode === 'register' ? 'col-lg-6' : 'col-lg-7'} d-none d-lg-block pe-xl-5`}>
              <motion.span className="fs-eyebrow mb-3" initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7, delay: 0.3, ease: EASE }}>
                {eyebrow}
              </motion.span>
              <h2 className="fs-stage-title">
                <Words text={title} delay={0.4} />
                {emphasis && <em><Words text={emphasis} delay={0.7} /></em>}
              </h2>
              <motion.p className="fs-stage-sub" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 1.0, ease: EASE }}>
                {subtitle}
              </motion.p>

              <motion.ul className="fs-stage-perks list-unstyled" initial="h" animate="s" variants={{ h: {}, s: { transition: { staggerChildren: 0.12, delayChildren: 1.2 } } }}>
                {PERKS.map(([icon, label]) => (
                  <motion.li key={label} variants={{ h: { opacity: 0, y: 14 }, s: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } } }}>
                    <i className={`bi ${icon}`} aria-hidden="true" /> {label}
                  </motion.li>
                ))}
              </motion.ul>

              <div className="fs-stage-meter">
                <div className="fs-stage-count">
                  <AnimatePresence mode="wait">
                    <motion.b key={idx} initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }} transition={{ duration: 0.35 }}>
                      {String(idx + 1).padStart(2, '0')}
                    </motion.b>
                  </AnimatePresence>
                  <span>/ {String(SLIDES.length).padStart(2, '0')}</span>
                </div>
                <div className="fs-stage-segs" aria-hidden="true">
                  {SLIDES.map((s, i) => (
                    <span key={s.tag} className={i < idx ? 'is-done' : ''}>
                      {i === idx && <i key={idx} style={{ animationDuration: `${SLIDE_MS}ms`, animationDelay: `${progressDelay}ms` }} />}
                    </span>
                  ))}
                </div>
                <div className="fs-stage-tag">
                  <AnimatePresence mode="wait">
                    <motion.span key={idx} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.35 }}>
                      {SLIDES[idx].tag}
                    </motion.span>
                  </AnimatePresence>
                </div>
              </div>
            </div>

            {/* form card */}
            <div className={`col-12 ${mode === 'register' ? 'col-lg-6' : 'col-lg-5'}`}>
              <div className="d-lg-none text-center mb-4 px-2">
                <span className="fs-eyebrow mb-2">{eyebrow}</span>
                <h2 className="h3 text-light mb-0">{title} {emphasis && <em className="fs-text-gold">{emphasis}</em>}</h2>
              </div>

              <motion.div
                className={`fs-card-beam ${mode === 'register' ? 'is-wide' : ''}`}
                initial={{ opacity: 0, y: 34, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.9, delay: 0.2, ease: EASE }}
              >
                <div className="fs-card-inner fs-auth-form fs-auth-stagger">
                  {mode && (
                    <div className="fs-card-tabs" role="tablist">
                      <motion.span
                        className="fs-card-pill"
                        initial={{ x: pos(fromMode || mode) }}
                        animate={{ x: pos(mode) }}
                        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      />
                      <Link to="/login" role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'is-active' : ''}>Sign in</Link>
                      <Link to="/register" role="tab" aria-selected={mode === 'register'} className={mode === 'register' ? 'is-active' : ''}>Create account</Link>
                    </div>
                  )}
                  {children}
                </div>
              </motion.div>

              <div className="fs-stage-foot">
                <Link to="/packages">Explore collections &rarr;</Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
