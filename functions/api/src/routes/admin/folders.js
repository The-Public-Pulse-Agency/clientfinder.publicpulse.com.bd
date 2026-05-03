import { Hono } from 'hono';
import { query } from '../../lib/db.js';
import { generateUploadUrl, getFolderMetadata } from '../../lib/s3.js';

export const adminFoldersRoutes = new Hono();

adminFoldersRoutes.get('/', async (c) => {
  const folders = await query(`
    SELECT code, status, stock_cap, sold_count, email_count, size_bytes, s3_key, updated_at
    FROM folders ORDER BY code
  `);
  return c.json({ folders });
});

/**
 * Step 1: Get signed upload URL.
 * Frontend gets this URL, then uploads CSV directly to S3 (bypasses Lambda 6MB limit).
 */
adminFoldersRoutes.post('/:code/upload-url', async (c) => {
  const code = c.req.param('code').toUpperCase();
  const r = await query('SELECT code FROM folders WHERE code = $1', [code]);
  if (!r.length) return c.json({ error: 'Folder not found' }, 404);

  const { url, key } = await generateUploadUrl(code);
  return c.json({ uploadUrl: url, key });
});

/**
 * Step 2: After successful S3 upload, frontend calls this to record metadata.
 */
adminFoldersRoutes.post('/:code/upload-complete', async (c) => {
  const code = c.req.param('code').toUpperCase();
  const meta = await getFolderMetadata(code);
  if (!meta.exists) return c.json({ error: 'File not uploaded yet' }, 400);

  await query(
    `UPDATE folders SET s3_key = $1, size_bytes = $2 WHERE code = $3`,
    [meta.key, meta.size, code]
  );
  return c.json({ ok: true, size: meta.size });
});

adminFoldersRoutes.patch('/:code', async (c) => {
  const code = c.req.param('code').toUpperCase();
  const body = await c.req.json();

  const updates = [];
  const params = [];
  if (body.status !== undefined)      { params.push(body.status); updates.push(`status = $${params.length}`); }
  if (body.stock_cap !== undefined)   { params.push(body.stock_cap); updates.push(`stock_cap = $${params.length}`); }
  if (body.email_count !== undefined) { params.push(body.email_count); updates.push(`email_count = $${params.length}`); }

  if (!updates.length) return c.json({ ok: true });
  params.push(code);

  await query(
    `UPDATE folders SET ${updates.join(', ')}, updated_at = NOW() WHERE code = $${params.length}`,
    params
  );
  return c.json({ ok: true });
});

adminFoldersRoutes.get('/:code/info', async (c) => {
  const code = c.req.param('code').toUpperCase();
  const meta = await getFolderMetadata(code);
  return c.json(meta);
});
