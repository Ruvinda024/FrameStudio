import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { generalApiLimiter } from './middleware/rateLimiter.js';
import { UPLOADS_ROOT } from './middleware/upload.js';
import adminAnalyticsRoutes from './routes/adminAnalytics.routes.js';
import adminBookingsRoutes from './routes/adminBookings.routes.js';
import adminEmailRoutes from './routes/adminEmail.routes.js';
import adminGalleriesRoutes from './routes/adminGalleries.routes.js';
import adminOpsRoutes from './routes/adminOps.routes.js';
import authRoutes from './routes/auth.routes.js';
import bookingRoutes from './routes/booking.routes.js';
import galleryRoutes from './routes/gallery.routes.js';
import healthRoutes from './routes/health.routes.js';
import invoiceRoutes from './routes/invoice.routes.js';
import notificationRoutes from './routes/notification.routes.js';
import paymentRoutes from './routes/payment.routes.js';
import photographerPortalRoutes from './routes/photographerPortal.routes.js';
import profileRoutes from './routes/profile.routes.js';
import publicRoutes from './routes/public.routes.js';
import rbacRoutes from './routes/rbac.routes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', env.trustProxy);
  app.set('etag', 'weak');

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false,
      hsts: env.nodeEnv === 'production' ? { maxAge: 31536000, includeSubDomains: true } : false,
    })
  );

  if (env.nodeEnv === 'production' && env.enforceHttps) {
    app.use((req, res, next) => {
      if (req.secure || req.get('x-forwarded-proto') === 'https') {
        return next();
      }
      return res.redirect(301, `https://${req.get('host')}${req.originalUrl}`);
    });
  }

  app.use(
    cors((req, cb) => {
      const origin = req.headers.origin;
      const sameOriginHttp = req.headers.host ? `http://${req.headers.host}` : '';
      const sameOriginHttps = req.headers.host ? `https://${req.headers.host}` : '';
      if (
        !origin ||
        env.corsOrigins.includes(origin) ||
        origin === sameOriginHttp ||
        origin === sameOriginHttps
      ) {
        return cb(null, { origin: true, credentials: true });
      }
      return cb(new Error('Origin not allowed by FrameStudio CORS policy.'));
    })
  );

  if (env.nodeEnv === 'production') {
    app.use(morgan('combined'));
  } else if (env.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());

  // Public avatars & package covers only — private gallery files are NEVER exposed here
  app.use(
    '/uploads',
    express.static(UPLOADS_ROOT, {
      maxAge: '7d',
      etag: true,
    })
  );

  // Strict no-store cache policy for authenticated, booking, payment & admin routes
  app.use(['/api/auth', '/api/bookings', '/api/payments', '/api/admin'], (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.use('/api', generalApiLimiter);
  app.use('/api/health', healthRoutes);
  app.use('/api/public', (req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/availability')) {
      res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
    }
    next();
  }, publicRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/profile', profileRoutes);
  app.use('/api/rbac', rbacRoutes);
  app.use('/api/bookings', bookingRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/invoices', invoiceRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/galleries', galleryRoutes);
  app.use('/api/photographer', photographerPortalRoutes);
  app.use('/api/admin/bookings', adminBookingsRoutes);
  app.use('/api/admin/galleries', adminGalleriesRoutes);
  app.use('/api/admin/analytics', adminAnalyticsRoutes);
  app.use('/api/admin/ops/emails', adminEmailRoutes);
  app.use('/api/admin/ops', adminOpsRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
