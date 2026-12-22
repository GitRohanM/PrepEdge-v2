import jwt from 'jsonwebtoken';
import { cookies } from 'next/headers';

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET;
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;

// `at` is in milliseconds. The standard `iat` is whole seconds, too coarse to tell which logins came before a reset.
export const generateAccessToken = (userId) =>
  jwt.sign({ id: userId, at: Date.now() }, ACCESS_SECRET, { expiresIn: '12h' });

export const generateRefreshToken = (userId) =>
  jwt.sign({ id: userId, at: Date.now() }, REFRESH_SECRET, { expiresIn: '14d' });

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

/** A password reset ends every login made before it. Tokens from older releases only have `iat`. */
export const loginStillValid = (login, user) =>
  !user.loginsValidFrom || (login.at ?? login.iat * 1000) >= user.loginsValidFrom.getTime();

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

export const setAuthCookies = (response, userId) => {
  const accessToken = generateAccessToken(userId);
  const refreshToken = generateRefreshToken(userId);
  const isProd = process.env.NODE_ENV === 'production';
  const base = `HttpOnly; SameSite=Lax; Priority=High${isProd ? '; Secure' : ''}`;

  response.headers.append('Set-Cookie', `accessToken=${accessToken}; Max-Age=43200; Path=/; ${base}`);
  response.headers.append('Set-Cookie', `refreshToken=${refreshToken}; Max-Age=1209600; Path=/api/auth; ${base}`);

  return { accessToken, refreshToken };
};
