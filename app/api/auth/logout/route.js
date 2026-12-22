import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

export async function POST() {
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
