import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyAccessToken, verifyRefreshToken } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import { clearCoachMemory } from '@/services/langchain';
import { logInfo } from '@/lib/logger';

export async function POST() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('accessToken')?.value;
    const refreshToken = cookieStore.get('refreshToken')?.value;
    const userId = (token && verifyAccessToken(token)?.id) ||
      (refreshToken && verifyRefreshToken(refreshToken)?.id);

    if (userId) {
      await connectDB();
      await clearCoachMemory(userId);
      logInfo('auth.logout_cleared_coach_memory', { userId });
    }
  } catch (err) {
    // Fail silently on memory clearance so that cookie deletion always succeeds
  }

  const response = NextResponse.json({ success: true });
  const isProd = process.env.NODE_ENV === 'production';
  const base = `HttpOnly; SameSite=Lax; Priority=High${isProd ? '; Secure' : ''}`;

  response.headers.append('Set-Cookie', `accessToken=; Max-Age=0; Path=/; ${base}`);
  response.headers.append('Set-Cookie', `refreshToken=; Max-Age=0; Path=/api/auth; ${base}`);
  // Also remove refresh cookies issued at the root by earlier releases.
  response.headers.append('Set-Cookie', `refreshToken=; Max-Age=0; Path=/; ${base}`);

  // End the Google/GitHub session too. Large sessions are split into numbered cookies.
  for (const { name } of (await cookies()).getAll()) {
    if (!/^(__Secure-)?(authjs|next-auth)\.session-token(\.\d+)?$/.test(name)) continue;
    const secure = name.startsWith('__Secure-') || isProd ? '; Secure' : '';
    response.headers.append('Set-Cookie', `${name}=; Max-Age=0; Path=/; SameSite=Lax; HttpOnly${secure}`);
  }

  return response;
}
