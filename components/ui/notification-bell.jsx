import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { Bell, X } from 'lucide-react';
import { EmptyState } from './empty-state';
import { ErrorCard } from './error-card';
import { SkeletonCard } from './skeleton-card';
import { Button } from './button';
import { Badge } from './badge';
import { fetchWithSession } from '@/lib/fetch-with-session';
import { sendJson } from '@/lib/send-json';

/** Sent after a change. `detail.update` applies the same change to a list of notifications. */
export const NOTIFICATIONS_CHANGED = 'prepedge:notifications-changed';

export async function changeNotifications(method, body, update) {
  const { unreadCount } = await sendJson('/api/notifications', method, body);
  window.dispatchEvent(new CustomEvent(NOTIFICATIONS_CHANGED, { detail: { update, unreadCount } }));
}

export function NotificationBell({ className, basePath = '/dashboard' }) {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showDropdown, setShowDropdown] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [error, setError] = useState('');
  const active = useRef(null);

  const loadNotifications = async () => {
    active.current?.abort();
    const { signal } = active.current = new AbortController();
    setLoading(true);
    try {
      const res = await fetchWithSession('/api/notifications?limit=10', { credentials: 'include', signal });
      const data = await res.json();
      if (signal.aborted) return;
      if (!data.success || !Array.isArray(data.notifications)) throw new Error();
      setFailed(false);
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch {
      if (signal.aborted) return;
      setFailed(true);
    }
    setLoading(false);
  };

  useEffect(() => {
    // Check every 30 seconds, but only while someone can see the page.
    const check = () => { if (!document.hidden) loadNotifications(); };
    loadNotifications();
    const interval = setInterval(check, 30000);
    document.addEventListener('visibilitychange', check);
    const changed = ({ detail }) => {
      if (detail?.update) setNotifications(detail.update);
      if (Number.isFinite(detail?.unreadCount)) setUnreadCount(detail.unreadCount);
      loadNotifications();
    };
    window.addEventListener(NOTIFICATIONS_CHANGED, changed);
    return () => {
      active.current?.abort();
      clearInterval(interval);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener(NOTIFICATIONS_CHANGED, changed);
    };
  }, []);

  // Nothing changes on screen until the server agrees. The event then updates the count here and the list on the page.
  async function change(method, body, update) {
    setError('');
    try {
      await changeNotifications(method, body, update);
    } catch (problem) {
      setError(problem.message);
    }
  }
  const markAsRead = ids => change('PUT', { notificationIds: ids }, all => all.map(n => ids.includes(n._id) ? { ...n, isRead: true } : n));
  const markAllAsRead = () => change('PUT', { markAllRead: true }, all => all.map(n => ({ ...n, isRead: true })));
  const deleteNotification = id => change('DELETE', { notificationId: id }, all => all.filter(n => n._id !== id));

  const handleNotificationClick = async (notification) => {
    if (!notification.isRead) await markAsRead([notification._id]);
    if (notification.actionUrl) window.location.href = notification.actionUrl;
  };

  return (
    <div className={`relative ${className}`} onKeyDown={event => { if (event.key === 'Escape') setShowDropdown(false); }}>
      <button
        onClick={() => {
          const nextShow = !showDropdown;
          setShowDropdown(nextShow);
          // Opening it reads only what it shows. Older ones stay unread and stay in the count.
          const shown = notifications.filter(n => !n.isRead).map(n => n._id);
          if (nextShow && shown.length) markAsRead(shown);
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

          {error && <p className="form-error p-4" role="alert">{error}</p>}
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
