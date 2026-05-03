import { Hono } from 'hono';
import { handle } from 'hono/aws-lambda';
import { logger } from 'hono/logger';
import { secureHeaders } from 'hono/secure-headers';
import { cors } from 'hono/cors';

import { authRoutes } from './routes/auth.js';
import { catalogRoutes } from './routes/catalog.js';
import { epsRoutes } from './routes/eps.js';
import { orderRoutes } from './routes/orders.js';
import { adminOrdersRoutes } from './routes/admin/orders.js';
import { adminFoldersRoutes } from './routes/admin/folders.js';
import { adminUsersRoutes, adminStatsRoutes } from './routes/admin/users.js';
import { authenticate, requireAdmin } from './lib/auth.js';

const app = new Hono();

// Middleware
app.use('*', logger());
app.use('*', secureHeaders());

// CORS: allow frontend origin with credentials
app.use('*', cors({
  origin: (origin) => origin, // echo back any origin for now; tighten in prod via env
  credentials: true,
  allowHeaders: ['Content-Type', 'Authorization'],
  exposeHeaders: ['Set-Cookie'],
  maxAge: 600,
}));

// Health check
app.get('/health', (c) => c.json({ ok: true, ts: Date.now(), stage: process.env.STAGE }));

// Public routes
app.route('/api/auth',    authRoutes);
app.route('/api/catalog', catalogRoutes);
app.route('/api/eps',     epsRoutes);

// Customer routes
app.route('/api/orders',  orderRoutes);

// Admin routes (auth + admin gate)
app.use('/api/admin/*', authenticate, requireAdmin);
app.route('/api/admin/orders',  adminOrdersRoutes);
app.route('/api/admin/folders', adminFoldersRoutes);
app.route('/api/admin/users',   adminUsersRoutes);
app.route('/api/admin/stats',   adminStatsRoutes);

// 404
app.notFound((c) => c.json({ error: 'Not found' }, 404));

// Error handler
app.onError((err, c) => {
  console.error('[error]', err);
  return c.json({ error: err.message || 'Internal server error' }, 500);
});

// Lambda handler export — SST routes Function URL invocations here
export const handler = handle(app);

// For local dev with `sst dev`, the same export works
export default app;
