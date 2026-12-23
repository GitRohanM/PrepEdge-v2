import { NextResponse } from 'next/server';
import { jsonError } from '@/lib/api';
import { connectDB } from '@/lib/db';
import { DEMO } from '@/lib/demo/mode';
import { forgetVisitors, renewDemo } from '@/lib/demo/server';
import { logError, logInfo } from '@/lib/logger';

export const dynamic = 'force-dynamic';

/**
 * Vercel opens this once a day (see vercel.json), so visitors are removed even when nobody comes by.
 * It needs no secret: it only does what opening the demo does, and running it twice changes nothing.
 */
export async function GET() {
  if (!DEMO) return jsonError('Not found', 404);
  try {
    await connectDB();
    const forgotten = await forgetVisitors();
    const renewed = await renewDemo();
    logInfo('demo.cleaned_up', { forgotten, renewed });
    return NextResponse.json({ success: true });
  } catch (err) {
    logError('demo.cleanup_failed', { message: err.message });
    return jsonError('The demo couldn’t be cleaned up.', 500);
  }
}
