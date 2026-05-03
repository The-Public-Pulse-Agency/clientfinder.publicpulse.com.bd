// Meta Conversions API (server-side events).
// Mirrors the browser Pixel events; dedup happens via shared event_id.
// Browser-only events get lost to ad-blockers/iOS — server-side closes that gap.
import crypto from 'node:crypto';
import { Resource } from 'sst';

const PIXEL_ID = process.env.META_PIXEL_ID || '961831526820800';
const ENDPOINT = `https://graph.facebook.com/v18.0/${PIXEL_ID}/events`;

// Hash PII per Meta's spec: lowercase, trim, SHA-256 hex.
function sha256(value) {
  if (!value) return undefined;
  return crypto.createHash('sha256').update(String(value).trim().toLowerCase()).digest('hex');
}

// Strip +880 / spaces, keep only digits — Meta wants country code + number.
function normalizePhone(phone) {
  if (!phone) return undefined;
  return String(phone).replace(/\D/g, '');
}

/**
 * Send one event to the Meta Conversions API.
 * Pass `eventId` matching the browser Pixel call so duplicates are merged.
 * Failures are swallowed (logged) — analytics must never break checkout.
 */
export async function sendMetaEvent({
  eventName,
  eventId,
  eventSourceUrl,
  customer = {},
  customData = {},
}) {
  const token = Resource.MetaConversionsApiToken?.value;
  if (!token) {
    console.warn('[meta-capi] no token configured, skipping');
    return;
  }
  const userData = {
    em: customer.email ? [sha256(customer.email)] : undefined,
    ph: customer.phone ? [sha256(normalizePhone(customer.phone))] : undefined,
    fn: customer.firstName ? [sha256(customer.firstName)] : undefined,
    ln: customer.lastName ? [sha256(customer.lastName)] : undefined,
    client_ip_address: customer.ip || undefined,
    client_user_agent: customer.userAgent || undefined,
    fbp: customer.fbp || undefined,
    fbc: customer.fbc || undefined,
  };
  // Drop undefined keys so the request body stays clean
  for (const k of Object.keys(userData)) if (userData[k] === undefined) delete userData[k];

  const payload = {
    data: [
      {
        event_name: eventName,
        event_time: Math.floor(Date.now() / 1000),
        event_id: eventId,
        event_source_url: eventSourceUrl,
        action_source: 'website',
        user_data: userData,
        custom_data: customData,
      },
    ],
  };

  try {
    const r = await fetch(`${ENDPOINT}?access_token=${encodeURIComponent(token)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const body = await r.text();
    if (!r.ok) {
      console.error('[meta-capi]', r.status, body.slice(0, 300));
    }
  } catch (err) {
    console.error('[meta-capi] fetch failed', err.message);
  }
}
