import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import {
  fetchNotificationsApi,
  markAllNotificationsReadApi,
  markNotificationReadApi,
} from '../services/api';

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { isAuthenticated, user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [latestToast, setLatestToast] = useState(null);

  const loadNotifications = useCallback(async () => {
    if (!isAuthenticated) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    try {
      const res = await fetchNotificationsApi(30);
      setNotifications(res.data?.notifications || []);
      setUnreadCount(res.data?.unreadCount || 0);
    } catch {
      // Keep quiet on transient poll failure
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (!isAuthenticated || !user) return undefined;

    const socketUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin;
    const socket = io(socketUrl, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
    });

    socket.on('notification:new', (notif) => {
      setNotifications((prev) => [notif, ...prev]);
      setUnreadCount((c) => c + 1);
      setLatestToast(notif);
    });

    return () => {
      socket.disconnect();
    };
  }, [isAuthenticated, user]);

  useEffect(() => {
    if (!latestToast) return undefined;
    const timer = setTimeout(() => setLatestToast(null), 6000);
    return () => clearTimeout(timer);
  }, [latestToast]);

  const markAsRead = async (id) => {
    const res = await markNotificationReadApi(id);
    setNotifications(res.data?.notifications || []);
    setUnreadCount(res.data?.unreadCount || 0);
  };

  const markAllAsRead = async () => {
    const res = await markAllNotificationsReadApi();
    setNotifications(res.data?.notifications || []);
    setUnreadCount(res.data?.unreadCount || 0);
  };

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        reloadNotifications: loadNotifications,
        markAsRead,
        markAllAsRead,
      }}
    >
      {children}
      {latestToast && (
        <div
          className="position-fixed bottom-0 end-0 m-3 p-3 bg-black text-light border border-warning shadow-lg"
          style={{ zIndex: 1080, maxWidth: '340px' }}
          role="status"
        >
          <div className="d-flex justify-content-between align-items-start gap-2">
            <div className="small text-uppercase fs-text-gold fw-semibold">
              <i className="bi bi-bell-fill me-1" /> Live Studio Alert
            </div>
            <button
              type="button"
              className="btn-close btn-close-white btn-sm"
              aria-label="Close notification"
              onClick={() => setLatestToast(null)}
            />
          </div>
          <div className="fw-semibold small mt-1">{latestToast.title}</div>
          <div className="small text-secondary">{latestToast.message}</div>
        </div>
      )}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotifications must be used inside NotificationProvider.');
  }
  return ctx;
}
