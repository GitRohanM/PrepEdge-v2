import { NextResponse } from 'next/server';
import { applyRouteRateLimit, jsonError } from '@/lib/api';
import { logError } from '@/lib/logger';
import { requireAuth } from '@/lib/middleware';

/**
 * Gives the browser a 30-second pass for one live words connection. Deepgram checks it
 * only while connecting, so the connection outlives it. The real key never leaves the server.
 * Deepgram needs a key with "Member" permission to create passes.
 */
export async function POST(request) {
  const auth = await requireAuth(request, { accountType: 'student', requireVerified: true });
  if (auth.error) return auth.error;
  const limited = await applyRouteRateLimit(request, 'interviews:live-token', {
    subject: auth.userId, limit: 60, windowMs: 60 * 60 * 1000, message: 'Live words limit reached for this hour.',
  });
  if (limited) return limited;

  const key = process.env.DEEPGRAM_API_KEY?.trim();
  if (!key) return jsonError('Live words are not set up.', 503);
  try {
    const response = await fetch('https://api.deepgram.com/v1/auth/grant', {
      method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(5000),
      headers: { Authorization: 'Token ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl_seconds: 30 }),
    });
    const { access_token: token } = await response.json();
    if (!response.ok || !token) throw new Error('Deepgram answered ' + response.status);
    return NextResponse.json({ success: true, token });
  } catch (error) {
    logError('live_words.token_failed', { message: error.message });
    return jsonError('Live words are not available right now.', 502);
  }
}
