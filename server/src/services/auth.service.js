import bcrypt from 'bcrypt';
import { OAuth2Client } from 'google-auth-library';
import { query, withTransaction } from '../config/db.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import {
  generateOpaqueToken,
  sha256,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/tokens.js';
import {
  sendAdminAlertEmails,
  sendPasswordResetConfirmedEmail,
  sendPasswordResetEmail,
  sendVerificationEmail,
  sendWelcomeEmail,
} from './mail.service.js';
import { emitAdminNotification } from './notification.service.js';

const googleClient = env.google.isConfigured ? new OAuth2Client(env.google.clientId) : null;

function mapSafeUser(row) {
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    isEmailVerified: Boolean(row.is_email_verified),
    googleLinked: Boolean(row.google_id),
    hasPassword: Boolean(row.has_password),
    fullName: row.full_name || '',
    phone: row.phone || '',
    avatarUrl: row.avatar_url || null,
    lastLoginAt: row.last_login_at || null,
    createdAt: row.created_at || null,
  };
}

export async function fetchSafeUserById(userId) {
  const rows = await query(
    `SELECT
       u.id, u.email, u.role, u.status, u.is_email_verified,
       u.google_id, u.password_hash IS NOT NULL AS has_password,
       u.last_login_at, u.created_at,
       p.full_name, p.phone, p.avatar_url
     FROM users u
     LEFT JOIN profiles p ON p.user_id = u.id
     WHERE u.id = ?
     LIMIT 1`,
    [userId]
  );

  if (rows.length === 0) return null;
  return mapSafeUser(rows[0]);
}

export async function logActivity({ actorUserId = null, action, entityType, entityId = null, req = null, metadata = null }) {
  try {
    await query(
      `INSERT INTO activity_logs
         (actor_user_id, action, entity_type, entity_id, ip_address, user_agent, metadata)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        actorUserId,
        action,
        entityType,
        entityId ? String(entityId) : null,
        req?.ip || null,
        req?.get?.('user-agent')?.slice(0, 250) || null,
        metadata ? JSON.stringify(metadata) : null,
      ]
    );
  } catch (err) {
    console.warn('[audit] Failed to record activity log:', err.message);
  }
}

async function createSessionForUser(user, { rememberMe = false, req = null } = {}) {
  const days = rememberMe ? env.auth.refreshDaysRememberMe : env.auth.refreshDaysDefault;
  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  const placeholderHash = generateOpaqueToken(32);

  const insertResult = await query(
    `INSERT INTO user_sessions (user_id, token_hash, remember_me, user_agent, ip_address, expires_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      user.id,
      placeholderHash,
      rememberMe ? 1 : 0,
      req?.get?.('user-agent')?.slice(0, 250) || null,
      req?.ip || null,
      expiresAt,
    ]
  );

  const sessionId = insertResult.insertId;
  const refreshToken = signRefreshToken(user.id, sessionId, rememberMe);
  await query(`UPDATE user_sessions SET token_hash = ? WHERE id = ?`, [sha256(refreshToken), sessionId]);

  const accessToken = signAccessToken(user);
  return { accessToken, refreshToken, sessionId };
}

export function getAuthConfigStatus() {
  return {
    googleOAuthConfigured: env.google.isConfigured,
    googleClientId: env.google.isConfigured ? env.google.clientId : null,
    smtpConfigured: env.smtp.isConfigured,
    cloudinaryConfigured: env.cloudinary.isConfigured,
  };
}

export async function registerCustomer({ fullName, email, phone, password, acceptTerms }, req) {
  if (!acceptTerms) {
    throw new ApiError(422, 'You must accept the Terms and Conditions to create an account.');
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = await query(`SELECT id FROM users WHERE email = ? LIMIT 1`, [normalizedEmail]);
  if (existing.length > 0) {
    throw new ApiError(409, 'An account with this email address already exists. Please sign in instead.');
  }

  const passwordHash = await bcrypt.hash(password, env.auth.bcryptRounds);
  const rawVerifyToken = generateOpaqueToken(32);
  const verifyTokenHash = sha256(rawVerifyToken);
  const verifyExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  const userId = await withTransaction(async (conn) => {
    const [userRes] = await conn.execute(
      `INSERT INTO users
         (email, password_hash, role, is_email_verified, email_verification_token, email_verification_expires_at, email_verification_sent_at, status, terms_accepted_at, last_login_at)
       VALUES (?, ?, 'customer', FALSE, ?, ?, NOW(), 'active', NOW(), NOW())`,
      [normalizedEmail, passwordHash, verifyTokenHash, verifyExpiresAt]
    );

    const newUserId = userRes.insertId;

    await conn.execute(
      `INSERT INTO profiles (user_id, full_name, phone)
       VALUES (?, ?, ?)`,
      [newUserId, fullName.trim(), phone ? phone.trim() : null]
    );

    return newUserId;
  });

  const user = await fetchSafeUserById(userId);
  const session = await createSessionForUser(user, { rememberMe: false, req });
  const emailDelivery = await sendVerificationEmail({
    to: normalizedEmail,
    fullName: fullName.trim(),
    token: rawVerifyToken,
    userId: user.id,
  });

  await Promise.all([
    sendWelcomeEmail({ to: normalizedEmail, fullName: fullName.trim(), userId: user.id }),
    emitAdminNotification({
      type: 'new_customer_registration',
      title: 'New Customer Registered',
      message: `${fullName.trim()} (${normalizedEmail}) created an account.`,
      actionUrl: '/admin/customers',
    }),
    sendAdminAlertEmails({
      alertTitle: 'New Customer Account Registered',
      alertBody: `Customer <strong>${fullName.trim()}</strong> (${normalizedEmail}) registered on FrameStudio.`,
      ctaPath: '/admin/customers',
      idempotencyPrefix: `admin-reg-${user.id}`,
    }),
  ]);

  await logActivity({
    actorUserId: user.id,
    action: 'auth.register',
    entityType: 'user',
    entityId: user.id,
    req,
    metadata: { emailSent: emailDelivery.sent },
  });

  return {
    user,
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
    rememberMe: false,
    emailDelivery,
  };
}

export async function loginWithPassword({ email, password, rememberMe = false }, req) {
  const normalizedEmail = email.trim().toLowerCase();
  const rows = await query(
    `SELECT
       u.id, u.email, u.password_hash, u.google_id, u.role, u.status, u.is_email_verified
     FROM users u
     WHERE u.email = ?
     LIMIT 1`,
    [normalizedEmail]
  );

  if (rows.length === 0) {
    throw new ApiError(401, 'Invalid email address or password.');
  }

  const record = rows[0];
  if (record.status !== 'active') {
    throw new ApiError(403, 'This account is suspended or deactivated. Please contact studio support.');
  }

  if (!record.password_hash) {
    throw new ApiError(
      400,
      'This account uses Google Sign-In. Please sign in with Google or set a password via Forgot Password.'
    );
  }

  const isMatch = await bcrypt.compare(password, record.password_hash);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email address or password.');
  }

  await query(`UPDATE users SET last_login_at = NOW() WHERE id = ?`, [record.id]);
  const user = await fetchSafeUserById(record.id);
  const session = await createSessionForUser(user, { rememberMe: Boolean(rememberMe), req });

  await logActivity({
    actorUserId: user.id,
    action: 'auth.login',
    entityType: 'user',
    entityId: user.id,
    req,
    metadata: { method: 'password', rememberMe: Boolean(rememberMe) },
  });

  return {
    user,
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
    rememberMe: Boolean(rememberMe),
  };
}

export async function loginWithGoogle({ credential, rememberMe = true }, req) {
  if (!env.google.isConfigured || !googleClient) {
    throw new ApiError(
      503,
      'Google OAuth is not configured on the server. Add GOOGLE_CLIENT_ID to server/.env and VITE_GOOGLE_CLIENT_ID to client/.env.'
    );
  }

  let ticket;
  try {
    ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: env.google.clientId,
    });
  } catch {
    throw new ApiError(401, 'Google authentication token could not be verified.');
  }

  const payload = ticket.getPayload();
  if (!payload || !payload.sub || !payload.email) {
    throw new ApiError(401, 'Incomplete profile payload returned by Google.');
  }

  if (payload.email_verified !== true) {
    throw new ApiError(403, 'Your Google email address is not verified.');
  }

  const googleId = payload.sub;
  const email = payload.email.trim().toLowerCase();
  const fullName = payload.name?.trim() || email.split('@')[0];
  const picture = payload.picture || null;

  const existingByGoogle = await query(
    `SELECT id, status FROM users WHERE google_id = ? LIMIT 1`,
    [googleId]
  );

  let userId;
  let action = 'auth.google_login';

  if (existingByGoogle.length > 0) {
    if (existingByGoogle[0].status !== 'active') {
      throw new ApiError(403, 'This account is suspended or deactivated.');
    }
    userId = existingByGoogle[0].id;
    await query(`UPDATE users SET last_login_at = NOW(), is_email_verified = TRUE WHERE id = ?`, [userId]);
  } else {
    const existingByEmail = await query(
      `SELECT id, status, google_id FROM users WHERE email = ? LIMIT 1`,
      [email]
    );

    if (existingByEmail.length > 0) {
      if (existingByEmail[0].status !== 'active') {
        throw new ApiError(403, 'This account is suspended or deactivated.');
      }
      userId = existingByEmail[0].id;
      await withTransaction(async (conn) => {
        await conn.execute(
          `UPDATE users
           SET google_id = ?, is_email_verified = TRUE, email_verification_token = NULL, email_verification_expires_at = NULL, last_login_at = NOW()
           WHERE id = ?`,
          [googleId, userId]
        );
        await conn.execute(
          `UPDATE profiles
           SET avatar_url = COALESCE(avatar_url, ?)
           WHERE user_id = ?`,
          [picture, userId]
        );
      });
      action = 'auth.google_linked';
    } else {
      userId = await withTransaction(async (conn) => {
        const [userRes] = await conn.execute(
          `INSERT INTO users
             (email, google_id, role, is_email_verified, status, terms_accepted_at, last_login_at)
           VALUES (?, ?, 'customer', TRUE, 'active', NOW(), NOW())`,
          [email, googleId]
        );
        const newId = userRes.insertId;
        await conn.execute(
          `INSERT INTO profiles (user_id, full_name, avatar_url)
           VALUES (?, ?, ?)`,
          [newId, fullName, picture]
        );
        return newId;
      });
      action = 'auth.google_register';
    }
  }

  const user = await fetchSafeUserById(userId);
  const session = await createSessionForUser(user, { rememberMe: Boolean(rememberMe), req });

  if (action === 'auth.google_register') {
    await Promise.all([
      sendWelcomeEmail({ to: user.email, fullName: user.fullName, userId: user.id }),
      emitAdminNotification({
        type: 'new_customer_registration',
        title: 'New Google Customer Registered',
        message: `${user.fullName || user.email} signed up via Google OAuth.`,
        actionUrl: '/admin/customers',
      }),
      sendAdminAlertEmails({
        alertTitle: 'New Google OAuth Customer',
        alertBody: `Customer <strong>${user.fullName || user.email}</strong> (${user.email}) signed up using verified Google OAuth.`,
        ctaPath: '/admin/customers',
        idempotencyPrefix: `admin-reg-${user.id}`,
      }),
    ]);
  }

  await logActivity({
    actorUserId: user.id,
    action,
    entityType: 'user',
    entityId: user.id,
    req,
  });

  return {
    user,
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
    rememberMe: Boolean(rememberMe),
  };
}

export async function refreshSession(refreshToken, req) {
  if (!refreshToken) {
    throw new ApiError(401, 'No active session token provided.');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch {
    throw new ApiError(401, 'Session expired. Please sign in again.');
  }

  const tokenHash = sha256(refreshToken);
  const rows = await query(
    `SELECT id, user_id, remember_me, expires_at, revoked_at
     FROM user_sessions
     WHERE id = ? AND token_hash = ?
     LIMIT 1`,
    [Number(decoded.sid), tokenHash]
  );

  if (rows.length === 0) {
    throw new ApiError(401, 'Session is invalid or has been revoked.');
  }

  const sessionRow = rows[0];
  if (sessionRow.revoked_at || new Date(sessionRow.expires_at) < new Date()) {
    throw new ApiError(401, 'Session has expired. Please sign in again.');
  }

  const user = await fetchSafeUserById(sessionRow.user_id);
  if (!user) {
    throw new ApiError(401, 'Account not found.');
  }

  // Rotate refresh token on the same session record
  const rememberMe = Boolean(sessionRow.remember_me);
  const nextRefreshToken = signRefreshToken(user.id, sessionRow.id, rememberMe);
  const nextDays = rememberMe ? env.auth.refreshDaysRememberMe : env.auth.refreshDaysDefault;
  const nextExpires = new Date(Date.now() + nextDays * 24 * 60 * 60 * 1000);

  await query(
    `UPDATE user_sessions SET token_hash = ?, expires_at = ? WHERE id = ?`,
    [sha256(nextRefreshToken), nextExpires, sessionRow.id]
  );

  const accessToken = signAccessToken(user);

  return {
    user,
    accessToken,
    refreshToken: nextRefreshToken,
    rememberMe,
  };
}

export async function logoutSession(refreshToken, actorUserId = null, req = null) {
  if (refreshToken) {
    await query(
      `UPDATE user_sessions SET revoked_at = NOW() WHERE token_hash = ? AND revoked_at IS NULL`,
      [sha256(refreshToken)]
    );
  }

  if (actorUserId) {
    await logActivity({
      actorUserId,
      action: 'auth.logout',
      entityType: 'user',
      entityId: actorUserId,
      req,
    });
  }
}

export async function verifyEmailToken(rawToken, req = null) {
  const tokenHash = sha256(rawToken.trim());
  const rows = await query(
    `SELECT id, email, is_email_verified, email_verification_expires_at
     FROM users
     WHERE email_verification_token = ?
     LIMIT 1`,
    [tokenHash]
  );

  if (rows.length === 0) {
    throw new ApiError(
      400,
      'This verification link is invalid or has already been used. If you already verified, you may sign in directly.'
    );
  }

  const user = rows[0];
  if (user.is_email_verified) {
    await query(
      `UPDATE users SET email_verification_token = NULL, email_verification_expires_at = NULL WHERE id = ?`,
      [user.id]
    );
    return { alreadyVerified: true, email: user.email };
  }

  if (!user.email_verification_expires_at || new Date(user.email_verification_expires_at) < new Date()) {
    throw new ApiError(400, 'This verification link has expired. Please request a fresh verification email.');
  }

  await query(
    `UPDATE users
     SET is_email_verified = TRUE,
         email_verification_token = NULL,
         email_verification_expires_at = NULL
     WHERE id = ?`,
    [user.id]
  );

  await logActivity({
    actorUserId: user.id,
    action: 'auth.email_verified',
    entityType: 'user',
    entityId: user.id,
    req,
  });

  return { verified: true, email: user.email };
}

export async function resendVerificationEmail({ userId = null, email = null }, req = null) {
  let rows = [];
  if (userId) {
    rows = await query(
      `SELECT u.id, u.email, u.is_email_verified, u.email_verification_sent_at, p.full_name
       FROM users u
       LEFT JOIN profiles p ON p.user_id = u.id
       WHERE u.id = ? AND u.status = 'active'
       LIMIT 1`,
      [userId]
    );
  } else if (email) {
    rows = await query(
      `SELECT u.id, u.email, u.is_email_verified, u.email_verification_sent_at, p.full_name
       FROM users u
       LEFT JOIN profiles p ON p.user_id = u.id
       WHERE u.email = ? AND u.status = 'active'
       LIMIT 1`,
      [email.trim().toLowerCase()]
    );
  }

  if (rows.length === 0) {
    return {
      accepted: true,
      emailDelivery: { sent: false, configured: env.smtp.isConfigured, reason: 'If an unverified account exists, a verification email has been queued.' },
    };
  }

  const user = rows[0];
  if (user.is_email_verified) {
    throw new ApiError(400, 'Your email address is already verified.');
  }

  if (user.email_verification_sent_at) {
    const elapsedMs = Date.now() - new Date(user.email_verification_sent_at).getTime();
    if (elapsedMs < 60 * 1000) {
      const waitSec = Math.ceil((60 * 1000 - elapsedMs) / 1000);
      throw new ApiError(429, `Please wait ${waitSec} seconds before requesting another verification email.`);
    }
  }

  const rawToken = generateOpaqueToken(32);
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  await query(
    `UPDATE users
     SET email_verification_token = ?, email_verification_expires_at = ?, email_verification_sent_at = NOW()
     WHERE id = ?`,
    [sha256(rawToken), expiresAt, user.id]
  );

  const emailDelivery = await sendVerificationEmail({
    to: user.email,
    fullName: user.full_name || 'Client',
    token: rawToken,
    userId: user.id,
  });

  await logActivity({
    actorUserId: user.id,
    action: 'auth.resend_verification',
    entityType: 'user',
    entityId: user.id,
    req,
    metadata: { emailSent: emailDelivery.sent },
  });

  return { accepted: true, emailDelivery };
}

export async function requestPasswordReset(email, req = null) {
  const normalizedEmail = email.trim().toLowerCase();
  const rows = await query(
    `SELECT u.id, u.email, u.status, p.full_name
     FROM users u
     LEFT JOIN profiles p ON p.user_id = u.id
     WHERE u.email = ?
     LIMIT 1`,
    [normalizedEmail]
  );

  if (rows.length > 0 && rows[0].status === 'active') {
    const user = rows[0];
    const rawToken = generateOpaqueToken(32);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    await query(
      `UPDATE users SET password_reset_token = ?, password_reset_expires_at = ? WHERE id = ?`,
      [sha256(rawToken), expiresAt, user.id]
    );

    const delivery = await sendPasswordResetEmail({
      to: user.email,
      fullName: user.full_name,
      token: rawToken,
      userId: user.id,
    });

    await logActivity({
      actorUserId: user.id,
      action: 'auth.password_reset_requested',
      entityType: 'user',
      entityId: user.id,
      req,
      metadata: { emailSent: delivery.sent },
    });
  }

  return {
    smtpConfigured: env.smtp.isConfigured,
    message: env.smtp.isConfigured
      ? 'If an active account matches that email, a single-use password reset link has been sent.'
      : 'Reset token generated, but SMTP email delivery is not configured in server/.env. Configure SMTP credentials to send reset emails.',
  };
}

export async function resetPasswordWithToken({ token, password }, req = null) {
  const tokenHash = sha256(token.trim());
  const rows = await query(
    `SELECT u.id, u.email, u.password_reset_expires_at, u.status, p.full_name
     FROM users u
     LEFT JOIN profiles p ON p.user_id = u.id
     WHERE u.password_reset_token = ?
     LIMIT 1`,
    [tokenHash]
  );

  if (rows.length === 0) {
    throw new ApiError(400, 'This password reset link is invalid or has already been used.');
  }

  const user = rows[0];
  if (user.status !== 'active') {
    throw new ApiError(403, 'This account is inactive.');
  }

  if (!user.password_reset_expires_at || new Date(user.password_reset_expires_at) < new Date()) {
    throw new ApiError(400, 'This password reset link has expired. Please request a new one.');
  }

  const nextHash = await bcrypt.hash(password, env.auth.bcryptRounds);

  await withTransaction(async (conn) => {
    await conn.execute(
      `UPDATE users
       SET password_hash = ?,
           password_reset_token = NULL,
           password_reset_expires_at = NULL
       WHERE id = ?`,
      [nextHash, user.id]
    );

    await conn.execute(
      `UPDATE user_sessions SET revoked_at = NOW() WHERE user_id = ? AND revoked_at IS NULL`,
      [user.id]
    );
  });

  await Promise.all([
    sendPasswordResetConfirmedEmail({
      to: user.email,
      fullName: user.full_name || 'Client',
      userId: user.id,
    }),
    logActivity({
      actorUserId: user.id,
      action: 'auth.password_reset_completed',
      entityType: 'user',
      entityId: user.id,
      req,
    }),
  ]);

  return { reset: true };
}
