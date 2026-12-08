import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import GoldButton from '../common/GoldButton';
import Counter from '../common/Counter';

const EASE = [0.22, 1, 0.36, 1];
const img = (id, w) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=85`;

const SLIDES = [
  img('photo-1519741497674-611481863552', 2000),
  img('photo-1583939003579-730e3918a45a', 2000),
  img('photo-1511285560929-80b456fea0bc', 2000),
  img('photo-1509631179647-0177331693ae', 2000),
];

const COLLAGE = [
  { src: img('photo-1509631179647-0177331693ae', 700), caption: 'The Ivory Silk Atelier', cls: 'is-a', depth: 26 },
  { src: img('photo-1583939003579-730e3918a45a', 700), caption: 'Heritage Wedding · Galle', cls: 'is-b', depth: -18 },
  { src: img('photo-1511285560929-80b456fea0bc', 700), caption: '4K Cinema Reel', cls: 'is-c', depth: 40 },
];

function AnimatedWords({ text, accent = false, startDelay = 0.3 }) {
  return text.split(' ').map((word, i) => (
    <React.Fragment key={`${word}-${i}`}>
      <span className="fs-word-mask">
        <motion.span
          className={`fs-word ${accent ? 'is-accent' : ''}`}
          initial={{ y: '115%', rotate: 4 }}
          animate={{ y: 0, rotate: 0 }}
          transition={{ duration: 1, delay: startDelay + i * 0.08, ease: EASE }}
        >
          {word}
        </motion.span>
      </span>{' '}
    </React.Fragment>
  ));
}

export default function HeroSection({ settings = {} }) {
  const headline = settings.hero_headline || 'Timeless Stories, Captured in Light & Motion.';
  const subheadline =
    settings.hero_subheadline ||
    'Editorial wedding photography, 4K cinema films, luxury portraits, and bespoke brand visuals crafted across Sri Lanka and destination venues worldwide.';

  const words = headline.split(' ');
  const splitIdx = Math.max(words.length - 3, 1);
  const leading = words.slice(0, splitIdx).join(' ');
  const emphasized = words.slice(splitIdx).join(' ');

  const [slide, setSlide] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setSlide((s) => (s + 1) % SLIDES.length), 6500);
    return () => clearInterval(t);
  }, []);

  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 60, damping: 16 });
  const sy = useSpring(my, { stiffness: 60, damping: 16 });
  const layers = COLLAGE.map((c) => ({
    x: useTransform(sx, [-0.5, 0.5], [-c.depth, c.depth]), // eslint-disable-line react-hooks/rules-of-hooks
    y: useTransform(sy, [-0.5, 0.5], [-c.depth * 0.7, c.depth * 0.7]), // eslint-disable-line react-hooks/rules-of-hooks
  }));

  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width - 0.5);
    my.set((e.clientY - r.top) / r.height - 0.5);
  };

  return (
    <section id="top" className="fs-hero-v2 fs-grain" onMouseMove={onMove}>
      <div className="fs-hero-slides" aria-hidden="true">
        <AnimatePresence mode="sync">
          <motion.div
            key={slide}
            className="fs-hero-slide"
            style={{ backgroundImage: `url(${SLIDES[slide]})` }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.6, ease: 'easeInOut' }}
          />
        </AnimatePresence>
      </div>
      <div className="fs-hero-v2-scrim" aria-hidden="true" />
      <span className="fs-orb fs-orb-1" aria-hidden="true" />
      <span className="fs-orb fs-orb-2" aria-hidden="true" />

      <div className="container position-relative" style={{ zIndex: 3 }}>
        <div className="row align-items-center g-5">
          <div className="col-lg-7">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8, ease: EASE }}
              className="mb-4"
            >
              <span className="fs-eyebrow">Colombo · Galle · Destination Worldwide</span>
            </motion.div>

            <h1 className="fs-hero-title mb-4">
              <AnimatedWords text={leading} />{' '}
              <AnimatedWords text={emphasized} accent startDelay={0.3 + splitIdx * 0.08} />
            </h1>

            <motion.p
              className="fs-hero-lead mb-4"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, delay: 1.0, ease: EASE }}
            >
              {subheadline}
            </motion.p>

            <motion.div
              className="d-flex flex-wrap gap-3"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, delay: 1.2, ease: EASE }}
            >
              <GoldButton variant="gold" href="#packages">
                Explore Packages <i className="bi bi-arrow-right" />
              </GoldButton>
              <GoldButton variant="outline-gold" href="#portfolio">
                <i className="bi bi-play-circle" /> View Portfolio
              </GoldButton>
            </motion.div>
          </div>

          <div className="col-lg-5 d-none d-lg-block">
            <div className="fs-hero-collage">
              {COLLAGE.map((c, i) => (
                <motion.div
                  key={c.caption}
                  className={`fs-hero-photo ${c.cls}`}
                  style={{ x: layers[i].x, y: layers[i].y }}
                  initial={{ opacity: 0, scale: 0.85, y: 60 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 1.1, delay: 0.5 + i * 0.18, ease: EASE }}
                >
                  <div className="fs-hero-photo-inner">
                    <img src={c.src} alt={c.caption} loading="eager" />
                    <span>{c.caption}</span>
                  </div>
                </motion.div>
              ))}

              <motion.div
                className="fs-hero-badge-wrap"
                initial={{ opacity: 0, scale: 0.4 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.9, delay: 1.4, ease: EASE }}
              >
                <svg viewBox="0 0 120 120" className="fs-hero-badge" aria-hidden="true">
                  <defs>
                    <path id="fs-badge-path" d="M60,60 m-45,0 a45,45 0 1,1 90,0 a45,45 0 1,1 -90,0" />
                  </defs>
                  <text>
                    <textPath href="#fs-badge-path" textLength="280" lengthAdjust="spacing">
                      FRAMESTUDIO • CINEMA • STILLS • COLOMBO •
                    </textPath>
                  </text>
                </svg>
                <i className="bi bi-camera-reels" />
              </motion.div>
            </div>
          </div>
        </div>
      </div>

      <motion.div
        className="fs-hero-statbar container"
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, delay: 1.5, ease: EASE }}
      >
        <div className="row g-0 text-center">
          <div className="col-4">
            <div className="fs-stat-value">
              <Counter to={420} suffix="+" />
            </div>
            <div className="fs-stat-label">Commissions Filmed</div>
          </div>
          <div className="col-4 fs-stat-divider">
            <div className="fs-stat-value">4K / 6K</div>
            <div className="fs-stat-label">Cinema Mastering</div>
          </div>
          <div className="col-4 fs-stat-divider">
            <div className="fs-stat-value">
              <Counter to={48} suffix="h" duration={1.8} />
            </div>
            <div className="fs-stat-label">Editorial Sneak Peek</div>
          </div>
        </div>
      </motion.div>

      <a href="#services" className="fs-scroll-cue" aria-label="Scroll to services">
        <span className="fs-scroll-mouse">
          <i />
        </span>
        <span className="fs-scroll-text">Scroll</span>
      </a>

      <div className="fs-hero-dots" aria-hidden="true">
        {SLIDES.map((_, i) => (
          <button key={i} type="button" tabIndex={-1} className={i === slide ? 'is-active' : ''} onClick={() => setSlide(i)} />
        ))}
      </div>
    </section>
  );
}
