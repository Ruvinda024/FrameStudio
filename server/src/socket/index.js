import { Server as SocketIOServer } from 'socket.io';
import { query } from '../config/db.js';
import { env } from '../config/env.js';
import { COOKIE_NAMES, verifyAccessToken } from '../utils/tokens.js';

let ioInstance = null;

function parseCookies(cookieHeader = '') {
  return cookieHeader.split(';').reduce((acc, part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return acc;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) acc[key] = decodeURIComponent(val);
    return acc;
  }, {});
}

export function initSocketIO(httpServer) {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.clientUrl,
      credentials: true,
    },
  });

  // Authenticate every Socket.IO connection via JWT cookie or handshake token
  io.use(async (socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers?.cookie || '');
      const token = cookies[COOKIE_NAMES.access] || socket.handshake.auth?.token;

      if (!token) {
        return next(new Error('Authentication required for real-time notifications.'));
      }

      const decoded = verifyAccessToken(token);
      const rows = await query(
        `SELECT u.id, u.email, u.role, u.status, p.full_name
         FROM users u
         LEFT JOIN profiles p ON p.user_id = u.id
         WHERE u.id = ?
         LIMIT 1`,
        [Number(decoded.sub)]
      );

      if (rows.length === 0 || rows[0].status !== 'active') {
        return next(new Error('Invalid or inactive user session.'));
      }

      socket.user = {
        id: rows[0].id,
        email: rows[0].email,
        role: rows[0].role,
        fullName: rows[0].full_name,
      };
      return next();
    } catch {
      return next(new Error('Invalid or expired session token.'));
    }
  });

  io.on('connection', (socket) => {
    const { id, role } = socket.user;
    socket.join(`user:${id}`);
    socket.join(`role:${role}`);

    if (['manager', 'admin', 'super_admin'].includes(role)) {
      socket.join('room:staff');
    }

    socket.on('notifications:mark_read', async ({ notificationId } = {}, ack) => {
      try {
        if (!notificationId) return;
        await query(
          `UPDATE notifications SET is_read = TRUE, read_at = NOW() WHERE id = ? AND user_id = ?`,
          [Number(notificationId), id]
        );
        if (typeof ack === 'function') ack({ ok: true });
      } catch (err) {
        if (typeof ack === 'function') ack({ ok: false, message: err.message });
      }
    });

    socket.emit('studio:connected', {
      userId: id,
      role,
      timestamp: new Date().toISOString(),
    });
  });

  ioInstance = io;
  return io;
}

export function getIo() {
  return ioInstance;
}
