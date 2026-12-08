import bcrypt from 'bcrypt';
import { query } from '../config/db.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { storeAvatarFile } from '../middleware/upload.js';
import { logActivity } from './auth.service.js';

export async function getFullProfile(userId) {
  const rows = await query(
    `SELECT
       u.id, u.email, u.role, u.is_email_verified,
       u.google_id IS NOT NULL AS google_linked,
       u.password_hash IS NOT NULL AS has_password,
       u.last_login_at, u.created_at,
       p.full_name, p.phone, p.avatar_url, p.address_line1,
       p.city, p.country, p.preferred_contact, p.notes
     FROM users u
     LEFT JOIN profiles p ON p.user_id = u.id
     WHERE u.id = ?
     LIMIT 1`,
    [userId]
  );

  if (rows.length === 0) {
    throw new ApiError(404, 'Profile not found.');
  }

  const row = rows[0];
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    isEmailVerified: Boolean(row.is_email_verified),
    googleLinked: Boolean(row.google_linked),
    hasPassword: Boolean(row.has_password),
    lastLoginAt: row.last_login_at,
    createdAt: row.created_at,
    fullName: row.full_name || '',
    phone: row.phone || '',
    avatarUrl: row.avatar_url || null,
    addressLine1: row.address_line1 || '',
    city: row.city || '',
    country: row.country || 'Sri Lanka',
    preferredContact: row.preferred_contact || 'email',
    notes: row.notes || '',
  };
}

export async function updateProfileDetails(
  userId,
  { fullName, phone, addressLine1, city, country, preferredContact, notes },
  req
) {
  await query(
    `INSERT INTO profiles (user_id, full_name, phone, address_line1, city, country, preferred_contact, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       full_name = VALUES(full_name),
       phone = VALUES(phone),
       address_line1 = VALUES(address_line1),
       city = VALUES(city),
       country = VALUES(country),
       preferred_contact = VALUES(preferred_contact),
       notes = VALUES(notes)`,
    [
      userId,
      fullName.trim(),
      phone ? phone.trim() : null,
      addressLine1 ? addressLine1.trim() : null,
      city ? city.trim() : null,
      country ? country.trim() : 'Sri Lanka',
      preferredContact || 'email',
      notes ? notes.trim() : null,
    ]
  );

  await logActivity({
    actorUserId: userId,
    action: 'profile.updated',
    entityType: 'profile',
    entityId: userId,
    req,
  });

  return getFullProfile(userId);
}

export async function updateProfileAvatar(userId, file, req) {
  const stored = await storeAvatarFile(file, userId);

  await query(
    `UPDATE profiles SET avatar_url = ? WHERE user_id = ?`,
    [stored.url, userId]
  );

  await logActivity({
    actorUserId: userId,
    action: 'profile.avatar_updated',
    entityType: 'profile',
    entityId: userId,
    req,
    metadata: { provider: stored.provider },
  });

  return {
    avatarUrl: stored.url,
    provider: stored.provider,
    profile: await getFullProfile(userId),
  };
}

export async function changeUserPassword(userId, { currentPassword, newPassword }, req) {
  const rows = await query(
    `SELECT id, password_hash FROM users WHERE id = ? LIMIT 1`,
    [userId]
  );

  if (rows.length === 0) {
    throw new ApiError(404, 'Account not found.');
  }

  const user = rows[0];
  if (user.password_hash) {
    if (!currentPassword) {
      throw new ApiError(422, 'Current password is required.');
    }
    const matches = await bcrypt.compare(currentPassword, user.password_hash);
    if (!matches) {
      throw new ApiError(401, 'Current password is incorrect.');
    }
  }

  const nextHash = await bcrypt.hash(newPassword, env.auth.bcryptRounds);
  await query(`UPDATE users SET password_hash = ? WHERE id = ?`, [nextHash, userId]);

  await logActivity({
    actorUserId: userId,
    action: 'profile.password_changed',
    entityType: 'user',
    entityId: userId,
    req,
  });

  return { updated: true };
}
