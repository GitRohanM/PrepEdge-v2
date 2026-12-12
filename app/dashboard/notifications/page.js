'use client';
import { useState, useEffect } from 'react';
import { ErrorCard } from '@/components/ui/error-card';
import { Card } from '@/components/ui/PrepCard';
import { Pill } from '@/components/ui/Pill';
import { GradientButton } from '@/components/ui/GradientButton';
import { motion, AnimatePresence } from 'framer-motion';
import { Bell, Trash2, CheckSquare, RefreshCw, Calendar, Mail, AlertTriangle, ArrowRight } from 'lucide-react';
import toast from 'react-hot-toast';

const TYPE_CONFIG = {
  booking_confirmed: { icon: Calendar, color: '#10b981', label: 'Booking' },
  booking_cancelled: { icon: AlertTriangle, color: '#ef4444', label: 'Cancelled' },
  application_status: { icon: Mail, color: '#3b82f6', label: 'Job' },
  session_completed: { icon: Bell, color: '#a855f7', label: 'Session' },
  new_message: { icon: Bell, color: '#0ea5e9', label: 'Message' },
  system: { icon: Bell, color: '#64748b', label: 'System' },
};

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/notifications?limit=50', { credentials: 'include' });
      const data = await res.json();
      if (data.success) {
        setNotifications(data.notifications || []);
      } else {
        setError(data.message || 'Failed to load notifications.');
      }
    } catch (err) {
      setError('Failed to connect to the server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const markAsRead = async (id) => {
    try {
      const res = await fetch('/api/notifications', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notificationIds: [id] }),
      });
      const data = await res.json();
      if (data.success) {
        setNotifications(prev => prev.map(n => n._id === id ? { ...n, isRead: true } : n));
        toast.success('Notification marked as read');
      }
    } catch {
      toast.error('Failed to update notification');
    }
  };

  const markAllAsRead = async () => {
    const unreadIds = notifications.filter(n => !n.isRead).map(n => n._id);
    if (unreadIds.length === 0) return;
    try {
      const res = await fetch('/api/notifications', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markAllRead: true }),
      });
      const data = await res.json();
      if (data.success) {
        setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
        toast.success('All notifications marked as read');
      }
    } catch {
      toast.error('Failed to update notifications');
    }
  };

  const deleteNotification = async (id) => {
    try {
      const res = await fetch('/api/notifications', {
        method: 'DELETE',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notificationId: id }),
      });
      const data = await res.json();
      if (data.success) {
        setNotifications(prev => prev.filter(n => n._id !== id));
        toast.success('Notification deleted');
      }
    } catch {
      toast.error('Failed to delete notification');
    }
  };

  if (error) return <ErrorCard message={error} onRetry={() => { setError(null); load(); }} />;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6 max-w-4xl mx-auto"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-extrabold tracking-[-0.03em] text-[#0f172a] dark:text-white leading-tight">
            Notification <span className="gradient-text">Center</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            Stay up to date with updates on your sessions, applications, and account activity.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={load}
            disabled={loading}
            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-650 hover:bg-slate-50 hover:text-slate-900 dark:hover:bg-slate-800 dark:text-slate-400 dark:hover:text-white transition-colors"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
          {notifications.some(n => !n.isRead) && (
            <GradientButton onClick={markAllAsRead} size="sm" className="font-bold flex items-center gap-1.5 shadow-md shadow-blue-500/10">
              <CheckSquare size={14} /> Mark all read
            </GradientButton>
          )}
        </div>
      </div>

      {loading && notifications.length === 0 ? (
        <div className="p-8 flex flex-col items-center justify-center min-h-[260px] gap-3">
          <div style={{ width: 36, height: 36, border: '3px solid rgba(59, 130, 246, 0.1)', borderTop: '3px solid #3b82f6', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }}/>
          <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
          <p className="text-slate-400 text-sm font-semibold">Loading notifications...</p>
        </div>
      ) : notifications.length === 0 ? (
        <Card className="py-16 text-center space-y-5">
          <div className="flex justify-center">
            <div className="w-16 h-16 rounded-full bg-slate-50 dark:bg-slate-950 flex items-center justify-center border border-slate-100 dark:border-slate-850">
              <Bell className="w-6 h-6 text-slate-400" />
            </div>
          </div>
          <h3 className="font-extrabold text-slate-900 dark:text-white">All caught up!</h3>
          <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold max-w-xs mx-auto">
            You don&apos;t have any notifications right now. We will notify you when something important happens.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          <AnimatePresence initial={false}>
            {notifications.map((n) => {
              const cfg = TYPE_CONFIG[n.type] || TYPE_CONFIG.system;
              const Icon = cfg.icon;
              return (
                <motion.div
                  key={n._id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -50 }}
                  className={`relative flex items-start gap-4 p-4 md:p-5 rounded-2xl border-2 transition-all shadow-sm ${
                    !n.isRead
                      ? 'border-[#3b82f6] bg-blue-500/5 dark:bg-[rgba(59,130,246,0.08)]'
                      : 'border-slate-100 dark:border-slate-850 bg-white dark:bg-slate-900'
                  }`}
                >
                  {/* Indicator Icon */}
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-white flex-shrink-0 shadow-sm"
                    style={{ backgroundColor: cfg.color }}
                  >
                    <Icon size={18} />
                  </div>

                  {/* Message body */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {n.title}
                      </h3>
                      <Pill variant={!n.isRead ? 'blue' : 'muted'}>
                        {cfg.label}
                      </Pill>
                    </div>
                    <p className="text-xs md:text-sm text-slate-605 dark:text-slate-350 leading-relaxed font-semibold">
                      {n.message}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-2 font-semibold">
                      {new Date(n.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1.5 self-center shrink-0">
                    {!n.isRead && (
                      <button
                        onClick={() => markAsRead(n._id)}
                        title="Mark as read"
                        className="p-2 rounded-xl text-[#3b82f6] hover:bg-blue-500/10 dark:hover:bg-blue-500/20 transition-all"
                      >
                        <CheckSquare size={16} />
                      </button>
                    )}
                    {n.actionUrl && (
                      <a
                        href={n.actionUrl}
                        title="Go to page"
                        className="p-2 rounded-xl text-slate-450 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-all"
                      >
                        <ArrowRight size={16} />
                      </a>
                    )}
                    <button
                      onClick={() => deleteNotification(n._id)}
                      title="Delete notification"
                      className="p-2 rounded-xl text-slate-400 hover:text-red-500 hover:bg-red-500/10 dark:hover:bg-red-500/20 transition-all"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </motion.div>
  );
}
