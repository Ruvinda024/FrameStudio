import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { query, withTransaction } from '../config/db.js';
import { env } from '../config/env.js';
import { UPLOADS_ROOT } from '../middleware/upload.js';
import { ApiError } from '../utils/ApiError.js';
import { validateUploadedMediaSignature } from '../utils/mediaValidation.js';
import { logActivity } from './auth.service.js';
import { clearPublicCatalogCache } from './public.service.js';

const PACKAGES_UPLOAD_DIR = path.join(UPLOADS_ROOT, 'packages');

export const packageCoverUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      return cb(new ApiError(422, 'Only JPG, PNG, and WebP images up to 5MB are allowed.'));
    }
    return cb(null, true);
  },
});

export async function savePackageCoverImage(file) {
  if (!file) throw new ApiError(422, 'Please attach an image file.');
  await validateUploadedMediaSignature(file.buffer, file.mimetype);
  await fs.mkdir(PACKAGES_UPLOAD_DIR, { recursive: true });
  const ext = file.mimetype === 'image/png' ? '.png' : file.mimetype === 'image/webp' ? '.webp' : '.jpg';
  const name = `pkg_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`;
  await fs.writeFile(path.join(PACKAGES_UPLOAD_DIR, name), file.buffer);
  return `${env.serverUrl}/uploads/packages/${name}`;
}

// ============================================================
// Package CRUD (Preserves historical booking prices!)
// ============================================================

export async function listAdminPackages() {
  const packages = await query(
    `SELECT p.*,
       (SELECT COUNT(*) FROM bookings b WHERE b.package_id = p.id) AS bookings_count
     FROM packages p
     ORDER BY p.display_order ASC, p.id ASC`
  );

  const features = await query(
    `SELECT id, package_id, feature_text, is_highlighted, display_order
     FROM package_features
     ORDER BY display_order ASC, id ASC`
  );

  const byPkg = features.reduce((map, f) => {
    if (!map.has(f.package_id)) map.set(f.package_id, []);
    map.get(f.package_id).push({ id: f.id, text: f.feature_text, isHighlighted: Boolean(f.is_highlighted) });
    return map;
  }, new Map());

  return packages.map((p) => ({
    ...p,
    base_price: Number(p.base_price),
    deposit_percentage: Number(p.deposit_percentage),
    duration_hours: Number(p.duration_hours),
    is_featured: Boolean(p.is_featured),
    is_popular: Boolean(p.is_popular),
    is_active: Boolean(p.is_active),
    bookings_count: Number(p.bookings_count || 0),
    features: byPkg.get(p.id) || [],
  }));
}

export async function createAdminPackage(payload, adminUser, req) {
  const slug =
    payload.slug?.trim() ||
    payload.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

  const dup = await query(`SELECT id FROM packages WHERE slug = ? LIMIT 1`, [slug]);
  if (dup.length > 0) throw new ApiError(409, 'A package with this slug already exists.');

  const pkgId = await withTransaction(async (conn) => {
    const [res] = await conn.execute(
      `INSERT INTO packages
         (slug, name, tagline, service_type, category, description, base_price,
          currency, deposit_percentage, duration_hours, deliverables_summary,
          turnaround_days, cover_image_url, is_featured, is_popular, is_active, display_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        slug,
        payload.name.trim(),
        payload.tagline.trim(),
        payload.serviceType,
        payload.category.trim(),
        payload.description.trim(),
        Number(payload.basePrice),
        payload.currency || 'LKR',
        Number(payload.depositPercentage ?? 30),
        Number(payload.durationHours ?? 4),
        payload.deliverablesSummary.trim(),
        Number(payload.turnaroundDays ?? 14),
        payload.coverImageUrl || 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=85',
        payload.isFeatured ? 1 : 0,
        payload.isPopular ? 1 : 0,
        payload.isActive === false ? 0 : 1,
        Number(payload.displayOrder || 10),
      ]
    );

    const newId = res.insertId;
    const feats = Array.isArray(payload.features) ? payload.features : [];
    for (let i = 0; i < feats.length; i += 1) {
      const text = typeof feats[i] === 'string' ? feats[i] : feats[i]?.text;
      if (!text || !text.trim()) continue;
      await conn.execute(
        `INSERT INTO package_features (package_id, feature_text, is_highlighted, display_order) VALUES (?, ?, ?, ?)`,
        [newId, text.trim(), Boolean(feats[i]?.isHighlighted) ? 1 : 0, i + 1]
      );
    }

    return newId;
  });

  await logActivity({
    actorUserId: adminUser.id,
    action: 'admin.package_created',
    entityType: 'package',
    entityId: pkgId,
    req,
    metadata: { name: payload.name, basePrice: payload.basePrice },
  });

  return listAdminPackages();
}

export async function updateAdminPackage(packageId, payload, adminUser, req) {
  const rows = await query(`SELECT * FROM packages WHERE id = ? LIMIT 1`, [Number(packageId)]);
  if (rows.length === 0) throw new ApiError(404, 'Package not found.');
  const pkg = rows[0];

  await withTransaction(async (conn) => {
    await conn.execute(
      `UPDATE packages
       SET name = ?, tagline = ?, service_type = ?, category = ?, description = ?,
           base_price = ?, deposit_percentage = ?, duration_hours = ?,
           deliverables_summary = ?, turnaround_days = ?, cover_image_url = ?,
           is_featured = ?, is_popular = ?, is_active = ?
       WHERE id = ?`,
      [
        payload.name?.trim() || pkg.name,
        payload.tagline?.trim() || pkg.tagline,
        payload.serviceType || pkg.service_type,
        payload.category?.trim() || pkg.category,
        payload.description?.trim() || pkg.description,
        payload.basePrice !== undefined ? Number(payload.basePrice) : pkg.base_price,
        payload.depositPercentage !== undefined ? Number(payload.depositPercentage) : pkg.deposit_percentage,
        payload.durationHours !== undefined ? Number(payload.durationHours) : pkg.duration_hours,
        payload.deliverablesSummary?.trim() || pkg.deliverables_summary,
        payload.turnaroundDays !== undefined ? Number(payload.turnaroundDays) : pkg.turnaround_days,
        payload.coverImageUrl || pkg.cover_image_url,
        payload.isFeatured !== undefined ? (payload.isFeatured ? 1 : 0) : pkg.is_featured,
        payload.isPopular !== undefined ? (payload.isPopular ? 1 : 0) : pkg.is_popular,
        payload.isActive !== undefined ? (payload.isActive ? 1 : 0) : pkg.is_active,
        pkg.id,
      ]
    );

    if (Array.isArray(payload.features)) {
      await conn.execute(`DELETE FROM package_features WHERE package_id = ?`, [pkg.id]);
      for (let i = 0; i < payload.features.length; i += 1) {
        const item = payload.features[i];
        const text = typeof item === 'string' ? item : item?.text;
        if (!text || !text.trim()) continue;
        await conn.execute(
          `INSERT INTO package_features (package_id, feature_text, is_highlighted, display_order) VALUES (?, ?, ?, ?)`,
          [pkg.id, text.trim(), Boolean(item?.isHighlighted) ? 1 : 0, i + 1]
        );
      }
    }
  });

  await logActivity({
    actorUserId: adminUser.id,
    action: 'admin.package_updated',
    entityType: 'package',
    entityId: pkg.id,
    req,
    metadata: { basePrice: payload.basePrice ?? pkg.base_price },
  });

  clearPublicCatalogCache();
  return listAdminPackages();
}

export async function archiveOrDeleteAdminPackage(packageId, adminUser, req) {
  const [usage] = await query(`SELECT COUNT(*) AS count FROM bookings WHERE package_id = ?`, [Number(packageId)]);
  if (Number(usage?.count || 0) > 0) {
    await query(`UPDATE packages SET is_active = FALSE, is_featured = FALSE WHERE id = ?`, [Number(packageId)]);
    await logActivity({
      actorUserId: adminUser.id,
      action: 'admin.package_archived',
      entityType: 'package',
      entityId: packageId,
      req,
    });
    clearPublicCatalogCache();
    return { archived: true, deleted: false, packages: await listAdminPackages() };
  }

  await query(`DELETE FROM packages WHERE id = ?`, [Number(packageId)]);
  await logActivity({
    actorUserId: adminUser.id,
    action: 'admin.package_deleted',
    entityType: 'package',
    entityId: packageId,
    req,
  });
  clearPublicCatalogCache();
  return { archived: false, deleted: true, packages: await listAdminPackages() };
}

// ============================================================
// Coupons & Discounts
// ============================================================

export async function listAdminCoupons() {
  const rows = await query(`SELECT * FROM coupons ORDER BY created_at DESC`);
  return rows.map((c) => ({
    ...c,
    discount_value: Number(c.discount_value),
    min_order_amount: Number(c.min_order_amount),
    max_discount_amount: c.max_discount_amount !== null ? Number(c.max_discount_amount) : null,
    is_active: Boolean(c.is_active),
  }));
}

export async function createAdminCoupon(payload, adminUser, req) {
  const code = payload.code.trim().toUpperCase();
  const dup = await query(`SELECT id FROM coupons WHERE code = ? LIMIT 1`, [code]);
  if (dup.length > 0) throw new ApiError(409, `Coupon "${code}" already exists.`);

  const res = await query(
    `INSERT INTO coupons
       (code, description, discount_type, discount_value, min_order_amount,
        max_discount_amount, usage_limit, starts_at, expires_at, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      code,
      payload.description || null,
      payload.discountType,
      Number(payload.discountValue),
      Number(payload.minOrderAmount || 0),
      payload.maxDiscountAmount ? Number(payload.maxDiscountAmount) : null,
      payload.usageLimit ? Number(payload.usageLimit) : null,
      payload.startsAt || null,
      payload.expiresAt || null,
      payload.isActive === false ? 0 : 1,
    ]
  );

  await logActivity({
    actorUserId: adminUser.id,
    action: 'admin.coupon_created',
    entityType: 'coupon',
    entityId: res.insertId,
    req,
    metadata: { code },
  });

  return listAdminCoupons();
}

export async function updateAdminCoupon(couponId, payload, adminUser, req) {
  const rows = await query(`SELECT * FROM coupons WHERE id = ? LIMIT 1`, [Number(couponId)]);
  if (rows.length === 0) throw new ApiError(404, 'Coupon not found.');
  const c = rows[0];

  await query(
    `UPDATE coupons
     SET description = ?, discount_type = ?, discount_value = ?, min_order_amount = ?,
         max_discount_amount = ?, usage_limit = ?, expires_at = ?, is_active = ?
     WHERE id = ?`,
    [
      payload.description !== undefined ? payload.description : c.description,
      payload.discountType || c.discount_type,
      payload.discountValue !== undefined ? Number(payload.discountValue) : c.discount_value,
      payload.minOrderAmount !== undefined ? Number(payload.minOrderAmount) : c.min_order_amount,
      payload.maxDiscountAmount !== undefined ? (payload.maxDiscountAmount ? Number(payload.maxDiscountAmount) : null) : c.max_discount_amount,
      payload.usageLimit !== undefined ? (payload.usageLimit ? Number(payload.usageLimit) : null) : c.usage_limit,
      payload.expiresAt !== undefined ? (payload.expiresAt || null) : c.expires_at,
      payload.isActive !== undefined ? (payload.isActive ? 1 : 0) : c.is_active,
      c.id,
    ]
  );

  await logActivity({
    actorUserId: adminUser.id,
    action: 'admin.coupon_updated',
    entityType: 'coupon',
    entityId: c.id,
    req,
  });

  return listAdminCoupons();
}

// ============================================================
// Reviews & Testimonials Moderation
// ============================================================

export async function listAdminReviews({ status = 'all', search = '' } = {}) {
  const conditions = ['1 = 1'];
  const params = [];

  if (status && status !== 'all') {
    conditions.push('r.status = ?');
    params.push(status);
  }
  if (search && search.trim()) {
    const p = `%${search.trim()}%`;
    conditions.push('(r.reviewer_name LIKE ? OR r.headline LIKE ? OR r.comment LIKE ?)');
    params.push(p, p, p);
  }

  const rows = await query(
    `SELECT r.*, p.name AS package_name
     FROM reviews r
     LEFT JOIN packages p ON p.id = r.package_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY r.created_at DESC`,
    params
  );

  return rows.map((r) => ({ ...r, is_featured: Boolean(r.is_featured) }));
}

export async function updateAdminReview(reviewId, { status, isFeatured }, adminUser, req) {
  const rows = await query(`SELECT * FROM reviews WHERE id = ? LIMIT 1`, [Number(reviewId)]);
  if (rows.length === 0) throw new ApiError(404, 'Review not found.');
  const r = rows[0];

  await query(
    `UPDATE reviews SET status = ?, is_featured = ? WHERE id = ?`,
    [
      status || r.status,
      isFeatured !== undefined ? (isFeatured ? 1 : 0) : r.is_featured,
      r.id,
    ]
  );

  await logActivity({
    actorUserId: adminUser.id,
    action: 'admin.review_moderated',
    entityType: 'review',
    entityId: r.id,
    req,
    metadata: { status: status || r.status, isFeatured },
  });

  return listAdminReviews();
}

// ============================================================
// Contact Inquiries Inbox
// ============================================================

export async function listAdminInquiries({ status = 'all', search = '', unreadOnly = false } = {}) {
  const conditions = ['1 = 1'];
  const params = [];

  if (status && status !== 'all') {
    conditions.push('status = ?');
    params.push(status);
  }
  if (unreadOnly) {
    conditions.push('is_read = FALSE');
  }
  if (search && search.trim()) {
    const p = `%${search.trim()}%`;
    conditions.push('(full_name LIKE ? OR email LIKE ? OR subject LIKE ? OR message LIKE ?)');
    params.push(p, p, p, p);
  }

  const rows = await query(
    `SELECT *, DATE_FORMAT(preferred_date, '%Y-%m-%d') AS preferred_date_str
     FROM contact_messages
     WHERE ${conditions.join(' AND ')}
     ORDER BY created_at DESC`,
    params
  );

  return rows.map((r) => ({
    ...r,
    preferred_date: r.preferred_date_str,
    is_read: Boolean(r.is_read),
  }));
}

export async function updateAdminInquiry(inquiryId, { status, isRead, adminNotes }, adminUser, req) {
  const rows = await query(`SELECT * FROM contact_messages WHERE id = ? LIMIT 1`, [Number(inquiryId)]);
  if (rows.length === 0) throw new ApiError(404, 'Inquiry not found.');
  const cur = rows[0];

  const nextStatus = status || cur.status;
  const setRepliedAt = nextStatus === 'replied' && !cur.replied_at ? new Date() : cur.replied_at;

  await query(
    `UPDATE contact_messages
     SET status = ?, is_read = ?, admin_notes = ?, replied_at = ?
     WHERE id = ?`,
    [
      nextStatus,
      isRead !== undefined ? (isRead ? 1 : 0) : cur.is_read,
      adminNotes !== undefined ? adminNotes : cur.admin_notes,
      setRepliedAt,
      cur.id,
    ]
  );

  await logActivity({
    actorUserId: adminUser.id,
    action: 'admin.inquiry_updated',
    entityType: 'contact_message',
    entityId: cur.id,
    req,
    metadata: { status: nextStatus },
  });

  return listAdminInquiries();
}
