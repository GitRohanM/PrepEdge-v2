import { applyRouteRateLimit, jsonError, safeJson } from '@/lib/api';
import { connectDB } from '@/lib/db';
import { logError } from '@/lib/logger';
import { noteUse } from '@/lib/site/service-health';
import { crashSchema, parseWithSchema } from '@/lib/validation';

/** A page crashed in somebody's browser. They may not be logged in, and nothing here says who they are. */
export async function POST(request) {
  const limited = await applyRouteRateLimit(request, 'errors', { limit: 10, windowMs: 60 * 60 * 1000 });
  if (limited) return limited;
  const parsed = parseWithSchema(crashSchema, await safeJson(request));
  if (!parsed.success) return jsonError(parsed.message);
  logError('browser.page_crashed', parsed.data);
  try {
    await connectDB();
    await noteUse('pages', 'crash');
  } catch { /* the log above has it */ }
  return new Response(null, { status: 204 });
}
