import { NextResponse } from 'next/server';
import { DEMO } from './mode';

// What a visitor may change: their own student account, and which notifications are read.
const OPEN = {
  POST: ['/api/interviews/', '/api/users/coach', '/api/users/study-plan'],
  PUT: ['/api/notifications'],
  DELETE: ['/api/interviews/', '/api/resume/history'],
};
const allowed = request => ['GET', 'HEAD'].includes(request.method)
  || Boolean(OPEN[request.method]?.some(path => new URL(request.url).pathname.startsWith(path)));

/**
 * On the demo site, the refusal for a change visitors may not make. Everywhere else, null.
 * `requireAuth` asks this for every signed-in route. A route that works without it must ask itself.
 */
export function refuseInDemo(request) {
  if (!DEMO || allowed(request)) return null;
  return NextResponse.json({ success: false, message: 'This is the demo, so changes here aren’t saved.', code: 'DEMO' }, { status: 403 });
}
