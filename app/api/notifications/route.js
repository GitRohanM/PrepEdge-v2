import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Notification } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { safeJson } from '@/lib/api';
import { objectId } from '@/lib/admin/server';

// GET — fetch user's notifications
export async function GET(request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;
  await connectDB();

  const url = new URL(request.url);
  const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get('limit'), 10) || 20));
  const page = Math.max(1, parseInt(url.searchParams.get('page'), 10) || 1);
  const unreadOnly = url.searchParams.get('unread') === 'true';

  const query = { user: auth.userId };
  if (unreadOnly) query.isRead = false;

  // One extra row shows whether an older page exists, without counting every notification.
  // The unread count covers every notification, not only the ones on this page.
  const [rows, unreadCount] = await Promise.all([
    Notification.find(query)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit + 1)
      .lean(),
    Notification.countDocuments({ user: auth.userId, isRead: false }),
  ]);

  return NextResponse.json({ success: true, notifications: rows.slice(0, limit), unreadCount, pagination: { page, hasMore: rows.length > limit } });
}

// POST — create a notification (internal use)
export async function POST(request) {
  const auth = await requireAuth(request, { adminOnly: true });
  if (auth.error) return auth.error;
  await connectDB();

  const body = await safeJson(request);
  if (!body) return NextResponse.json({ success: false, message: 'Invalid request body' }, { status: 400 });

  const { userId, type, title, message, data, actionUrl } = body;
  if (!userId || !type || !title || !message) {
    return NextResponse.json({ success: false, message: 'userId, type, title, and message are required' }, { status: 400 });
  }

  const notification = await Notification.create({
    user: userId,
    type,
    title,
    message,
    data: data || {},
    actionUrl: actionUrl || '',
  });

  return NextResponse.json({ success: true, notification }, { status: 201 });
}

// PUT — mark notifications as read
export async function PUT(request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;
  await connectDB();

  const body = await safeJson(request);
  const { notificationIds, markAllRead } = body || {};

  if (markAllRead) {
    await Notification.updateMany(
      { user: auth.userId, isRead: false },
      { isRead: true }
    );
  } else if (Array.isArray(notificationIds) && notificationIds.length && notificationIds.every(objectId)) {
    await Notification.updateMany(
      { _id: { $in: notificationIds }, user: auth.userId },
      { isRead: true }
    );
  } else {
    return NextResponse.json({ success: false, message: 'Specify notificationIds or markAllRead=true' }, { status: 400 });
  }

  return NextResponse.json({ success: true });
}

// DELETE — delete a notification
export async function DELETE(request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;
  await connectDB();

  const body = await safeJson(request);
  const { notificationId } = body || {};

  if (!objectId(notificationId)) {
    return NextResponse.json({ success: false, message: 'notificationId is required' }, { status: 400 });
  }

  await Notification.findOneAndDelete({ _id: notificationId, user: auth.userId });
  return NextResponse.json({ success: true });
}