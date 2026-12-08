import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ERROR_LOG_DIR = path.resolve(__dirname, '../../logs');
const ERROR_LOG_FILE = path.join(ERROR_LOG_DIR, 'error.log');

async function persistServerErrorLog(entry) {
  try {
    await fs.mkdir(ERROR_LOG_DIR, { recursive: true });
    await fs.appendFile(ERROR_LOG_FILE, `${JSON.stringify(entry)}\n`, 'utf8');
  } catch {
    // Do not throw if filesystem logging is read-only
  }
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, req, res, _next) {
  const statusCode = err.statusCode || 500;
  const isServerError = statusCode >= 500;

  if (isServerError) {
    const logRecord = {
      timestamp: new Date().toISOString(),
      level: 'error',
      statusCode,
      method: req.method,
      path: req.originalUrl,
      ip: req.ip,
      userId: req.user?.id || null,
      message: err.message || 'Unhandled server error',
    };

    if (env.nodeEnv === 'production') {
      console.error(JSON.stringify(logRecord));
      persistServerErrorLog(logRecord);
    } else {
      console.error('[error]', err);
    }
  }

  res.status(statusCode).json({
    success: false,
    message:
      isServerError && env.nodeEnv === 'production'
        ? 'An unexpected server error occurred.'
        : err.message || 'Request failed.',
    ...(err.details && !isServerError ? { details: err.details } : {}),
  });
}
