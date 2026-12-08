import {
  getNotificationPreferences,
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  updateNotificationPreferences,
} from '../services/notification.service.js';

export async function fetchNotifications(req, res, next) {
  try {
    const data = await listUserNotifications(req.user.id, req.query.limit);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function readNotification(req, res, next) {
  try {
    const data = await markNotificationRead(Number(req.params.id), req.user.id);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function readAllNotifications(req, res, next) {
  try {
    const data = await markAllNotificationsRead(req.user.id);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function fetchNotificationPreferences(req, res, next) {
  try {
    const prefs = await getNotificationPreferences(req.user.id);
    res.json({ success: true, data: prefs });
  } catch (error) {
    next(error);
  }
}

export async function saveNotificationPreferences(req, res, next) {
  try {
    const prefs = await updateNotificationPreferences(req.user.id, req.body);
    res.json({ success: true, message: 'Notification preferences saved.', data: prefs });
  } catch (error) {
    next(error);
  }
}
