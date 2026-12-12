import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyAccessToken, verifyRefreshToken } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import { clearCoachMemory } from '@/services/langchain';
import { logInfo } from '@/lib/logger';
import jwt from 'jsonwebtoken';

export async function POST() {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get('accessToken')?.value;
    const refreshToken = cookieStore.get('refreshToken')?.value;
    let userId = null;

    if (token) {
      const decoded = verifyAccessToken(token);
      if (decoded && decoded.id) {
        userId = decoded.id;
      } else {
        // Fallback: decode expired access token
        try {
          const rawDecoded = jwt.decode(token);
          if (rawDecoded && rawDecoded.id) {
            userId = rawDecoded.id;
          }
        } catch (e) {}
      }
    }

    if (!userId && refreshToken) {
      const decoded = verifyRefreshToken(refreshToken);
      if (decoded && decoded.id) {
        userId = decoded.id;
      } else {
        // Fallback: decode expired refresh token
        try {
          const rawDecoded = jwt.decode(refreshToken);
          if (rawDecoded && rawDecoded.id) {
            userId = rawDecoded.id;
          }
        } catch (e) {}
      }
    }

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
  const base = `HttpOnly; Path=/; SameSite=Lax; Priority=High${isProd ? '; Secure' : ''}`;

  response.headers.append('Set-Cookie', `accessToken=; Max-Age=0; ${base}`);
  response.headers.append('Set-Cookie', `refreshToken=; Max-Age=0; Path=/api/auth; ${base}`);
  response.headers.append('Set-Cookie', `next-auth.session-token=; Max-Age=0; Path=/; SameSite=Lax; HttpOnly${isProd ? '; Secure' : ''}`);
  response.headers.append('Set-Cookie', `__Secure-next-auth.session-token=; Max-Age=0; Path=/; SameSite=Lax; HttpOnly${isProd ? '; Secure' : ''}`);

  return response;
}
