import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const port = Number(process.env.PORT) || 5000;

function isPlaceholder(val) {
  if (!val) return true;
  const trimmed = String(val).trim();
  return (
    trimmed.length === 0 ||
    trimmed.startsWith('replace_with_') ||
    trimmed.startsWith('your_') ||
    trimmed.includes('example.com') ||
    trimmed.includes('framestudio.example')
  );
}

const googleClientId = process.env.GOOGLE_CLIENT_ID || '';
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET || '';
const smtpHost = process.env.SMTP_HOST || '';
const smtpUser = process.env.SMTP_USER || '';
const smtpPass = process.env.SMTP_PASS || '';
const cloudinaryCloudName = process.env.CLOUDINARY_CLOUD_NAME || '';
const cloudinaryApiKey = process.env.CLOUDINARY_API_KEY || '';
const cloudinaryApiSecret = process.env.CLOUDINARY_API_SECRET || '';
const payhereMerchantId = process.env.PAYHERE_MERCHANT_ID || '';
const payhereMerchantSecret = process.env.PAYHERE_MERCHANT_SECRET || '';
const payhereSandbox = process.env.PAYHERE_SANDBOX !== 'false';
const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
const extraOrigins = String(process.env.CLIENT_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port,
  trustProxy: process.env.TRUST_PROXY ? Number(process.env.TRUST_PROXY) : 1,
  enforceHttps: process.env.ENFORCE_HTTPS === 'true',
  clientUrl,
  corsOrigins: [...new Set([clientUrl, ...extraOrigins])],
  serverUrl: process.env.SERVER_URL || `http://localhost:${port}`,
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'framestudio_user',
    password: process.env.DB_PASSWORD || 'framestudio_pass',
    database: process.env.DB_NAME || 'framestudio_db',
    connectionLimit: Number(process.env.DB_CONNECTION_LIMIT) || 10,
  },
  auth: {
    jwtAccessSecret: process.env.JWT_ACCESS_SECRET || '',
    jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || '',
    cookieSecret: process.env.COOKIE_SECRET || '',
    csrfSecret: process.env.CSRF_SECRET || '',
    accessTokenTtl: process.env.JWT_ACCESS_TTL || '15m',
    refreshDaysDefault: 1,
    refreshDaysRememberMe: 30,
    bcryptRounds: 12,
    isAccessSecretPlaceholder: isPlaceholder(process.env.JWT_ACCESS_SECRET),
    isRefreshSecretPlaceholder: isPlaceholder(process.env.JWT_REFRESH_SECRET),
  },
  google: {
    clientId: googleClientId,
    clientSecret: googleClientSecret,
    callbackUrl: process.env.GOOGLE_CALLBACK_URL || `http://localhost:${port}/api/auth/google/callback`,
    isConfigured: !isPlaceholder(googleClientId),
  },
  smtp: {
    service: process.env.SMTP_SERVICE || '',
    host: smtpHost,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    user: smtpUser,
    pass: smtpPass,
    from: process.env.EMAIL_FROM || 'FrameStudio <no-reply@framestudio.lk>',
    isConfigured:
      (!isPlaceholder(smtpHost) || Boolean(process.env.SMTP_SERVICE)) &&
      !isPlaceholder(smtpUser) &&
      !isPlaceholder(smtpPass),
  },
  redis: {
    url: process.env.REDIS_URL || '',
    isConfigured: Boolean(process.env.REDIS_URL && !isPlaceholder(process.env.REDIS_URL)),
  },
  cloudinary: {
    cloudName: cloudinaryCloudName,
    apiKey: cloudinaryApiKey,
    apiSecret: cloudinaryApiSecret,
    isConfigured:
      !isPlaceholder(cloudinaryCloudName) &&
      !isPlaceholder(cloudinaryApiKey) &&
      !isPlaceholder(cloudinaryApiSecret),
  },
  payhere: {
    merchantId: payhereMerchantId,
    merchantSecret: payhereMerchantSecret,
    sandbox: payhereSandbox,
    currency: process.env.PAYHERE_CURRENCY || 'LKR',
    notifyUrl: process.env.PAYHERE_NOTIFY_URL || `http://localhost:${port}/api/payments/payhere/notify`,
    checkoutUrl: payhereSandbox
      ? 'https://sandbox.payhere.lk/pay/checkout'
      : 'https://www.payhere.lk/pay/checkout',
    isConfigured: !isPlaceholder(payhereMerchantId) && !isPlaceholder(payhereMerchantSecret),
  },
};

export function getIntegrationReadinessSummary() {
  return {
    environment: env.nodeEnv,
    jwtReady: !env.auth.isAccessSecretPlaceholder && !env.auth.isRefreshSecretPlaceholder,
    googleOAuthConfigured: env.google.isConfigured,
    payhereConfigured: env.payhere.isConfigured,
    payhereMode: env.payhere.sandbox ? 'sandbox' : 'live',
    cloudinaryConfigured: env.cloudinary.isConfigured,
    smtpConfigured: env.smtp.isConfigured,
    redisQueueConfigured: env.redis.isConfigured,
  };
}

/**
 * Validate required runtime environment variables safely without logging secrets.
 */
export function validateEnvironment() {
  const errors = [];
  const warnings = [];

  if (!['development', 'test', 'production'].includes(env.nodeEnv)) {
    warnings.push(`Unexpected NODE_ENV="${env.nodeEnv}"; expected development, test, or production.`);
  }
  if (!Number.isInteger(env.port) || env.port < 1 || env.port > 65535) {
    errors.push(`Invalid PORT: ${process.env.PORT}`);
  }
  if (!Number.isInteger(env.db.port) || env.db.port < 1 || env.db.port > 65535) {
    errors.push(`Invalid DB_PORT: ${process.env.DB_PORT}`);
  }
  if (!env.db.host || !env.db.database || !env.db.user) {
    errors.push('DB_HOST, DB_USER, and DB_NAME must be configured.');
  }

  for (const label of ['CLIENT_URL', 'SERVER_URL']) {
    const val = label === 'CLIENT_URL' ? env.clientUrl : env.serverUrl;
    try {
      new URL(val);
    } catch {
      errors.push(`${label} must be a valid URL (received "${val}").`);
    }
  }

  if (env.auth.isAccessSecretPlaceholder || env.auth.jwtAccessSecret.length < 32) {
    const msg = 'JWT_ACCESS_SECRET must be a random string of at least 32 characters.';
    if (env.nodeEnv === 'production') errors.push(msg);
    else warnings.push(msg);
  }
  if (env.auth.isRefreshSecretPlaceholder || env.auth.jwtRefreshSecret.length < 32) {
    const msg = 'JWT_REFRESH_SECRET must be a random string of at least 32 characters.';
    if (env.nodeEnv === 'production') errors.push(msg);
    else warnings.push(msg);
  }

  if (env.nodeEnv === 'production') {
    if (!env.clientUrl.startsWith('https://')) {
      warnings.push('CLIENT_URL does not use https:// in production mode.');
    }
    if (!env.smtp.isConfigured) warnings.push('SMTP credentials are not configured; outbound email will fail.');
    if (!env.payhere.isConfigured) warnings.push('PayHere merchant credentials are not configured.');
  }

  if (errors.length > 0) {
    throw new Error(`Environment validation failed:\n - ${errors.join('\n - ')}`);
  }

  return { valid: true, warnings, readiness: getIntegrationReadinessSummary() };
}
