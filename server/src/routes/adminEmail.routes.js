import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  fetchEmailDashboard,
  fetchEmailLogDetail,
  fetchEmailLogs,
  fetchEmailTemplatePreview,
  fetchEmailTemplates,
  patchEmailTemplate,
  postProcessEmailQueue,
  postRetryEmailLog,
  postRunEmailReminders,
  postTestSmtpEmail,
  putNotificationRecipients,
} from '../controllers/adminEmail.controller.js';
import { ADMIN_FULL_ROLES, requireAuth, requireRole } from '../middleware/auth.js';
import { verifyCsrf } from '../middleware/csrf.js';
import { tokenActionLimiter } from '../middleware/rateLimiter.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();

router.use(requireAuth, requireRole(...ADMIN_FULL_ROLES));

router.get('/dashboard', fetchEmailDashboard);
router.get('/logs', fetchEmailLogs);
router.get('/logs/:id', [param('id').isInt({ min: 1 })], validateRequest, fetchEmailLogDetail);

router.post(
  '/logs/:id/retry',
  verifyCsrf,
  tokenActionLimiter,
  [param('id').isInt({ min: 1 })],
  validateRequest,
  postRetryEmailLog
);

router.post('/queue/process', verifyCsrf, tokenActionLimiter, postProcessEmailQueue);
router.post('/run-reminders', verifyCsrf, tokenActionLimiter, postRunEmailReminders);

router.post(
  '/test-smtp',
  verifyCsrf,
  tokenActionLimiter,
  [body('recipientEmail').optional({ values: 'falsy' }).trim().isEmail()],
  validateRequest,
  postTestSmtpEmail
);

router.put(
  '/recipients',
  verifyCsrf,
  [body('recipientsCsv').isString().isLength({ max: 1000 })],
  validateRequest,
  putNotificationRecipients
);

router.get('/templates', fetchEmailTemplates);
router.get(
  '/templates/:key/preview',
  [param('key').trim().matches(/^[a-z0-9_]+$/)],
  validateRequest,
  fetchEmailTemplatePreview
);
router.patch(
  '/templates/:key',
  verifyCsrf,
  [
    param('key').trim().matches(/^[a-z0-9_]+$/),
    body('subjectTemplate').optional().trim().isLength({ min: 3, max: 255 }),
    body('headingTemplate').optional().trim().isLength({ min: 2, max: 255 }),
    body('bodyHtmlTemplate').optional().isString().isLength({ min: 5, max: 20000 }),
    body('isActive').optional().isBoolean(),
  ],
  validateRequest,
  patchEmailTemplate
);

export default router;
