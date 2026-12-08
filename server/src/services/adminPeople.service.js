import bcrypt from 'bcrypt';
import { query, withTransaction } from '../config/db.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { logActivity } from './auth.service.js';

function paginateParams(page = 1, limit = 15) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(Math.max(1, Number(limit) || 15), 100);
  const offset = (safePage - 1) * safeLimit;
  return { safePage, safeLimit, offset };
}

// ============================================================
// Customer Directory & CRUD (Never exposes passwords/tokens)
// ============================================================

export async function listAdminCustomers({ search = '', status = 'all', verified = 'all', page = 1, limit = 15 } = {}) {
  const { safePage, safeLimit, offset } = paginateParams(page, limit);
  const conditions = ["u.role = 'customer'"];
  const params = [];

  if (status && status !== 'all') {
    conditions.push('u.status = ?');
    params.push(status);
  }
  if (verified === 'true') conditions.push('u.is_email_verified = TRUE');
  if (verified === 'false') conditions.push('u.is_email_verified = FALSE');

  if (search && search.trim()) {
    const p = `%${search.trim()}%`;
    conditions.push('(u.email LIKE ? OR pr.full_name LIKE ? OR pr.phone LIKE ?)');
    params.push(p, p, p);
  }

  const whereSql = conditions.join(' AND ');
  const [[countRow], rows] = await Promise.all([
    query(
      `SELECT COUNT(*) AS total
       FROM users u
       LEFT JOIN profiles pr ON pr.user_id = u.id
       WHERE ${whereSql}`,
      params
    ),
    query(
      `SELECT
         u.id, u.email, u.status, u.is_email_verified, u.last_login_at, u.created_at,
         pr.full_name, pr.phone, pr.city, pr.country, pr.preferred_contact,
         (SELECT COUNT(*) FROM bookings b WHERE b.user_id = u.id) AS bookings_count,
         (SELECT COALESCE(SUM(b.amount_paid), 0) FROM bookings b WHERE b.user_id = u.id) AS total_spent
       FROM users u
       LEFT JOIN profiles pr ON pr.user_id = u.id
       WHERE ${whereSql}
       ORDER BY u.created_at DESC
       LIMIT ${safeLimit} OFFSET ${offset}`,
      params
    ),
  ]);

  const total = Number(countRow?.total || 0);
  return {
    items: rows.map((r) => ({
      ...r,
      is_email_verified: Boolean(r.is_email_verified),
      bookings_count: Number(r.bookings_count || 0),
      total_spent: Number(r.total_spent || 0),
    })),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

export async function getAdminCustomerDetail(userId) {
  const rows = await query(
    `SELECT
       u.id, u.email, u.role, u.status, u.is_email_verified,
       u.google_id IS NOT NULL AS google_linked,
       u.last_login_at, u.created_at,
       pr.full_name, pr.phone, pr.avatar_url, pr.address_line1,
       pr.city, pr.country, pr.preferred_contact, pr.notes
     FROM users u
     LEFT JOIN profiles pr ON pr.user_id = u.id
     WHERE u.id = ? AND u.role = 'customer'
     LIMIT 1`,
    [Number(userId)]
  );

  if (rows.length === 0) throw new ApiError(404, 'Customer not found.');
  const customer = rows[0];

  const [bookings, payments, galleries, activities] = await Promise.all([
    query(
      `SELECT b.id, b.order_code, DATE_FORMAT(b.event_date, '%Y-%m-%d') AS event_date,
              b.total_amount, b.amount_paid, b.currency, b.payment_status, b.workflow_status, p.name AS package_name
       FROM bookings b
       INNER JOIN packages p ON p.id = b.package_id
       WHERE b.user_id = ?
       ORDER BY b.created_at DESC`,
      [customer.id]
    ),
    query(
      `SELECT id, merchant_order_id, payment_type, amount, currency, status, receipt_number, paid_at, created_at
       FROM payments WHERE user_id = ? ORDER BY created_at DESC`,
      [customer.id]
    ),
    query(
      `SELECT id, slug, title, status, review_status, DATE_FORMAT(delivery_date, '%Y-%m-%d') AS delivery_date
       FROM galleries WHERE user_id = ? ORDER BY created_at DESC`,
      [customer.id]
    ),
    query(
      `SELECT id, action, entity_type, entity_id, created_at
       FROM activity_logs WHERE actor_user_id = ? ORDER BY created_at DESC LIMIT 20`,
      [customer.id]
    ),
  ]);

  return {
    customer: {
      ...customer,
      is_email_verified: Boolean(customer.is_email_verified),
      google_linked: Boolean(customer.google_linked),
    },
    bookings: bookings.map((b) => ({
      ...b,
      total_amount: Number(b.total_amount),
      amount_paid: Number(b.amount_paid),
    })),
    payments: payments.map((p) => ({ ...p, amount: Number(p.amount) })),
    galleries,
    activities,
  };
}

export async function updateAdminCustomer(userId, updates, adminUser, req) {
  const existing = await query(`SELECT id, status FROM users WHERE id = ? AND role = 'customer' LIMIT 1`, [Number(userId)]);
  if (existing.length === 0) throw new ApiError(404, 'Customer not found.');

  await withTransaction(async (conn) => {
    if (updates.status && ['active', 'suspended'].includes(updates.status)) {
      await conn.execute(`UPDATE users SET status = ? WHERE id = ?`, [updates.status, Number(userId)]);
      if (updates.status === 'suspended') {
        await conn.execute(`UPDATE user_sessions SET revoked_at = NOW() WHERE user_id = ? AND revoked_at IS NULL`, [Number(userId)]);
      }
    }

    if (updates.fullName !== undefined) {
      await conn.execute(
        `INSERT INTO profiles (user_id, full_name, phone, city, country, preferred_contact, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           full_name = VALUES(full_name),
           phone = VALUES(phone),
           city = VALUES(city),
           country = VALUES(country),
           preferred_contact = VALUES(preferred_contact),
           notes = VALUES(notes)`,
        [
          Number(userId),
          updates.fullName.trim(),
          updates.phone || null,
          updates.city || null,
          updates.country || 'Sri Lanka',
          updates.preferredContact || 'email',
          updates.notes || null,
        ]
      );
    }
  });

  await logActivity({
    actorUserId: adminUser.id,
    action: 'admin.customer_updated',
    entityType: 'user',
    entityId: userId,
    req,
    metadata: { status: updates.status },
  });

  return getAdminCustomerDetail(userId);
}

// ============================================================
// Photographer Management & Performance
// ============================================================

export async function listAdminPhotographersFull() {
  const rows = await query(
    `SELECT
       ph.*,
       u.email AS account_email, u.status AS account_status, u.role AS account_role,
       COUNT(DISTINCT b.id) AS assigned_events,
       COUNT(DISTINCT CASE WHEN b.workflow_status IN ('event_completed','gallery_delivered') THEN b.id END) AS completed_events,
       COUNT(DISTINCT g.id) AS galleries_count,
       COUNT(DISTINCT gm.id) AS uploaded_assets
     FROM photographers ph
     LEFT JOIN users u ON u.id = ph.user_id
     LEFT JOIN bookings b ON b.photographer_id = ph.id AND b.workflow_status <> 'cancelled'
     LEFT JOIN galleries g ON g.photographer_id = ph.id
     LEFT JOIN gallery_media gm ON gm.gallery_id = g.id
     GROUP BY ph.id, u.email, u.status, u.role
     ORDER BY ph.display_order ASC, ph.id ASC`
  );

  return rows.map((r) => ({
    ...r,
    is_featured: Boolean(r.is_featured),
    is_active: Boolean(r.is_active),
    assigned_events: Number(r.assigned_events || 0),
    completed_events: Number(r.completed_events || 0),
    galleries_count: Number(r.galleries_count || 0),
    uploaded_assets: Number(r.uploaded_assets || 0),
  }));
}

export async function createAdminPhotographer(payload, adminUser, req) {
  const slug =
    payload.slug?.trim() ||
    payload.displayName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

  const dupSlug = await query(`SELECT id FROM photographers WHERE slug = ? LIMIT 1`, [slug]);
  if (dupSlug.length > 0) throw new ApiError(409, 'A photographer with this slug already exists.');

  let linkedUserId = null;
  if (payload.accountEmail && payload.accountPassword) {
    const email = payload.accountEmail.trim().toLowerCase();
    const existingEmail = await query(`SELECT id FROM users WHERE email = ? LIMIT 1`, [email]);
    if (existingEmail.length > 0) {
      throw new ApiError(409, 'An account with this email already exists.');
    }
    const hash = await bcrypt.hash(payload.accountPassword, env.auth.bcryptRounds);
    linkedUserId = await withTransaction(async (conn) => {
      const [uRes] = await conn.execute(
        `INSERT INTO users (email, password_hash, role, is_email_verified, status, terms_accepted_at)
         VALUES (?, ?, 'photographer', TRUE, 'active', NOW())`,
        [email, hash]
      );
      await conn.execute(
        `INSERT INTO profiles (user_id, full_name, phone) VALUES (?, ?, ?)`,
        [uRes.insertId, payload.displayName.trim(), payload.phone || null]
      );
      return uRes.insertId;
    });
  }

  const ins = await query(
    `INSERT INTO photographers
       (user_id, slug, display_name, title, specialty, bio, years_experience,
        portrait_url, instagram_handle, awards_summary, is_featured, is_active, display_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      linkedUserId,
      slug,
      payload.displayName.trim(),
      payload.title.trim(),
      payload.specialty || 'photography',
      payload.bio.trim(),
      Number(payload.yearsExperience || 3),
      payload.portraitUrl || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=900&q=85',
      payload.instagramHandle || null,
      payload.awardsSummary || null,
      payload.isFeatured ? 1 : 0,
      payload.isActive === false ? 0 : 1,
      Number(payload.displayOrder || 10),
    ]
  );

  await logActivity({
    actorUserId: adminUser.id,
    action: 'admin.photographer_created',
    entityType: 'photographer',
    entityId: ins.insertId,
    req,
  });

  return listAdminPhotographersFull();
}

export async function updateAdminPhotographer(photographerId, payload, adminUser, req) {
  const rows = await query(`SELECT * FROM photographers WHERE id = ? LIMIT 1`, [Number(photographerId)]);
  if (rows.length === 0) throw new ApiError(404, 'Photographer not found.');
  const ph = rows[0];

  await withTransaction(async (conn) => {
    await conn.execute(
      `UPDATE photographers
       SET display_name = ?, title = ?, specialty = ?, bio = ?, years_experience = ?,
           portrait_url = ?, instagram_handle = ?, awards_summary = ?,
           is_featured = ?, is_active = ?
       WHERE id = ?`,
      [
        payload.displayName?.trim() || ph.display_name,
        payload.title?.trim() || ph.title,
        payload.specialty || ph.specialty,
        payload.bio?.trim() || ph.bio,
        payload.yearsExperience !== undefined ? Number(payload.yearsExperience) : ph.years_experience,
        payload.portraitUrl || ph.portrait_url,
        payload.instagramHandle !== undefined ? payload.instagramHandle : ph.instagram_handle,
        payload.awardsSummary !== undefined ? payload.awardsSummary : ph.awards_summary,
        payload.isFeatured !== undefined ? (payload.isFeatured ? 1 : 0) : ph.is_featured,
        payload.isActive !== undefined ? (payload.isActive ? 1 : 0) : ph.is_active,
        ph.id,
      ]
    );

    if (ph.user_id && payload.isActive !== undefined) {
      await conn.execute(
        `UPDATE users SET status = ? WHERE id = ?`,
        [payload.isActive ? 'active' : 'suspended', ph.user_id]
      );
    }
  });

  await logActivity({
    actorUserId: adminUser.id,
    action: 'admin.photographer_updated',
    entityType: 'photographer',
    entityId: ph.id,
    req,
  });

  return listAdminPhotographersFull();
}

// ============================================================
// Staff & Granular Role Management (Super Admin)
// ============================================================

export async function listStaffAccounts() {
  return query(
    `SELECT u.id, u.email, u.role, u.status, u.last_login_at, u.created_at, pr.full_name
     FROM users u
     LEFT JOIN profiles pr ON pr.user_id = u.id
     ORDER BY FIELD(u.role, 'super_admin', 'admin', 'manager', 'photographer', 'customer'), u.created_at DESC
     LIMIT 100`
  );
}

export async function updateUserRole(targetUserId, newRole, actorUser, req) {
  const allowed = ['customer', 'photographer', 'manager', 'admin', 'super_admin'];
  if (!allowed.includes(newRole)) throw new ApiError(422, 'Invalid role specified.');

  if (Number(targetUserId) === Number(actorUser.id)) {
    throw new ApiError(400, 'You cannot change your own role.');
  }

  // Only super_admin may grant or revoke admin / super_admin privileges
  const rows = await query(`SELECT id, role FROM users WHERE id = ? LIMIT 1`, [Number(targetUserId)]);
  if (rows.length === 0) throw new ApiError(404, 'User not found.');

  if (
    (['admin', 'super_admin'].includes(newRole) || ['admin', 'super_admin'].includes(rows[0].role)) &&
    actorUser.role !== 'super_admin'
  ) {
    throw new ApiError(403, 'Only Super Admin can assign or modify Admin / Super Admin roles.');
  }

  await query(`UPDATE users SET role = ? WHERE id = ?`, [newRole, Number(targetUserId)]);
  await logActivity({
    actorUserId: actorUser.id,
    action: 'admin.role_changed',
    entityType: 'user',
    entityId: targetUserId,
    req,
    metadata: { fromRole: rows[0].role, toRole: newRole },
  });

  return listStaffAccounts();
}
