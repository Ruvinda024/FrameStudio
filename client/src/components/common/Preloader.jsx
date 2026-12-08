import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useLocation } from 'react-router-dom';

const KEY = 'fs-splash-seen';

export default function Preloader() {
  const { pathname } = useLocation();
  const skip = pathname.startsWith('/admin');
  const [show, setShow] = useState(() => {
    try {
      return !sessionStorage.getItem(KEY);
    } catch {
      return true;
    }
  });

  useEffect(() => {
    if (!show) return undefined;
    const timer = setTimeout(() => {
      setShow(false);
      try {
        sessionStorage.setItem(KEY, '1');
      } catch {
        /* ignore */
      }
    }, 1900);
    return () => clearTimeout(timer);
  }, [show]);

  return (
    <AnimatePresence>
      {show && !skip && (
        <motion.div
          className="fs-preloader"
          initial={{ y: 0 }}
          exit={{ y: '-100%' }}
          transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }}
        >
          <div className="fs-preloader-aperture" aria-hidden="true">
            <span />
            <span />
            <i className="bi bi-camera" />
          </div>
          <motion.div
            className="fs-preloader-brand font-display"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.8 }}
          >
            Frame<span className="fs-text-gold">Studio</span>
          </motion.div>
          <div className="fs-preloader-bar">
            <motion.span
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 1.5, ease: 'easeInOut' }}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
