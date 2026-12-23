'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorCard } from '@/components/ui/error-card';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { NOTIFICATIONS_CHANGED } from '@/components/ui/notification-bell';
import { LoadMore, usePagedList } from '@/components/ui/use-paged-list';
import { sendJson } from '@/lib/send-json';
import '@/app/dashboard/connect.css';
import '@/app/dashboard/account.css';

const when = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });

export default function NotificationsPage() {
  const list = usePagedList('/api/notifications', 'notifications');
  const [error, setError] = useState('');
  const heading = useRef(null);
  const unread = list.items.some(item => !item.isRead);

  // A change made here or in the bell arrives as the same event, so both always match.
  const { setItems } = list;
  useEffect(() => {
    const apply = event => { if (event.detail?.update) setItems(event.detail.update); };
    window.addEventListener(NOTIFICATIONS_CHANGED, apply);
    return () => window.removeEventListener(NOTIFICATIONS_CHANGED, apply);
  }, [setItems]);

  // The list changes only after the server agrees.
  async function change(method, body, update) {
    setError('');
    try {
      await sendJson('/api/notifications', method, body);
      window.dispatchEvent(new CustomEvent(NOTIFICATIONS_CHANGED, { detail: { update } }));
      return true;
    } catch (problem) {
      setError(problem.message);
    }
  }
  const read = id => change('PUT', { notificationIds: [id] }, all => all.map(item => item._id === id ? { ...item, isRead: true } : item));
  async function remove(id) {
    // The pressed button disappears with its row, so keyboard focus needs somewhere to go.
    if (await change('DELETE', { notificationId: id }, all => all.filter(item => item._id !== id))) heading.current?.focus();
  }

  return (
    <div className="tool-page connect-page account-page">
      <header>
        <h1 ref={heading} tabIndex={-1}>Notifications</h1>
        {unread && <button type="button" className="ink-button outline-button" onClick={() => change('PUT', { markAllRead: true }, all => all.map(item => ({ ...item, isRead: true })))}>Mark all as read</button>}
      </header>
      {error && <p className="form-error" role="alert">{error}</p>}
      {list.status === 'failed' ? <ErrorCard message="We couldn’t load your notifications." onRetry={list.retry} />
        : list.status === 'loading' ? <SkeletonCard label="Loading notifications" />
        : !list.items.length && !list.hasMore ? <EmptyState icon={Bell} title="Nothing new" description="Updates about your bookings, applications and plan will appear here." />
        : <>
          <ul className="connect-list notices">
            {list.items.map(item => (
              <li key={item._id} className={item.isRead ? undefined : 'is-unread'}>
                <div>
                  <h2>{!item.isRead && <span className="sr-only">Unread: </span>}{item.actionUrl ? <Link href={item.actionUrl} onClick={() => { if (!item.isRead) read(item._id); }}>{item.title}</Link> : item.title}</h2>
                  <p>{item.message}</p>
                  {item.createdAt && <small>{when.format(new Date(item.createdAt))}</small>}
                </div>
                <div className="notice-actions">
                  {!item.isRead && <button type="button" aria-label={'Mark as read: ' + item.title} onClick={() => read(item._id)}>Mark as read</button>}
                  <button type="button" aria-label={'Delete: ' + item.title} onClick={() => remove(item._id)}>Delete</button>
                </div>
              </li>
            ))}
          </ul>
          <LoadMore list={list} label="Show older" />
        </>}
    </div>
  );
}
