import jwt from 'jsonwebtoken';
import { cookies } from 'next/headers';

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET;
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;

export const generateAccessToken = (userId) =>
  jwt.sign({ id: userId }, ACCESS_SECRET, { expiresIn: '12h' });

export const generateRefreshToken = (userId) =>
  jwt.sign({ id: userId }, REFRESH_SECRET, { expiresIn: '14d' });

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
