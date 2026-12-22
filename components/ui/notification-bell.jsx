import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Bell, X } from 'lucide-react';
import { EmptyState } from './empty-state';
import { ErrorCard } from './error-card';
import { SkeletonCard } from './skeleton-card';
import { Button } from './button';
import { Badge } from './badge';
import { fetchWithSession } from '@/lib/fetch-with-session';

export function NotificationBell({ className, basePath = '/dashboard' }) {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showDropdown, setShowDropdown] = useState(false);
  const [loading, setLoading] = useState(false);

  const [failed, setFailed] = useState(false);

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const res = await fetchWithSession('/api/notifications?limit=10', { credentials: 'include' });
      const data = await res.json();
      if (!data.success || !Array.isArray(data.notifications)) throw new Error();
      setFailed(false);
      setNotifications(data.notifications);
      setUnreadCount(data.notifications.filter(n => !n.isRead).length);
    } catch {
      setFailed(true);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadNotifications();
    // Poll for new notifications every 30 seconds
    const interval = setInterval(loadNotifications, 30000);
    window.addEventListener('prepedge:notifications-changed', loadNotifications);
    return () => {
      clearInterval(interval);
      window.removeEventListener('prepedge:notifications-changed', loadNotifications);
    };
  }, []);

  const markAsRead = async (notificationIds) => {
    try {
      await fetchWithSession('/api/notifications', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notificationIds }),
      });
      setNotifications(prev =>
        prev.map(n => notificationIds.includes(n._id) ? { ...n, isRead: true } : n)
      );
      setUnreadCount(prev => Math.max(0, prev - notificationIds.length));
    } catch (err) {
      console.error('Failed to mark as read:', err);
    }
  };

  const markAllAsRead = async () => {
    try {
      await fetchWithSession('/api/notifications', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markAllRead: true }),
      });
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error('Failed to mark all as read:', err);
    }
  };

  const deleteNotification = async (notificationId) => {
    try {
      await fetchWithSession('/api/notifications', {
        method: 'DELETE',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notificationId }),
      });
      setNotifications(prev => prev.filter(n => n._id !== notificationId));
      const deleted = notifications.find(n => n._id === notificationId);
      if (deleted && !deleted.isRead) {
        setUnreadCount(prev => Math.max(0, prev - 1));
      }
    } catch (err) {
      console.error('Failed to delete notification:', err);
    }
  };

  const handleNotificationClick = (notification) => {
    if (!notification.isRead) {
      markAsRead([notification._id]);
    }
    if (notification.actionUrl) {
      window.location.href = notification.actionUrl;
    }
  };

  return (
    <div className={`relative ${className}`} onKeyDown={event => { if (event.key === 'Escape') setShowDropdown(false); }}>
      <button
        onClick={() => {
          const nextShow = !showDropdown;
          setShowDropdown(nextShow);
          if (nextShow && unreadCount > 0) {
            markAllAsRead();
          }
        }}
        aria-label={unreadCount ? `Notifications, ${unreadCount > 9 ? '9+' : unreadCount} unread` : 'Notifications'} aria-expanded={showDropdown} className="relative icon-action"
      >
        <Bell size={20} />
        {unreadCount > 0 && (
          <Badge
            variant="destructive"
            className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs"
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </Badge>
        )}
      </button>

      {showDropdown && (
        <div className="notification-list">
          <div className="p-4 border-b border-slate-200">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-slate-900 dark:text-slate-100">Notifications</h3>
              {unreadCount > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={markAllAsRead}
                  className="text-xs h-7 px-2"
                >
                  Mark all read
                </Button>
              )}
            </div>
          </div>

          <div className="max-h-96 overflow-y-auto">
            {loading && notifications.length === 0 ? (
              <SkeletonCard label="Loading notifications" />
            ) : failed && !notifications.length ? (
              <ErrorCard compact message="We couldn’t load notifications." onRetry={loadNotifications} />
            ) : notifications.length === 0 ? (
              <EmptyState compact icon={Bell} title="No notifications yet" />
            ) : (
              notifications.map((notification) => (
                <div
                  key={notification._id}
                  className={`p-4 border-b border-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors group ${
                    !notification.isRead ? 'bg-blue-50 dark:bg-violet-950' : ''
                  }`}
                  onClick={() => handleNotificationClick(notification)}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        {!notification.isRead && (
                          <div className="w-2 h-2 bg-blue-500 rounded-full flex-shrink-0" />
                        )}
                        <h4 className="font-medium text-slate-900 dark:text-slate-100 text-sm truncate">
                          <button type="button" className="text-left focus:underline" onClick={event => { event.stopPropagation(); handleNotificationClick(notification); }}>{notification.title}</button>
                        </h4>
                      </div>
                      <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed">
                        {notification.message}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {new Date(notification.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteNotification(notification._id);
                      }}
                      aria-label="Delete notification" className="ml-2 p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                    >
                      <X size={14} className="text-muted-foreground" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {notifications.length > 0 && (
            <div className="p-3 border-t border-slate-200 text-center">
              <Link href={basePath + '/notifications'} onClick={() => setShowDropdown(false)} className="text-sm font-semibold text-brand hover:underline">View all notifications</Link>
            </div>
          )}
        </div>
      )}

      {/* Overlay to close dropdown when clicking outside */}
      {showDropdown && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setShowDropdown(false)}
        />
      )}
    </div>
  );
}
