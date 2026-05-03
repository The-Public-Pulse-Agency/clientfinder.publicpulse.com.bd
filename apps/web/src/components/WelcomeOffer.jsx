import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { trackInitiateCheckout } from '../lib/pixel';
import { useAuth } from '../lib/auth';

const SHOWN_KEY = 'cfbd_welcome_offer_shown';
const TRIGGER_DELAY_MS = 25_000;
const NEWBIE_PRICE = 99;
const NEWBIE_WAS = 2500;

/**
 * One-shot first-visit offer popup. Shows on either:
 *   - exit intent (cursor leaves viewport top), or
 *   - 25s on page,
 * whichever comes first. Suppressed for the rest of the browser session
 * once seen or dismissed. Promotes the Newbie pack honestly — no fake
 * countdowns or "last chance" gaslighting.
 */
export function WelcomeOffer() {
  const [open, setOpen] = useState(false);
  const { user, loading: authLoading } = useAuth() || {};

  useEffect(() => {
    // Skip the first-visit popup for users who already have an account —
    // they're not first-visit and the offer is targeted at the cold pool.
    if (authLoading || user) return;
    if (sessionStorage.getItem(SHOWN_KEY)) return;

    let armed = true;
    const show = () => {
      if (!armed) return;
      armed = false;
      setOpen(true);
      sessionStorage.setItem(SHOWN_KEY, '1');
    };

    const onMouseLeave = (e) => {
      // Only fire on top exit (intent to leave the page)
      if (e.clientY <= 0) show();
    };
    const timer = setTimeout(show, TRIGGER_DELAY_MS);
    document.addEventListener('mouseleave', onMouseLeave);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('mouseleave', onMouseLeave);
    };
  }, [user, authLoading]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open]);

  if (!open) return null;

  const handleClaim = () => {
    trackInitiateCheckout({ packageCode: 'newbie', packageName: 'Newbie', value: NEWBIE_PRICE });
    setOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center p-4 bg-slate-900/70 backdrop-blur-sm welcome-fade"
      onClick={() => setOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-title"
    >
      <div
        className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden welcome-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close"
          className="absolute top-3 right-3 z-10 w-8 h-8 grid place-items-center rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 transition"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M6 6l12 12M6 18L18 6" strokeLinecap="round"/></svg>
        </button>

        {/* Top accent */}
        <div className="bg-gradient-to-br from-red-500 to-red-700 text-white px-6 pt-6 pb-12 text-center relative overflow-hidden">
          <div className="absolute inset-0 opacity-30" style={{ background: 'radial-gradient(circle at 50% 0%, rgba(255,255,255,0.4) 0%, transparent 60%)' }}/>
          <div className="relative">
            <span className="inline-flex items-center gap-2 px-3 py-1 bg-white/15 border border-white/20 rounded-full text-[11px] en font-bold tracking-widest uppercase mb-3">
              <span className="w-1.5 h-1.5 bg-yellow-300 rounded-full pulse-dot"/>
              First Visit Offer
            </span>
            <h2 id="welcome-title" className="text-2xl md:text-3xl font-extrabold leading-tight tracking-tight mb-2">
              স্বাগতম! শুরু করুন <span className="text-yellow-300">মাত্র ৯৯ টাকায়</span>
            </h2>
            <p className="text-sm text-white/85">
              Newbie pack — ১ লাখ active B2B contact · Upwork / Fiverr ছাড়াই প্রথম paying client খুঁজে নিন।
            </p>
          </div>
        </div>

        <div className="px-6 -mt-7 relative">
          <div className="bg-white border-2 border-red-500 rounded-2xl p-5 shadow-xl shadow-red-500/20 text-center">
            <div className="text-[10px] en font-extrabold tracking-widest uppercase text-slate-400 mb-1">Newbie Pack</div>
            <div className="flex items-center justify-center gap-2 mb-1">
              <span className="text-sm text-slate-400 line-through font-semibold">{NEWBIE_WAS.toLocaleString()} টাকা</span>
              <span className="bg-green-50 text-green-600 text-[10px] font-extrabold px-2 py-0.5 rounded">{Math.round((1 - NEWBIE_PRICE / NEWBIE_WAS) * 100)}% off</span>
            </div>
            <div className="font-extrabold tracking-tight text-red-500"><span className="en text-5xl">{NEWBIE_PRICE}</span> <span className="text-2xl">টাকা</span></div>
            <div className="text-xs text-slate-500 mt-1">one-time · lifetime download access</div>
          </div>
        </div>

        <div className="p-6 space-y-2.5 text-sm">
          <Bullet>Active mailbox check করা · bounce free</Bullet>
          <Bullet>৬০ সেকেন্ডে instant CSV download</Bullet>
          <Bullet>One-time payment · lifetime download access</Bullet>
        </div>

        <div className="px-6 pb-6">
          <Link
            to="/checkout?pkg=newbie"
            onClick={handleClaim}
            className="block text-center w-full bg-red-500 hover:bg-red-600 text-white font-bold py-3.5 rounded-xl transition shadow-lg shadow-red-500/30"
          >
            ৯৯ টাকায় এখনই শুরু করুন →
          </Link>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="block text-center w-full text-xs text-slate-400 hover:text-slate-600 mt-3 transition"
          >
            না, পরে দেখব
          </button>
        </div>
      </div>
    </div>
  );
}

function Bullet({ children }) {
  return (
    <div className="flex items-start gap-2">
      <svg className="w-4 h-4 text-green-500 shrink-0 mt-0.5" viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd"/>
      </svg>
      <span className="text-slate-700">{children}</span>
    </div>
  );
}
