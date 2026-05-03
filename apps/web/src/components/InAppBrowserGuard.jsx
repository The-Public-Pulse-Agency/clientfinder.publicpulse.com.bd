import { useEffect, useMemo, useState } from 'react';
import { detectInAppBrowser, externalBrowserUrl } from '../lib/inAppBrowser';

const DISMISS_KEY = 'cfbd_iab_dismissed_v1';

// Two surfaces:
//   - <InAppBrowserGuard mode="block"/>  → full-screen modal that blocks
//     interaction. Use on /checkout — the FB webview can't carry the EPS
//     payment session through.
//   - <InAppBrowserGuard mode="banner"/> → small dismissible top banner.
//     Use on landing/pricing so users self-correct before they ever click
//     "buy."
export function InAppBrowserGuard({ mode = 'banner' }) {
  const [dismissed, setDismissed] = useState(false);
  const [copied, setCopied] = useState(false);

  const env = useMemo(() => detectInAppBrowser(), []);
  const targetUrl = typeof window !== 'undefined' ? window.location.href : '';
  const externalUrl = externalBrowserUrl(targetUrl, env.platform);

  useEffect(() => {
    if (mode === 'banner') {
      try { setDismissed(sessionStorage.getItem(DISMISS_KEY) === '1'); } catch {}
    }
  }, [mode]);

  if (!env.inApp) return null;
  if (mode === 'banner' && dismissed) return null;

  const dismiss = () => {
    setDismissed(true);
    try { sessionStorage.setItem(DISMISS_KEY, '1'); } catch {}
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback: a temporary textarea
      const ta = document.createElement('textarea');
      ta.value = targetUrl; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch {}
      document.body.removeChild(ta);
    }
  };

  const sourceLabel = env.source === 'facebook' ? 'Facebook'
                    : env.source === 'instagram' ? 'Instagram'
                    : env.source === 'messenger' ? 'Messenger'
                    : env.source === 'threads' ? 'Threads'
                    : 'এই app';

  if (mode === 'banner') {
    return (
      <div className="bg-amber-500 text-slate-900 text-sm">
        <div className="max-w-6xl mx-auto px-4 py-2.5 flex items-center gap-3">
          <span className="text-base shrink-0">⚠️</span>
          <div className="flex-1 leading-snug">
            <strong>{sourceLabel} browser</strong> এ payment কাজ করবে না।
            {' '}
            {env.platform === 'android' ? (
              <a href={externalUrl} className="underline font-bold">Chrome এ open করুন →</a>
            ) : (
              <button onClick={copyLink} className="underline font-bold">
                {copied ? '✓ Link copied — Safari এ paste করুন' : 'Link copy করে Safari এ open করুন'}
              </button>
            )}
          </div>
          <button onClick={dismiss} aria-label="Dismiss" className="shrink-0 w-7 h-7 grid place-items-center rounded hover:bg-amber-600/30 transition">
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M6 6l12 12M6 18L18 6" strokeLinecap="round"/></svg>
          </button>
        </div>
      </div>
    );
  }

  // mode="block" → full-screen modal that prevents the user from getting
  // stuck inside the in-app browser at the payment step.
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-slate-900/85 backdrop-blur-sm p-4 welcome-fade">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden welcome-pop">
        <div className="bg-gradient-to-br from-red-500 to-red-700 text-white px-6 pt-7 pb-8 text-center relative overflow-hidden">
          <div className="absolute inset-0 opacity-30" style={{ background: 'radial-gradient(circle at 50% 0%, rgba(255,255,255,0.4) 0%, transparent 60%)' }}/>
          <div className="relative">
            <div className="text-4xl mb-2">🔒</div>
            <h2 className="text-xl font-bold leading-tight">{sourceLabel} browser এ payment হবে না</h2>
            <p className="text-sm text-white/85 mt-2">Bangladesh-এর payment gateway এই in-app browser এ block হয়। সঠিক browser এ open করলে ৬০ সেকেন্ডে কেনা শেষ।</p>
          </div>
        </div>

        <div className="p-6 space-y-3">
          {env.platform === 'android' ? (
            <>
              <a
                href={externalUrl}
                className="flex items-center justify-center gap-2 w-full bg-red-500 hover:bg-red-600 text-white font-bold py-3.5 rounded-xl transition shadow-lg shadow-red-500/30"
              >
                🌐 Chrome এ open করুন
              </a>
              <p className="text-[12px] text-slate-500 text-center leading-relaxed">
                Chrome না থাকলে — উপরে ডান দিকে <strong>"⋮"</strong> menu → <strong>"Open in external browser"</strong> এ tap করুন।
              </p>
            </>
          ) : (
            <>
              <button
                onClick={copyLink}
                className="flex items-center justify-center gap-2 w-full bg-red-500 hover:bg-red-600 text-white font-bold py-3.5 rounded-xl transition shadow-lg shadow-red-500/30"
              >
                {copied ? '✓ Link copied!' : '📋 Link copy করুন'}
              </button>
              <ol className="text-[13px] text-slate-700 leading-relaxed space-y-1.5 bg-slate-50 border border-slate-200 rounded-xl p-4 list-decimal list-inside">
                <li>উপরের button থেকে link copy করুন</li>
                <li><strong>Safari</strong> open করুন</li>
                <li>Address bar এ paste করে enter চাপুন</li>
              </ol>
              <p className="text-[12px] text-slate-500 text-center leading-relaxed">
                অথবা — উপরে ডান দিকে <strong>"⋯"</strong> menu → <strong>"Open in Safari"</strong> এ tap করুন।
              </p>
            </>
          )}

          <div className="pt-2 border-t border-slate-100 text-center">
            <a href="https://wa.me/8801XXXXXXXXX" className="text-xs text-slate-500 hover:text-red-500">
              সমস্যা হচ্ছে? WhatsApp এ message করুন
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
