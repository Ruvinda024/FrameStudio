import { query } from '../config/db.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Neutralize unsafe HTML tags & attributes interpolated inside dynamic variables
 * or edited in admin templates.
 */
export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeTemplateBodyHtml(html = '') {
  return String(html)
    .replace(/<\s*(script|iframe|object|embed|style|link|meta)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*(script|iframe|object|embed|meta)[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(".*?"|'.*?'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, 'blocked:')
    .replace(/vbscript:/gi, 'blocked:');
}

export function stripHtmlToText(html = '') {
  return String(html)
    .replace(/<\/(p|div|h1|h2|h3|li|tr)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function interpolateText(template, vars = {}, { escapeValues = false } = {}) {
  return String(template || '').replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key) => {
    if (!(key in vars) || vars[key] === undefined || vars[key] === null) return '';
    const val = String(vars[key]);
    return escapeValues ? escapeHtml(val) : val;
  });
}

function sanitizeHref(url) {
  const s = String(url || '').trim();
  if (!s) return '';
  if (s.startsWith('/') || /^https?:\/\//i.test(s)) {
    return escapeHtml(s);
  }
  return '';
}

/**
 * Wrap rendered template sections inside FrameStudio's responsive table/card email shell
 * tailored for mobile screens, Gmail, Apple Mail, and Outlook.
 */
export function buildResponsiveEmailHtml({
  eyebrow,
  heading,
  bodyHtml,
  ctaLabel,
  ctaUrl,
  footerNote,
}) {
  const safeEyebrow = escapeHtml(eyebrow || 'FrameStudio Atelier');
  const safeHeading = escapeHtml(heading || 'Studio Notification');
  const safeBody = sanitizeTemplateBodyHtml(bodyHtml || '');
  const safeCtaUrl = sanitizeHref(ctaUrl);
  const safeCtaLabel = escapeHtml(ctaLabel || 'Open Studio Portal');
  const safeFooter = escapeHtml(
    footerNote || 'FrameStudio · Cinema & Still Photography Atelier · Colombo 07'
  );

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${safeHeading}</title>
  <style>
    @media only screen and (max-width: 600px) {
      .fs-shell-pad { padding: 16px 8px !important; }
      .fs-card-pad { padding: 26px 18px !important; }
      .fs-title { font-size: 22px !important; }
      .fs-cta-btn { display: block !important; text-align: center !important; width: 100% !important; box-sizing: border-box !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#0A0A0C;font-family:'Inter',Arial,Helvetica,sans-serif;color:#F6F2EB;-webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#0A0A0C;">
    <tr>
      <td align="center" class="fs-shell-pad" style="padding:36px 16px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background-color:#131317;border:1px solid #594a30;">
          <tr>
            <td style="padding:22px 32px;background-color:#0D0D10;border-bottom:1px solid rgba(201,169,110,0.28);">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="font-family:Georgia,'Times New Roman',serif;font-size:18px;letter-spacing:0.18em;color:#FAF7F2;font-weight:bold;">
                    FRAME<span style="color:#C9A96E;">STUDIO</span>
                  </td>
                  <td align="right" style="font-size:10px;letter-spacing:0.2em;text-transform:uppercase;color:#C9A96E;">
                    ${safeEyebrow}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td class="fs-card-pad" style="padding:36px 32px;">
              <h1 class="fs-title" style="font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.25;font-weight:500;color:#FAF7F2;margin:0 0 18px 0;">
                ${safeHeading}
              </h1>
              <div style="font-size:15px;line-height:1.68;color:#C7C0B5;margin-bottom:26px;">
                ${safeBody}
              </div>
              ${
                safeCtaUrl
                  ? `<div style="margin:28px 0 22px 0;">
                      <a href="${safeCtaUrl}" class="fs-cta-btn" style="display:inline-block;background-color:#C9A96E;color:#0A0A0C;text-decoration:none;font-size:12px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;padding:14px 28px;">
                        ${safeCtaLabel}
                      </a>
                    </div>
                    <div style="font-size:11px;color:#8B8276;line-height:1.5;word-break:break-all;margin-bottom:8px;">
                      Direct link: <span style="color:#C9A96E;">${safeCtaUrl}</span>
                    </div>`
                  : ''
              }
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background-color:#0D0D10;border-top:1px solid rgba(255,255,255,0.08);font-size:12px;line-height:1.55;color:#8B8276;">
              ${safeFooter}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

const SAMPLE_PREVIEW_VARIABLES = {
  fullName: 'Nethmi Perera',
  recipientName: 'Nethmi Perera',
  headline: 'Lead Photographer Dispatched for Your Commission',
  orderCode: 'FS-2026-0042',
  packageName: 'Imperial Wedding Cinema + Stills',
  eventType: 'Luxury Wedding',
  eventDate: '2026-12-19',
  eventTime: '15:30',
  eventLocation: 'Galle Face Hotel, Colombo',
  totalAmount: 'LKR 285,000.00',
  amountPaid: 'LKR 114,000.00',
  balanceDue: 'LKR 171,000.00',
  amount: 'LKR 114,000.00',
  receiptNumber: 'RCP-2026-0019',
  merchantOrderId: 'PH-FS-2026-0042-1',
  invoiceNumber: 'INV-2026-0042',
  paymentStatus: 'failed',
  photographerName: 'Sahan Perera',
  galleryTitle: 'Nethmi & Kavindu · Galle Face Elegance',
  mediaKind: 'High-Resolution Photographs',
  itemCount: '48',
  expiresAt: '2027-03-20',
  status: 'approved',
  note: 'Approved after studio consultation.',
  alertTitle: 'PayHere Deposit Confirmed (FS-2026-0042)',
  alertBody: 'Client Nethmi Perera completed deposit payment of LKR 114,000.00.',
  timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
  ctaUrl: `${env.clientUrl}/dashboard`,
};

export async function listEmailTemplates() {
  const rows = await query(
    `SELECT * FROM email_templates ORDER BY category ASC, name ASC`
  );
  return rows.map((r) => ({
    ...r,
    is_active: Boolean(r.is_active),
    is_system: Boolean(r.is_system),
    variables: typeof r.variables_json === 'string' ? JSON.parse(r.variables_json) : (r.variables_json || []),
  }));
}

export async function getEmailTemplateByKey(templateKey) {
  const rows = await query(
    `SELECT * FROM email_templates WHERE template_key = ? LIMIT 1`,
    [templateKey]
  );
  if (rows.length === 0) return null;
  const r = rows[0];
  return {
    ...r,
    is_active: Boolean(r.is_active),
    is_system: Boolean(r.is_system),
    variables: typeof r.variables_json === 'string' ? JSON.parse(r.variables_json) : (r.variables_json || []),
  };
}

export async function renderTemplateByKey(templateKey, variables = {}, overrides = {}) {
  const tpl = await getEmailTemplateByKey(templateKey);
  const mergedVars = {
    ctaUrl: env.clientUrl,
    ...variables,
  };

  if (!tpl) {
    const fallbackSubject = overrides.subject || 'FrameStudio Studio Notification';
    const fallbackHeading = overrides.heading || fallbackSubject;
    const html = buildResponsiveEmailHtml({
      eyebrow: overrides.eyebrow || 'FrameStudio Atelier',
      heading: fallbackHeading,
      bodyHtml: overrides.bodyHtml || '<p>Notification from FrameStudio Atelier.</p>',
      ctaLabel: overrides.ctaLabel,
      ctaUrl: mergedVars.ctaUrl,
      footerNote: overrides.footerNote,
    });
    return {
      isActive: true,
      subject: fallbackSubject,
      html,
      text: stripHtmlToText(html),
    };
  }

  const subject = interpolateText(overrides.subject || tpl.subject_template, mergedVars, {
    escapeValues: false,
  }).slice(0, 250);
  const heading = interpolateText(overrides.heading || tpl.heading_template, mergedVars, {
    escapeValues: false,
  });
  const bodyHtml = interpolateText(overrides.bodyHtml || tpl.body_html_template, mergedVars, {
    escapeValues: true,
  });
  const footerNote = interpolateText(overrides.footerNote || tpl.footer_note || '', mergedVars, {
    escapeValues: false,
  });

  const html = buildResponsiveEmailHtml({
    eyebrow: overrides.eyebrow || tpl.eyebrow,
    heading,
    bodyHtml,
    ctaLabel: overrides.ctaLabel || tpl.cta_label,
    ctaUrl: mergedVars.ctaUrl,
    footerNote,
  });

  return {
    isActive: Boolean(tpl.is_active),
    subject,
    html,
    text: stripHtmlToText(`${heading}\n\n${bodyHtml}\n\n${mergedVars.ctaUrl || ''}`),
  };
}

export async function previewEmailTemplate(templateKey, customVars = {}) {
  const tpl = await getEmailTemplateByKey(templateKey);
  if (!tpl) {
    throw new ApiError(404, `Email template "${templateKey}" was not found.`);
  }
  const rendered = await renderTemplateByKey(templateKey, {
    ...SAMPLE_PREVIEW_VARIABLES,
    ...customVars,
  });
  return {
    template: tpl,
    rendered,
    sampleVariables: SAMPLE_PREVIEW_VARIABLES,
  };
}

export async function updateEmailTemplate(templateKey, updates) {
  const existing = await getEmailTemplateByKey(templateKey);
  if (!existing) {
    throw new ApiError(404, `Email template "${templateKey}" was not found.`);
  }

  const nextName = updates.name !== undefined ? String(updates.name).trim() : existing.name;
  const nextSubject =
    updates.subjectTemplate !== undefined
      ? String(updates.subjectTemplate).trim()
      : existing.subject_template;
  const nextEyebrow =
    updates.eyebrow !== undefined ? String(updates.eyebrow).trim() : existing.eyebrow;
  const nextHeading =
    updates.headingTemplate !== undefined
      ? String(updates.headingTemplate).trim()
      : existing.heading_template;
  const nextBodyHtml =
    updates.bodyHtmlTemplate !== undefined
      ? sanitizeTemplateBodyHtml(updates.bodyHtmlTemplate)
      : existing.body_html_template;
  const nextCtaLabel =
    updates.ctaLabel !== undefined ? String(updates.ctaLabel || '').trim() || null : existing.cta_label;
  const nextFooterNote =
    updates.footerNote !== undefined
      ? String(updates.footerNote || '').trim() || null
      : existing.footer_note;
  const nextActive = updates.isActive !== undefined ? Boolean(updates.isActive) : existing.is_active;

  await query(
    `UPDATE email_templates
     SET name = ?, subject_template = ?, eyebrow = ?, heading_template = ?,
         body_html_template = ?, cta_label = ?, footer_note = ?, is_active = ?
     WHERE template_key = ?`,
    [
      nextName,
      nextSubject,
      nextEyebrow,
      nextHeading,
      nextBodyHtml,
      nextCtaLabel,
      nextFooterNote,
      nextActive ? 1 : 0,
      templateKey,
    ]
  );

  return getEmailTemplateByKey(templateKey);
}
