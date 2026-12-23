import { NextResponse } from 'next/server';
import { jsonError } from '@/lib/api';
import { connectDB } from '@/lib/db';
import { DEMO } from '@/lib/demo/mode';
import { maintainDemo } from '@/lib/demo/server';
import { logError } from '@/lib/logger';

export const dynamic = 'force-dynamic';

/**
 * Vercel opens this once a day (see vercel.json), and sends CRON_SECRET along if the project has one.
 * Without that secret nobody can start it, and nothing here touches the database.
 */
export async function GET(request) {
  if (!DEMO) return jsonError('Not found', 404);
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    logError('demo.cleanup_not_set_up', { message: 'CRON_SECRET is missing' });
    return jsonError('The daily clean-up isn’t set up.', 503);
  }
  if (request.headers.get('authorization') !== 'Bearer ' + secret) return jsonError('Not allowed', 401);
  try {
    await connectDB();
    const done = await maintainDemo();
    return NextResponse.json({ success: true, skipped: !done });
  } catch (err) {
    logError('demo.cleanup_failed', { message: err.message });
    return jsonError('The demo couldn’t be cleaned up.', 500);
  }
}
