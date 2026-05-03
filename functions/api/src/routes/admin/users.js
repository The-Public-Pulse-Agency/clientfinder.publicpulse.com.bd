import { Hono } from 'hono';
import { query } from '../../lib/db.js';

export const adminUsersRoutes = new Hono();

adminUsersRoutes.get('/', async (c) => {
  const search = c.req.query('search');
  const limit = parseInt(c.req.query('limit') || '50', 10);
  const offset = parseInt(c.req.query('offset') || '0', 10);

  const params = [];
  let where = '';
  if (search) {
    params.push(`%${search}%`);
    where = `WHERE name ILIKE $1 OR email ILIKE $1 OR phone ILIKE $1`;
  }
  params.push(limit, offset);
  const users = await query(
    `SELECT id, name, email, phone, role, created_at,
            (SELECT COUNT(*) FROM orders WHERE user_id = users.id AND status = 'success') AS paid_orders,
            (SELECT COALESCE(SUM(amount_bdt), 0) FROM orders WHERE user_id = users.id AND status = 'success') AS total_spent
     FROM users
     ${where}
     ORDER BY created_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  return c.json({ users });
});

adminUsersRoutes.get('/:id', async (c) => {
  const id = c.req.param('id');
  const u = await query('SELECT id, name, email, phone, role, created_at FROM users WHERE id = $1', [id]);
  if (!u.length) return c.json({ error: 'User not found' }, 404);
  const orders = await query(
    `SELECT o.*, p.name AS package_name FROM orders o
     JOIN packages p ON p.code = o.package_code
     WHERE o.user_id = $1 ORDER BY o.created_at DESC`,
    [id]
  );
  return c.json({ user: u[0], orders });
});

// =============================================================================
// Stats / Dashboard
// =============================================================================
export const adminStatsRoutes = new Hono();

adminStatsRoutes.get('/', async (c) => {
  const [today, month, total, recent, byPackage, byStatus] = await Promise.all([
    query(`SELECT COUNT(*)::int AS orders, COALESCE(SUM(amount_bdt), 0)::int AS revenue
           FROM orders WHERE status = 'success' AND paid_at >= CURRENT_DATE`),
    query(`SELECT COUNT(*)::int AS orders, COALESCE(SUM(amount_bdt), 0)::int AS revenue
           FROM orders WHERE status = 'success' AND paid_at >= DATE_TRUNC('month', CURRENT_DATE)`),
    query(`SELECT COUNT(*)::int AS orders, COALESCE(SUM(amount_bdt), 0)::int AS revenue,
                  (SELECT COUNT(*) FROM users WHERE role = 'customer')::int AS customers
           FROM orders WHERE status = 'success'`),
    query(`SELECT o.txn_id, o.amount_bdt, o.status, o.created_at,
                  u.name, u.email, p.name AS package_name
           FROM orders o
           JOIN users u ON u.id = o.user_id
           JOIN packages p ON p.code = o.package_code
           ORDER BY o.created_at DESC LIMIT 10`),
    query(`SELECT p.code, p.name, COUNT(o.id)::int AS sales,
                  COALESCE(SUM(o.amount_bdt), 0)::int AS revenue
           FROM packages p
           LEFT JOIN orders o ON o.package_code = p.code AND o.status = 'success'
           GROUP BY p.code, p.name, p.sort_order ORDER BY p.sort_order`),
    query(`SELECT status, COUNT(*)::int AS count FROM orders GROUP BY status`),
  ]);

  return c.json({
    today:  today[0],
    month:  month[0],
    total:  total[0],
    recentOrders: recent,
    byPackage,
    byStatus,
  });
});
