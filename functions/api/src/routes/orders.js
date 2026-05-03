import { Hono } from 'hono';
import { query } from '../lib/db.js';
import { generateDownloadUrl } from '../lib/s3.js';
import { authenticate } from '../lib/auth.js';

export const orderRoutes = new Hono();

orderRoutes.use('*', authenticate);

orderRoutes.get('/', async (c) => {
  const user = c.get('user');
  const orders = await query(
    `SELECT o.id, o.txn_id, o.amount_bdt, o.status, o.created_at, o.paid_at,
            o.niche_slug,
            p.code AS package_code, p.name AS package_name, p.name_bn AS package_name_bn,
            p.email_count, p.folder_count,
            n.name_en AS niche_name, n.name_bn AS niche_name_bn, n.icon AS niche_icon
     FROM orders o
     JOIN packages p ON p.code = o.package_code
     LEFT JOIN niches n ON n.slug = o.niche_slug
     WHERE o.user_id = $1
     ORDER BY o.created_at DESC`,
    [user.id]
  );
  return c.json({ orders });
});

orderRoutes.get('/:txnId', async (c) => {
  const user = c.get('user');
  const txnId = c.req.param('txnId');
  const orderRes = await query(
    `SELECT o.*, p.name AS package_name, p.name_bn AS package_name_bn
     FROM orders o JOIN packages p ON p.code = o.package_code
     WHERE o.txn_id = $1 AND o.user_id = $2`,
    [txnId, user.id]
  );
  if (!orderRes.length) return c.json({ error: 'Order not found' }, 404);
  const order = orderRes[0];

  if (order.status !== 'success') return c.json({ order, folders: [] });

  const folders = await query(
    `SELECT folder_code FROM order_folders WHERE order_id = $1 ORDER BY folder_code`,
    [order.id]
  );
  return c.json({ order, folders: folders.map(f => f.folder_code) });
});

orderRoutes.get('/:txnId/download/:folderCode', async (c) => {
  const user = c.get('user');
  const { txnId, folderCode } = c.req.param();

  const r = await query(
    `SELECT o.id, o.status FROM orders o
     JOIN order_folders f ON f.order_id = o.id
     WHERE o.txn_id = $1 AND o.user_id = $2 AND f.folder_code = $3`,
    [txnId, user.id, folderCode]
  );
  if (!r.length) return c.json({ error: 'Folder not in your order' }, 404);
  if (r[0].status !== 'success') return c.json({ error: 'Order not paid' }, 403);

  const url = await generateDownloadUrl(folderCode);

  await query(
    `INSERT INTO downloads (order_id, folder_code, ip, user_agent)
     VALUES ($1, $2, $3, $4)`,
    [r[0].id, folderCode,
     c.req.header('cf-connecting-ip') || c.req.header('x-forwarded-for') || '',
     (c.req.header('user-agent') || '').slice(0, 500)]
  );

  return c.json({ url, expiresIn: 30 * 24 * 60 * 60 });
});
