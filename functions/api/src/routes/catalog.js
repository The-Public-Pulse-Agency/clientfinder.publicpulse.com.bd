import { Hono } from 'hono';
import { query } from '../lib/db.js';

export const catalogRoutes = new Hono();

// Slow-changing catalog. Cache aggressively at the edge so a 500k-DAU
// burst hits CloudFront, not the Lambda or Neon. SWR keeps responses warm.
const CATALOG_CACHE = 'public, s-maxage=300, stale-while-revalidate=600';
// Fast-changing social-proof number. 15s edge TTL keeps origin load flat
// regardless of traffic; client polls every 8s but mostly gets cache hits.
const STATS_CACHE = 'public, s-maxage=15, stale-while-revalidate=30';

catalogRoutes.get('/packages', async (c) => {
  const packages = await query(
    `SELECT code, name, name_bn, price_bdt, was_price_bdt, email_count, folder_count
     FROM packages WHERE is_active = TRUE ORDER BY sort_order`
  );
  c.header('Cache-Control', CATALOG_CACHE);
  return c.json({ packages });
});

catalogRoutes.get('/niches', async (c) => {
  const niches = await query(
    `SELECT slug, name_en, name_bn, icon, group_label, sort_order
     FROM niches WHERE active = TRUE ORDER BY sort_order, name_en`
  );
  c.header('Cache-Control', CATALOG_CACHE);
  return c.json({ niches });
});

catalogRoutes.get('/folders', async (c) => {
  const folders = await query(
    `SELECT code, status, email_count, sold_count, stock_cap FROM folders ORDER BY code`
  );
  c.header('Cache-Control', CATALOG_CACHE);
  return c.json({ folders });
});

catalogRoutes.get('/stats', async (c) => {
  const today = await query(
    `SELECT COUNT(*)::int AS sales FROM orders
     WHERE status = 'success' AND paid_at >= CURRENT_DATE`
  );
  const total = await query(
    `SELECT COUNT(DISTINCT user_id)::int AS customers FROM orders WHERE status = 'success'`
  );
  c.header('Cache-Control', STATS_CACHE);
  return c.json({
    todaySales: today[0].sales,
    totalCustomers: total[0].customers,
    // Random per-edge-cache-bucket — enough variation to feel live without
    // hammering the origin.
    liveViewers: 2400 + Math.floor(Math.random() * 800),
  });
});
