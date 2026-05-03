import { Hono } from 'hono';
import { query } from '../../lib/db.js';
import { refundPayment } from '../../lib/eps.js';

export const adminOrdersRoutes = new Hono();

adminOrdersRoutes.get('/', async (c) => {
  const status = c.req.query('status');
  const search = c.req.query('search');
  const limit = parseInt(c.req.query('limit') || '50', 10);
  const offset = parseInt(c.req.query('offset') || '0', 10);

  const params = [];
  const where = [];
  if (status) { params.push(status); where.push(`o.status = $${params.length}`); }
  if (search) {
    params.push(`%${search}%`);
    where.push(`(o.txn_id ILIKE $${params.length} OR u.email ILIKE $${params.length} OR u.name ILIKE $${params.length})`);
  }

  const whereSQL = where.length ? `WHERE ${where.join(' AND ')}` : '';
  params.push(limit, offset);

  const orders = await query(
    `SELECT o.id, o.txn_id, o.amount_bdt, o.status, o.created_at, o.paid_at,
            u.id AS user_id, u.name, u.email, u.phone,
            p.name AS package_name
     FROM orders o
     JOIN users u    ON u.id = o.user_id
     JOIN packages p ON p.code = o.package_code
     ${whereSQL}
     ORDER BY o.created_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  return c.json({ orders });
});

adminOrdersRoutes.get('/:id', async (c) => {
  const id = c.req.param('id');
  const o = await query(
    `SELECT o.*, u.name, u.email, u.phone, p.name AS package_name, p.name_bn AS package_name_bn
     FROM orders o
     JOIN users u    ON u.id = o.user_id
     JOIN packages p ON p.code = o.package_code
     WHERE o.id = $1`,
    [id]
  );
  if (!o.length) return c.json({ error: 'Order not found' }, 404);

  const folders = await query(
    `SELECT folder_code FROM order_folders WHERE order_id = $1`,
    [id]
  );
  const downloads = await query(
    `SELECT folder_code, downloaded_at, ip FROM downloads
     WHERE order_id = $1 ORDER BY downloaded_at DESC LIMIT 100`,
    [id]
  );
  return c.json({
    order: o[0],
    folders: folders.map(f => f.folder_code),
    downloads,
  });
});

adminOrdersRoutes.post('/:id/refund', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));

  const o = await query('SELECT txn_id, amount_bdt, status FROM orders WHERE id = $1', [id]);
  if (!o.length) return c.json({ error: 'Order not found' }, 404);
  if (o[0].status !== 'success') return c.json({ error: 'Only paid orders can be refunded' }, 400);

  try {
    await refundPayment({
      txnId: o[0].txn_id,
      amount: o[0].amount_bdt,
      reason: body.reason || 'Admin refund',
    });
    await query(
      `UPDATE orders SET status = 'refunded', refunded_at = NOW() WHERE id = $1`,
      [id]
    );
    return c.json({ ok: true });
  } catch (err) {
    console.error('[refund]', err);
    return c.json({ error: 'EPS refund failed' }, 502);
  }
});
