import { query } from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';
import { COOKIE_NAMES, verifyAccessToken } from '../utils/tokens.js';

export const ROLES = {
  CUSTOMER: 'customer',
  PHOTOGRAPHER: 'photographer',
  MANAGER: 'manager',
  ADMIN: 'admin',
  SUPER_ADMIN: 'super_admin',
};

export const ADMIN_STAFF_ROLES = [ROLES.MANAGER, ROLES.ADMIN, ROLES.SUPER_ADMIN];
export const ADMIN_FULL_ROLES = [ROLES.ADMIN, ROLES.SUPER_ADMIN];

export function isStaffRole(role) {
  return ADMIN_STAFF_ROLES.includes(String(role || '').toLowerCase());
}

export function isAdminRole(role) {
  return ADMIN_FULL_ROLES.includes(String(role || '').toLowerCase());
}

function extractAccessToken(req) {
  const cookieToken = req.cookies?.[COOKIE_NAMES.access];
  if (cookieToken) return cookieToken;

  const authHeader = req.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export async function requireAuth(req, _res, next) {
  try {
    const token = extractAccessToken(req);
    if (!token) {
      return next(new ApiError(401, 'Authentication required. Please sign in to continue.'));
    }

    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch {
      return next(new ApiError(401, 'Your session has expired or is invalid. Please sign in again.'));
    }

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
      [Number(decoded.sub)]
    );

    if (rows.length === 0) {
      return next(new ApiError(401, 'Account no longer exists.'));
    }

    const user = rows[0];
    if (user.status !== 'active') {
      return next(new ApiError(403, 'Your account is currently suspended or inactive.'));
    }

    req.user = {
      id: user.id,
      email: user.email,
      role: user.role,
      isEmailVerified: Boolean(user.is_email_verified),
      googleLinked: Boolean(user.google_id),
      hasPassword: Boolean(user.has_password),
      fullName: user.full_name,
      phone: user.phone,
      avatarUrl: user.avatar_url,
      lastLoginAt: user.last_login_at,
      createdAt: user.created_at,
    };

    return next();
  } catch (error) {
    return next(error);
  }
}

export function requireRole(...allowedRoles) {
  const normalized = allowedRoles.map((r) => String(r).toLowerCase());
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required.'));
    }
    if (!normalized.includes(String(req.user.role).toLowerCase())) {
      return next(
        new ApiError(403, 'You do not have permission to access this resource.')
      );
    }
    return next();
  };
}
