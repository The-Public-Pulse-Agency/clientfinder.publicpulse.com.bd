// Meta (Facebook) Pixel helper — wraps window.fbq with no-op fallback
// so calls don't throw when the pixel script is blocked or hasn't loaded.

const PIXEL_ID = '961831526820800';

export function trackPageView() {
  if (typeof window === 'undefined' || !window.fbq) return;
  window.fbq('track', 'PageView');
}

export function trackViewContent({ packageCode, packageName, value }) {
  if (typeof window === 'undefined' || !window.fbq) return;
  window.fbq('track', 'ViewContent', {
    content_ids: [packageCode],
    content_name: packageName,
    content_type: 'product',
    currency: 'BDT',
    value,
  });
}

export function trackInitiateCheckout({ packageCode, packageName, value }) {
  if (typeof window === 'undefined' || !window.fbq) return;
  window.fbq('track', 'InitiateCheckout', {
    content_ids: [packageCode],
    content_name: packageName,
    content_type: 'product',
    currency: 'BDT',
    value,
  });
}

export function trackPurchase({ packageCode, packageName, value, txnId }) {
  if (typeof window === 'undefined' || !window.fbq) return;
  // Pass eventID so Meta deduplicates against the server-side CAPI call
  // (functions/api/src/lib/meta-capi.js sends the same `purchase_<txnId>` ID).
  window.fbq(
    'track',
    'Purchase',
    {
      content_ids: [packageCode],
      content_name: packageName,
      content_type: 'product',
      currency: 'BDT',
      value,
      order_id: txnId,
    },
    { eventID: `purchase_${txnId}` }
  );
}

export { PIXEL_ID };
