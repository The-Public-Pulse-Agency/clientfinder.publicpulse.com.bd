import jwt from 'jsonwebtoken';
import { Resource } from 'sst';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';

const SECRET = () => Resource.JwtSecret.value;
const COOKIE = 'cfbd_session';

export function signToken(user) {
  const ttl = user.role === 'admin' ? '12h' : '7d';
  return jwt.sign(
    { sub: user.id, role: user.role, email: user.email },
    SECRET(),
    { expiresIn: ttl }
  );
}

// Verify a Bearer token and return its claims, or null if missing / invalid.
// Non-throwing — callers decide whether to fall back to anonymous flow.
export function verifyToken(token) {
  if (!token) return null;
  try { return jwt.verify(token, SECRET()); }
  catch { return null; }
}

export function setSessionCookie(c, token) {
  const isProd = process.env.NODE_ENV === 'production';
  setCookie(c, COOKIE, token, {
    httpOnly: true,
    secure: isProd,
    // Prod: 'None' for cross-domain (S3 frontend → Lambda API). Requires Secure.
    // Dev: 'Lax' so the browser actually keeps the cookie over plain HTTP.
    sameSite: isProd ? 'None' : 'Lax',
    maxAge: 7 * 24 * 60 * 60,
    path: '/',
  });
}

export function clearSessionCookie(c) {
  deleteCookie(c, COOKIE, { path: '/' });
}

/**
 * Hono middleware - require authentication.
 * Sets c.var.user = { id, role, email } if valid.
 */
export const authenticate = async (c, next) => {
  const token = getCookie(c, COOKIE) ||
    (c.req.header('authorization') || '').replace(/^Bearer /, '');
  if (!token) return c.json({ error: 'Unauthenticated' }, 401);
  try {
    const claims = jwt.verify(token, SECRET());
    c.set('user', { id: claims.sub, role: claims.role, email: claims.email });
    await next();
  } catch {
    return c.json({ error: 'Invalid or expired token' }, 401);
  }
};

export const requireAdmin = async (c, next) => {
  const user = c.get('user');
  if (!user || user.role !== 'admin') {
    return c.json({ error: 'Admin access required' }, 403);
  }
  await next();
};
