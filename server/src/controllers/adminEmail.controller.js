import {
  getAdminEmailDashboardData,
  getAdminEmailLogDetail,
  listAdminEmailLogs,
  processEmailQueueBatch,
  retryEmailLogById,
  runScheduledEmailReminders,
  sendAdminSmtpTestEmail,
  updateAdminNotificationRecipients,
} from '../services/mail.service.js';
import {
  listEmailTemplates,
  previewEmailTemplate,
  updateEmailTemplate,
} from '../services/emailTemplate.service.js';
import { logActivity } from '../services/auth.service.js';

export async function fetchEmailDashboard(_req, res, next) {
  try {
    res.json({ success: true, data: await getAdminEmailDashboardData() });
  } catch (err) {
    next(err);
  }
}

export async function fetchEmailLogs(req, res, next) {
  try {
    res.json({ success: true, data: await listAdminEmailLogs(req.query) });
  } catch (err) {
    next(err);
  }
}

export async function fetchEmailLogDetail(req, res, next) {
  try {
    res.json({ success: true, data: await getAdminEmailLogDetail(req.params.id) });
  } catch (err) {
    next(err);
  }
}

export async function postRetryEmailLog(req, res, next) {
  try {
    const result = await retryEmailLogById(req.params.id, req.user, req);
    res.json({
      success: true,
      message: result.sent
        ? 'Email delivered successfully on retry.'
        : `Retry attempted: ${result.reason || 'delivery failed'}`,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function postProcessEmailQueue(_req, res, next) {
  try {
    const data = await processEmailQueueBatch(30, 'admin-manual-flush');
    res.json({
      success: true,
      message: `Processed ${data.processed} queued email job(s).`,
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function postRunEmailReminders(req, res, next) {
  try {
    const data = await runScheduledEmailReminders();
    await logActivity({
      actorUserId: req.user.id,
      action: 'admin.email_reminders_triggered',
      entityType: 'email_queue',
      entityId: null,
      req,
      metadata: data,
    });
    res.json({ success: true, message: 'Scheduled booking & gallery reminders checked.', data });
  } catch (err) {
    next(err);
  }
}

export async function postTestSmtpEmail(req, res, next) {
  try {
    const recipient = req.body.recipientEmail || req.user.email;
    const result = await sendAdminSmtpTestEmail(recipient, req.user, req);
    res.json({
      success: true,
      message: result.sent
        ? `Test email delivered cleanly to ${recipient}.`
        : `SMTP test logged but delivery failed: ${result.reason}`,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function putNotificationRecipients(req, res, next) {
  try {
    const data = await updateAdminNotificationRecipients(req.body.recipientsCsv || '', req.user, req);
    res.json({ success: true, message: 'Admin notification recipients saved.', data });
  } catch (err) {
    next(err);
  }
}

export async function fetchEmailTemplates(_req, res, next) {
  try {
    res.json({ success: true, data: await listEmailTemplates() });
  } catch (err) {
    next(err);
  }
}

export async function fetchEmailTemplatePreview(req, res, next) {
  try {
    res.json({ success: true, data: await previewEmailTemplate(req.params.key) });
  } catch (err) {
    next(err);
  }
}

export async function patchEmailTemplate(req, res, next) {
  try {
    const data = await updateEmailTemplate(req.params.key, req.body);
    await logActivity({
      actorUserId: req.user.id,
      action: 'admin.email_template_updated',
      entityType: 'email_template',
      entityId: req.params.key,
      req,
    });
    res.json({ success: true, message: 'Email template saved cleanly.', data });
  } catch (err) {
    next(err);
  }
}
