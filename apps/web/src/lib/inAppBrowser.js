// Detect Meta in-app browsers (Facebook, Instagram, Messenger, Threads).
// These webviews break:
//   - third-party cookies (auth, payment session continuity)
//   - new-tab popups (some payment flows)
//   - cross-domain redirects with strict referrer checking
//   - Apple/Google Pay buttons
// Best fix: get the user out into the real browser BEFORE checkout.

export function detectInAppBrowser(ua = navigator.userAgent || '') {
  // Facebook app:        FBAN/FBIOS or FBAN/FB4A or FBAV/<ver>
  // Instagram app:       Instagram <ver>
  // Messenger iOS:       FBAN/MessengerForiOS
  // Messenger Lite:      FB_IAB / FB4A
  // Threads:             Barcelona <ver>  (Meta Threads UA marker)
  const isFB        = /\bFBAN\b|\bFBAV\b|\bFB_IAB\b|\bFB4A\b/i.test(ua);
  const isInstagram = /\bInstagram\b/i.test(ua);
  const isMessenger = /\bMessenger\b|MessengerForiOS|MessengerLiteForiOS/i.test(ua);
  const isThreads   = /\bBarcelona\b/i.test(ua);
  // Generic webview hints — useful if the user is in TikTok / LinkedIn /
  // Twitter app too. We treat these the same as Meta apps for safety.
  const isOtherInApp = /\bTikTok\b|\bLinkedInApp\b|\bTwitter\b|\bGSA\b/i.test(ua);

  const isIOS     = /\b(iPhone|iPad|iPod)\b/.test(ua);
  const isAndroid = /\bAndroid\b/i.test(ua);

  return {
    inApp: isFB || isInstagram || isMessenger || isThreads || isOtherInApp,
    source: isFB ? 'facebook' : isInstagram ? 'instagram' : isMessenger ? 'messenger' : isThreads ? 'threads' : isOtherInApp ? 'other' : null,
    platform: isIOS ? 'ios' : isAndroid ? 'android' : 'other',
  };
}

// Build the best "open in real browser" URL for a given target URL.
// Android: `intent://...` deep-links straight into Chrome.
// iOS: no reliable scheme to force Safari from a Meta webview, so we copy
//      the URL and tell the user to paste it (or use the "..." menu).
export function externalBrowserUrl(targetUrl, platform) {
  const u = new URL(targetUrl);
  if (platform === 'android') {
    // Strip protocol from URL for the intent:// fragment; force Chrome
    // package, fall back to default browser if Chrome isn't installed.
    const noScheme = `${u.host}${u.pathname}${u.search}${u.hash}`;
    return `intent://${noScheme}#Intent;scheme=${u.protocol.replace(':', '')};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(targetUrl)};end`;
  }
  // iOS / desktop / other: best we can return is the original URL.
  return targetUrl;
}
