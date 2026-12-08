import { query } from '../config/db.js';
import { getIo } from '../socket/index.js';

export async function getNotificationPreferences(userId) {
  await query(
    `INSERT IGNORE INTO notification_preferences (user_id) VALUES (?)`,
    [userId]
  );

  const rows = await query(
    `SELECT
       email_enabled, realtime_enabled, booking_updates, booking_reminders,
       gallery_updates, expiration_reminders, marketing_emails, promotional_offers
     FROM notification_preferences
     WHERE user_id = ?
     LIMIT 1`,
    [userId]
  );

  const r = rows[0] || {};
  return {
    emailEnabled: Boolean(r.email_enabled ?? true),
    realtimeEnabled: Boolean(r.realtime_enabled ?? true),
    bookingUpdates: Boolean(r.booking_updates ?? true),
    bookingReminders: Boolean(r.booking_reminders ?? true),
    galleryUpdates: Boolean(r.gallery_updates ?? true),
    expirationReminders: Boolean(r.expiration_reminders ?? true),
    marketingEmails: Boolean(r.marketing_emails ?? true),
    promotionalOffers: Boolean(r.promotional_offers ?? true),
  };
}

export async function updateNotificationPreferences(userId, prefs) {
  const current = await getNotificationPreferences(userId);
  const merged = {
    emailEnabled: prefs.emailEnabled !== undefined ? Boolean(prefs.emailEnabled) : current.emailEnabled,
    realtimeEnabled: prefs.realtimeEnabled !== undefined ? Boolean(prefs.realtimeEnabled) : current.realtimeEnabled,
    bookingUpdates: prefs.bookingUpdates !== undefined ? Boolean(prefs.bookingUpdates) : current.bookingUpdates,
    bookingReminders: prefs.bookingReminders !== undefined ? Boolean(prefs.bookingReminders) : current.bookingReminders,
    galleryUpdates: prefs.galleryUpdates !== undefined ? Boolean(prefs.galleryUpdates) : current.galleryUpdates,
    expirationReminders:
      prefs.expirationReminders !== undefined ? Boolean(prefs.expirationReminders) : current.expirationReminders,
    marketingEmails: prefs.marketingEmails !== undefined ? Boolean(prefs.marketingEmails) : current.marketingEmails,
    promotionalOffers:
      prefs.promotionalOffers !== undefined ? Boolean(prefs.promotionalOffers) : current.promotionalOffers,
  };

  await query(
    `INSERT INTO notification_preferences
       (user_id, email_enabled, realtime_enabled, booking_updates, booking_reminders,
        gallery_updates, expiration_reminders, marketing_emails, promotional_offers)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       email_enabled = VALUES(email_enabled),
       realtime_enabled = VALUES(realtime_enabled),
       booking_updates = VALUES(booking_updates),
       booking_reminders = VALUES(booking_reminders),
       gallery_updates = VALUES(gallery_updates),
       expiration_reminders = VALUES(expiration_reminders),
       marketing_emails = VALUES(marketing_emails),
       promotional_offers = VALUES(promotional_offers)`,
    [
      userId,
      merged.emailEnabled ? 1 : 0,
      merged.realtimeEnabled ? 1 : 0,
      merged.bookingUpdates ? 1 : 0,
      merged.bookingReminders ? 1 : 0,
      merged.galleryUpdates ? 1 : 0,
      merged.expirationReminders ? 1 : 0,
      merged.marketingEmails ? 1 : 0,
      merged.promotionalOffers ? 1 : 0,
    ]
  );

  return getNotificationPreferences(userId);
}

/**
 * Persist notification in MySQL, record delivery log, and broadcast over Socket.IO.
 */
export async function emitUserNotification({
  userId,
  type,
  title,
  message,
  actionUrl = null,
  category = 'general',
}) {
  if (!userId) return null;

  const prefs = await getNotificationPreferences(userId);
  if (category === 'booking' && !prefs.bookingUpdates) return null;
  if (category === 'gallery' && !prefs.galleryUpdates) return null;
  if (category === 'expiration' && !prefs.expirationReminders) return null;

  const res = await query(
    `INSERT INTO notifications (user_id, type, title, message, action_url)
     VALUES (?, ?, ?, ?, ?)`,
    [userId, type, title, message, actionUrl]
  );

  const notification = {
    id: res.insertId,
    userId,
    type,
    title,
    message,
    actionUrl,
    isRead: false,
    createdAt: new Date().toISOString(),
  };

  await query(
    `INSERT INTO notification_delivery_logs (notification_id, user_id, channel, delivery_status)
     VALUES (?, ?, 'in_app', 'delivered')`,
    [res.insertId, userId]
  ).catch(() => {});

  const io = getIo();
  if (io && prefs.realtimeEnabled) {
    io.to(`user:${userId}`).emit('notification:new', notification);
    await query(
      `INSERT INTO notification_delivery_logs (notification_id, user_id, channel, delivery_status)
       VALUES (?, ?, 'socket', 'delivered')`,
      [res.insertId, userId]
    ).catch(() => {});
  } else if (!prefs.realtimeEnabled) {
    await query(
      `INSERT INTO notification_delivery_logs (notification_id, user_id, channel, delivery_status)
       VALUES (?, ?, 'socket', 'skipped_preference')`,
      [res.insertId, userId]
    ).catch(() => {});
  }

  return notification;
}

/**
 * Notify all active studio managers & admins.
 */
export async function emitAdminNotification({ type, title, message, actionUrl = null }) {
  const admins = await query(
    `SELECT id FROM users WHERE role IN ('manager', 'admin', 'super_admin') AND status = 'active'`
  );

  const notifications = [];
  for (const admin of admins) {
    const n = await emitUserNotification({
      userId: admin.id,
      type,
      title,
      message,
      actionUrl,
      category: 'general',
    });
    if (n) notifications.push(n);
  }
  return notifications;
}

export async function listUserNotifications(userId, limit = 30) {
  const safeLimit = Math.min(Math.max(1, Number(limit) || 30), 100);
  const [rows, countRows] = await Promise.all([
    query(
      `SELECT id, type, title, message, action_url, is_read, read_at, created_at
       FROM notifications
       WHERE user_id = ?
       ORDER BY created_at DESC, id DESC
       LIMIT ${safeLimit}`,
      [userId]
    ),
    query(
      `SELECT COUNT(*) AS unreadCount
       FROM notifications
       WHERE user_id = ? AND is_read = FALSE`,
      [userId]
    ),
  ]);

  return {
    unreadCount: Number(countRows[0]?.unreadCount || 0),
    notifications: rows.map((r) => ({
      id: r.id,
      type: r.type,
      title: r.title,
      message: r.message,
      actionUrl: r.action_url,
      isRead: Boolean(r.is_read),
      readAt: r.read_at,
      createdAt: r.created_at,
    })),
  };
}

export async function markNotificationRead(notificationId, userId) {
  await query(
    `UPDATE notifications SET is_read = TRUE, read_at = NOW() WHERE id = ? AND user_id = ?`,
    [notificationId, userId]
  );
  return listUserNotifications(userId);
}

export async function markAllNotificationsRead(userId) {
  await query(
    `UPDATE notifications SET is_read = TRUE, read_at = NOW() WHERE user_id = ? AND is_read = FALSE`,
    [userId]
  );
  return listUserNotifications(userId);
}
