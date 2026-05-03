import { Hono } from 'hono';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query } from '../lib/db.js';
import { signToken, setSessionCookie, clearSessionCookie, authenticate } from '../lib/auth.js';

export const authRoutes = new Hono();

const signupSchema = z.object({
  name:     z.string().min(2).max(120),
  email:    z.string().email().max(180),
  phone:    z.string().regex(/^\d{10}$/, 'Phone must be 10 digits'),
  password: z.string().min(6).max(120),
});

authRoutes.post('/signup', async (c) => {
  const body = await c.req.json();
  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Invalid input', details: parsed.error.flatten() }, 400);
  const { name, email, phone, password } = parsed.data;

  const existing = await query('SELECT id FROM users WHERE email = $1', [email]);
  if (existing.length) return c.json({ error: 'Email already registered' }, 409);

  const hash = await bcrypt.hash(password, 10);
  const r = await query(
    `INSERT INTO users (name, email, phone, password_hash, role)
     VALUES ($1, $2, $3, $4, 'customer')
     RETURNING id, name, email, role`,
    [name, email, '+880' + phone, hash]
  );
  const user = r[0];
  const token = signToken(user);
  setSessionCookie(c, token);
  // Also return token in body — third-party cookies are increasingly blocked
  // (Chrome / Safari ITP), so the SPA stores this in localStorage and sends
  // Authorization: Bearer on every request as the reliable cross-origin path.
  return c.json({ user, token });
});

authRoutes.post('/login', async (c) => {
  const body = await c.req.json();
  const { email, password } = body;
  if (!email || !password) return c.json({ error: 'Missing credentials' }, 400);

  const r = await query(
    'SELECT id, name, email, role, password_hash FROM users WHERE email = $1',
    [email]
  );
  const user = r[0];
  if (!user) return c.json({ error: 'Invalid credentials' }, 401);

  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) return c.json({ error: 'Invalid credentials' }, 401);

  const token = signToken(user);
  setSessionCookie(c, token);
  return c.json({
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
    token,
  });
});

authRoutes.post('/logout', (c) => {
  clearSessionCookie(c);
  return c.json({ ok: true });
});

authRoutes.get('/me', authenticate, async (c) => {
  const user = c.get('user');
  const r = await query(
    'SELECT id, name, email, phone, role, created_at FROM users WHERE id = $1',
    [user.id]
  );
  if (!r.length) return c.json({ error: 'User not found' }, 404);
  return c.json({ user: r[0] });
});
