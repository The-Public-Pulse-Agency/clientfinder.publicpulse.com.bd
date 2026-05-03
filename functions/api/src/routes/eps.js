import { Hono } from 'hono';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query, sql } from '../lib/db.js';
import { initPayment, verifyPayment, verifyIpnSignature, generateTxnId } from '../lib/eps.js';
import { generateDownloadUrl } from '../lib/s3.js';
import { sendDeliveryEmail } from '../lib/email.js';
import { sendMetaEvent } from '../lib/meta-capi.js';
import { signToken, setSessionCookie, verifyToken } from '../lib/auth.js';

export const epsRoutes = new Hono();

// For logged-in repeat buyers we resolve the user from their Bearer token,
// so name / email / password are optional. Anonymous buyers still need
// the full account form (we create their account at this step).
const initSchema = z.object({
  name:        z.string().min(2).max(120).optional(),
  email:       z.string().email().max(180).optional(),
  phone:       z.string().regex(/^\d{10}$/),
  password:    z.string().min(6).max(120).optional(),
  packageCode: z.enum(['newbie', 'standard', 'professional']),
  promoCode:   z.string().optional(),
  // Customer's selected freelance niche from the landing-page picker.
  // Optional for resilience — falls through to NULL on the order row.
  nicheSlug:   z.string().regex(/^[a-z0-9-]{1,48}$/).optional(),
});

epsRoutes.post('/init', async (c) => {
  const body = await c.req.json();
  const parsed = initSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Invalid input', details: parsed.error.flatten() }, 400);
  const { name, email, phone, password, packageCode, promoCode, nicheSlug } = parsed.data;

  // Optional auth: if a valid Bearer token is present, treat this as a
  // logged-in repeat purchase and skip the full signup form. Stale tokens
  // are silently ignored — we'd rather let the customer keep buying as a
  // guest than block them at checkout.
  const bearer = (c.req.header('authorization') || '').replace(/^Bearer\s+/i, '');
  const claims = verifyToken(bearer);
  const authUser = claims ? { id: claims.sub, role: claims.role, email: claims.email } : null;

  // Anonymous buyers must give us the whole account form so we can create them.
  if (!authUser && (!name || !email || !password)) {
    return c.json({ error: 'Missing account fields' }, 400);
  }

  const pkgRes = await query(
    'SELECT * FROM packages WHERE code = $1 AND is_active = TRUE',
    [packageCode]
  );
  const pkg = pkgRes[0];
  if (!pkg) return c.json({ error: 'Invalid package' }, 400);

  // Apply promo
  let amount = pkg.price_bdt;
  let appliedPromo = null;
  if (promoCode) {
    const promo = await query(
      `SELECT * FROM promo_codes WHERE code = $1 AND is_active = TRUE
       AND (expires_at IS NULL OR expires_at > NOW())
       AND (max_uses IS NULL OR uses_count < max_uses)`,
      [promoCode.toUpperCase()]
    );
    if (promo.length) {
      amount = Math.round(pkg.price_bdt * (1 - promo[0].discount_percent / 100));
      appliedPromo = promo[0].code;
    }
  }

  // Resolve the user: authenticated → use their row; anonymous → find or create.
  let userRow;
  let resolvedName = name;
  let resolvedEmail = email;
  if (authUser) {
    const r = await query(
      'SELECT id, name, email, role FROM users WHERE id = $1',
      [authUser.id]
    );
    if (!r.length) return c.json({ error: 'User no longer exists' }, 401);
    userRow = { id: r[0].id, role: r[0].role };
    resolvedName  = r[0].name;
    resolvedEmail = r[0].email;
  } else {
    const existing = await query('SELECT id, role FROM users WHERE email = $1', [email]);
    if (existing.length) {
      userRow = existing[0];
    } else {
      const hash = await bcrypt.hash(password, 10);
      const r = await query(
        `INSERT INTO users (name, email, phone, password_hash)
         VALUES ($1, $2, $3, $4) RETURNING id, role`,
        [name, email, '+880' + phone, hash]
      );
      userRow = r[0];
    }
  }

  // Validate niche if supplied — one extra DB round-trip but cheap and
  // protects us from arbitrary FK violations from a forged client.
  let validNiche = null;
  if (nicheSlug) {
    const n = await query('SELECT slug FROM niches WHERE slug = $1 AND active = TRUE', [nicheSlug]);
    if (n.length) validNiche = n[0].slug;
  }

  // Create pending order
  const txnId = generateTxnId();
  const ip = c.req.header('cf-connecting-ip') || c.req.header('x-forwarded-for') || '';
  const orderRes = await query(
    `INSERT INTO orders (user_id, package_code, txn_id, amount_bdt, promo_code, customer_phone, customer_ip, niche_slug)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
    [userRow.id, packageCode, txnId, amount, appliedPromo, '+880' + phone, ip, validNiche]
  );

  // EPS rejects callbacks not under the merchant's registered domain
  // (publicpulse.com.bd). Send the user back to the static site, which then
  // calls /api/eps/finalize to process the order server-side.
  const apiUrl = c.req.url.split('/api/')[0];
  const siteUrl = process.env.SITE_URL || apiUrl;

  try {
    const epsResult = await initPayment({
      orderId: orderRes[0].id,
      txnId,
      amount,
      customer: { name: resolvedName, email: resolvedEmail, phone: '+880' + phone },
      productName: pkg.name + ' Pack',
      urls: {
        success: `${siteUrl}/payment/success`,
        fail:    `${siteUrl}/payment/failed`,
        cancel:  `${siteUrl}/payment/cancelled`,
        ipn:     `${apiUrl}/api/eps/ipn`,
      },
    });

    await query(
      'UPDATE orders SET eps_session_id = $1 WHERE id = $2',
      [epsResult.sessionId, orderRes[0].id]
    );

    return c.json({
      success: true,
      txnId,
      redirectUrl: epsResult.gatewayPageURL,
    });
  } catch (err) {
    const epsBody = err.response?.data;
    const detail = epsBody?.errorMessage
      || epsBody?.ErrorMessage
      || epsBody?.message
      || (typeof epsBody === 'string' ? epsBody : null)
      || err.message;
    console.error('[eps init]', epsBody || err.message);
    return c.json({ error: `Payment initialization failed — ${detail}` }, 500);
  }
});

// Frontend-triggered finalization. EPS redirects the browser to the static
// site after payment; the success page calls this to verify with EPS and
// run the folder-assignment + email flow.
epsRoutes.post('/finalize', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const txnId = body.txnId || body.merchantTransactionId;
  if (!txnId) return c.json({ error: 'missing_txn' }, 400);
  try {
    await processPaymentSuccess(txnId);
    // Return order summary + session token so the frontend can:
    //  1. Fire Pixel Purchase with real value + content_ids
    //  2. Auto-log-in the buyer (no cookie hand-off needed across the
    //     EPS redirect) — third-party cookies on the API origin can't
    //     be relied on.
    const rows = await query(
      `SELECT o.txn_id, o.amount_bdt, o.package_code,
              p.name AS package_name,
              u.id AS user_id, u.name AS user_name, u.email AS user_email, u.role
       FROM orders o
       JOIN packages p ON p.code = o.package_code
       JOIN users u ON u.id = o.user_id
       WHERE o.txn_id = $1`,
      [txnId]
    );
    const o = rows[0] || {};
    let token = null;
    if (o.user_id) {
      const tokenUser = { id: o.user_id, role: o.role, email: o.user_email };
      token = signToken(tokenUser);
      setSessionCookie(c, token);
    }
    return c.json({
      ok: true,
      txnId,
      packageCode: o.package_code,
      packageName: o.package_name,
      amountBdt: o.amount_bdt,
      token,
      user: o.user_id ? { id: o.user_id, name: o.user_name, email: o.user_email, role: o.role } : null,
    });
  } catch (err) {
    console.error('[eps finalize]', err.message);
    return c.json({ error: 'verification_failed', message: err.message }, 400);
  }
});

epsRoutes.get('/success', async (c) => {
  const txnId = c.req.query('txnId') || c.req.query('merchantTransactionId');
  const sessionId = c.req.query('sessionId');
  const siteUrl = process.env.SITE_URL || '/';

  if (!txnId) return c.redirect(`${siteUrl}/payment/failed?reason=missing_txn`);

  try {
    await processPaymentSuccess(txnId, sessionId);
    return c.redirect(`${siteUrl}/payment/success?txn=${encodeURIComponent(txnId)}`);
  } catch (err) {
    console.error('[eps success]', err);
    return c.redirect(`${siteUrl}/payment/failed?reason=verification`);
  }
});

epsRoutes.get('/fail', async (c) => {
  const txnId = c.req.query('txnId') || c.req.query('merchantTransactionId');
  const siteUrl = process.env.SITE_URL || '/';
  if (txnId) {
    await query(
      `UPDATE orders SET status = 'failed' WHERE txn_id = $1 AND status = 'pending'`,
      [txnId]
    );
  }
  return c.redirect(`${siteUrl}/payment/failed?txn=${encodeURIComponent(txnId || '')}`);
});

epsRoutes.get('/cancel', async (c) => {
  const txnId = c.req.query('txnId') || c.req.query('merchantTransactionId');
  const siteUrl = process.env.SITE_URL || '/';
  if (txnId) {
    await query(
      `UPDATE orders SET status = 'cancelled' WHERE txn_id = $1 AND status = 'pending'`,
      [txnId]
    );
  }
  return c.redirect(`${siteUrl}/payment/cancelled?txn=${encodeURIComponent(txnId || '')}`);
});

epsRoutes.post('/ipn', async (c) => {
  try {
    const body = await c.req.json();
    if (!verifyIpnSignature(body)) {
      return c.text('INVALID_SIGNATURE', 401);
    }
    const { merchantTransactionId, sessionId, status } = body;
    if (status === 'SUCCESS') {
      await processPaymentSuccess(merchantTransactionId, sessionId);
    } else if (status === 'FAILED') {
      await query(
        `UPDATE orders SET status = 'failed' WHERE txn_id = $1 AND status = 'pending'`,
        [merchantTransactionId]
      );
    }
    return c.text('OK');
  } catch (err) {
    console.error('[eps ipn]', err);
    return c.text('ERROR', 500);
  }
});

/**
 * Idempotent payment success processing.
 * Uses Neon's transaction() to atomically transition order + assign folders.
 */
async function processPaymentSuccess(txnId, sessionId) {
  // 1. Verify with EPS server-side
  const verification = await verifyPayment({ txnId, sessionId });
  if (!verification.valid) throw new Error('EPS verification failed');

  // 2. Atomic transition (Neon transaction)
  const orderRows = await query(
    `SELECT o.*, u.email, u.name, p.name AS package_name, p.folder_count
     FROM orders o
     JOIN users u ON u.id = o.user_id
     JOIN packages p ON p.code = o.package_code
     WHERE o.txn_id = $1`,
    [txnId]
  );
  if (!orderRows.length) throw new Error('Order not found');
  const order = orderRows[0];
  if (order.status !== 'pending') return; // already processed

  // Pick available folders
  const folders = await query(
    `SELECT code FROM folders
     WHERE status = 'available'
       AND (stock_cap IS NULL OR sold_count < stock_cap)
     ORDER BY sold_count ASC, code ASC
     LIMIT $1`,
    [order.folder_count]
  );
  if (folders.length < order.folder_count) {
    throw new Error('Not enough folders in stock');
  }

  // Use transaction for atomic update
  const stmts = [
    sql`UPDATE orders SET status = 'success', paid_at = NOW() WHERE id = ${order.id} AND status = 'pending'`,
  ];
  for (const f of folders) {
    stmts.push(sql`INSERT INTO order_folders (order_id, folder_code) VALUES (${order.id}, ${f.code}) ON CONFLICT DO NOTHING`);
    stmts.push(sql`UPDATE folders SET sold_count = sold_count + 1 WHERE code = ${f.code}`);
  }
  if (order.promo_code) {
    stmts.push(sql`UPDATE promo_codes SET uses_count = uses_count + 1 WHERE code = ${order.promo_code}`);
  }
  await sql.transaction(stmts);

  // 3. Side effects below are best-effort. The order is already committed
  // as 'success' above; a missing email or signed URL must not surface as
  // a payment failure to the customer (they can still download from the
  // dashboard). Log and move on.
  try {
    const downloads = await Promise.all(
      folders.map(async (f) => ({
        folder: f.code,
        url: await generateDownloadUrl(f.code),
      }))
    );
    await sendDeliveryEmail({
      to: order.email,
      name: order.name,
      packageName: order.package_name,
      txnId,
      downloads,
    });
  } catch (err) {
    console.error('[post-success side effect failed]', txnId, err.message);
  }

  // Server-side Purchase event for Meta CAPI. Same event_id as the browser
  // Pixel call so Meta dedupes. Best-effort — ad analytics never block
  // a successful payment.
  try {
    await sendMetaEvent({
      eventName: 'Purchase',
      eventId: `purchase_${txnId}`,
      eventSourceUrl: `${process.env.SITE_URL || ''}/payment/success`,
      customer: {
        email: order.email,
        phone: order.customer_phone,
        ip: order.customer_ip,
      },
      customData: {
        currency: 'BDT',
        value: order.amount_bdt,
        content_ids: [order.package_code],
        content_name: order.package_name,
        content_type: 'product',
        order_id: txnId,
      },
    });
  } catch (err) {
    console.error('[meta-capi purchase]', txnId, err.message);
  }
}
