import jwt from 'jsonwebtoken';
import { cookies } from 'next/headers';
import { visitEnded } from '../demo/visits';

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET;
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;

// When this account's logins were last reset, as it was when the password was checked. 0 means never.
const resetSeen = user => Number(user.loginsValidFrom || 0);
const claims = user => ({ id: user._id, at: Date.now(), reset: resetSeen(user) });

export const generateAccessToken = (user) =>
  jwt.sign(claims(user), ACCESS_SECRET, { expiresIn: '12h' });

export const generateRefreshToken = (user) =>
  jwt.sign(claims(user), REFRESH_SECRET, { expiresIn: '14d' });

export const verifyAccessToken = (token) => {
  try {
    return jwt.verify(token, ACCESS_SECRET);
  } catch {
    return null;
  }
};

export const verifyRefreshToken = (token) => {
  try {
    return jwt.verify(token, REFRESH_SECRET);
  } catch {
    return null;
  }
};

/**
 * A password reset ends every login made before it. Comparing the reset itself also ends a login that was
 * being checked with the old password while the reset happened, which its time alone would not show.
 * Google and GitHub logins and tokens from older releases don't have `reset`, so their time decides.
 * A visitor's login to the demo also ends with the visit. `user` needs `loginsValidFrom` and `demoExpiresAt`.
 */
export const loginStillValid = (login, user) => !visitEnded(user) && (login.reset === undefined
  ? !user.loginsValidFrom || (login.at ?? login.iat * 1000) >= resetSeen(user)
  : login.reset === resetSeen(user));

export const getAuthUser = async () => {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('accessToken')?.value;
    if (!token) return null;
    return verifyAccessToken(token);
  } catch {
    return null;
  }
};

/** Logs this browser out, also of Google and GitHub. */
export const clearAuthCookies = async response => {
  const isProd = process.env.NODE_ENV === 'production';
  const base = `HttpOnly; SameSite=Lax; Priority=High${isProd ? '; Secure' : ''}`;

  response.headers.append('Set-Cookie', `accessToken=; Max-Age=0; Path=/; ${base}`);
  response.headers.append('Set-Cookie', `refreshToken=; Max-Age=0; Path=/api/auth; ${base}`);
  // Also remove refresh cookies issued at the root by earlier releases.
  response.headers.append('Set-Cookie', `refreshToken=; Max-Age=0; Path=/; ${base}`);

  // Large Google/GitHub sessions are split into numbered cookies.
  for (const { name } of (await cookies()).getAll()) {
    if (!/^(__Secure-)?(authjs|next-auth)\.session-token(\.\d+)?$/.test(name)) continue;
    const secure = name.startsWith('__Secure-') || isProd ? '; Secure' : '';
    response.headers.append('Set-Cookie', `${name}=; Max-Age=0; Path=/; SameSite=Lax; HttpOnly${secure}`);
  }
  return response;
};

/** `user` must be the record whose password or login was checked, with its `loginsValidFrom`. */
export const setAuthCookies = (response, user) => {
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);
  const isProd = process.env.NODE_ENV === 'production';
  const base = `HttpOnly; SameSite=Lax; Priority=High${isProd ? '; Secure' : ''}`;

  response.headers.append('Set-Cookie', `accessToken=${accessToken}; Max-Age=43200; Path=/; ${base}`);
  response.headers.append('Set-Cookie', `refreshToken=${refreshToken}; Max-Age=1209600; Path=/api/auth; ${base}`);

  return { accessToken, refreshToken };
};
