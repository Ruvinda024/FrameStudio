import rateLimit, { MemoryStore } from 'express-rate-limit';

const generalStore = new MemoryStore();
const contactStore = new MemoryStore();
const authStore = new MemoryStore();
const tokenStore = new MemoryStore();

export const generalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  store: generalStore,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests from this IP. Please try again shortly.',
  },
});

export const contactFormLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  store: contactStore,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many inquiry submissions. Please wait a few minutes before retrying.',
  },
});

export const authStrictLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  store: authStore,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please wait 15 minutes and try again.',
  },
});

export const tokenActionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  store: tokenStore,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many verification or reset requests. Please try again shortly.',
  },
});

/**
 * Safely clears in-memory rate-limit counters ONLY during automated test runs (NODE_ENV === 'test').
 * Production and development rate limits are never bypassed or reset.
 */
export function resetTestRateLimits() {
  if ((process.env.NODE_ENV || '').toLowerCase() !== 'test') {
    throw new Error('resetTestRateLimits() is only permitted when NODE_ENV=test.');
  }
  for (const store of [generalStore, contactStore, authStore, tokenStore]) {
    if (typeof store.resetAll === 'function') {
      store.resetAll();
    }
  }
}
