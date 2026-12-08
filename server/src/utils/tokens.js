import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const COOKIE_NAMES = {
  access: 'fs_access_token',
  refresh: 'fs_refresh_token',
  csrf: 'fs_csrf_token',
};

function assertSecretsReady() {
  if (!env.auth.jwtAccessSecret || !env.auth.jwtRefreshSecret) {
    throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be configured in environment variables.');
  }
  if (
    env.nodeEnv === 'production' &&
    (env.auth.isAccessSecretPlaceholder || env.auth.isRefreshSecretPlaceholder)
  ) {
    throw new Error('Placeholder JWT secrets are not permitted in production.');
  }
}

export function generateOpaqueToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

export function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

export function signAccessToken(user) {
  assertSecretsReady();
  return jwt.sign(
    {
      sub: String(user.id),
      role: user.role,
      email: user.email,
      type: 'access',
    },
    env.auth.jwtAccessSecret,
    { expiresIn: env.auth.accessTokenTtl }
  );
}

export function verifyAccessToken(token) {
  assertSecretsReady();
  const decoded = jwt.verify(token, env.auth.jwtAccessSecret);
  if (decoded.type !== 'access') {
    throw new Error('Invalid access token type.');
  }
  return decoded;
}

export function signRefreshToken(userId, sessionId, rememberMe = false) {
  assertSecretsReady();
  const days = rememberMe ? env.auth.refreshDaysRememberMe : env.auth.refreshDaysDefault;
  return jwt.sign(
    {
      sub: String(userId),
      sid: String(sessionId),
      rememberMe: Boolean(rememberMe),
      type: 'refresh',
    },
    env.auth.jwtRefreshSecret,
    { expiresIn: `${days}d` }
  );
}

export function verifyRefreshToken(token) {
  assertSecretsReady();
  const decoded = jwt.verify(token, env.auth.jwtRefreshSecret);
  if (decoded.type !== 'refresh') {
    throw new Error('Invalid refresh token type.');
  }
  return decoded;
}

function baseCookieOptions() {
  const isProd = env.nodeEnv === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'strict' : 'lax',
    path: '/',
  };
}

export function setAuthCookies(res, accessToken, refreshToken, rememberMe = false) {
  const base = baseCookieOptions();
  res.cookie(COOKIE_NAMES.access, accessToken, {
    ...base,
    maxAge: 15 * 60 * 1000,
  });

  const refreshOptions = { ...base };
  if (rememberMe) {
    refreshOptions.maxAge = env.auth.refreshDaysRememberMe * 24 * 60 * 60 * 1000;
  }
  res.cookie(COOKIE_NAMES.refresh, refreshToken, refreshOptions);
}

export function clearAuthCookies(res) {
  const base = baseCookieOptions();
  res.clearCookie(COOKIE_NAMES.access, base);
  res.clearCookie(COOKIE_NAMES.refresh, base);
}

export function issueCsrfCookie(res, existingToken = null) {
  const isProd = env.nodeEnv === 'production';
  const token = existingToken || generateOpaqueToken(24);
  res.cookie(COOKIE_NAMES.csrf, token, {
    httpOnly: false,
    secure: isProd,
    sameSite: isProd ? 'strict' : 'lax',
    path: '/',
    maxAge: 24 * 60 * 60 * 1000,
  });
  return token;
}
