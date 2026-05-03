import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Logo } from '../components/Logo';
import { api } from '../api/client';
import { trackViewContent, trackInitiateCheckout } from '../lib/pixel';
import { getNiche, setNiche as persistNiche } from '../lib/niche';
import { InAppBrowserGuard } from '../components/InAppBrowserGuard';
import { useAuth } from '../lib/auth';

export function Checkout() {
  const [params] = useSearchParams();
  const pkgCode = params.get('pkg') || 'standard';
  const urlNiche = params.get('niche');
  const [nicheSlug] = useState(urlNiche || getNiche());
  const auth = useAuth();
  const isLoggedIn = !!auth?.user;
  const [pkg, setPkg] = useState(null);
  const [niche, setNiche] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', terms: true });
  const [promoCode, setPromoCode] = useState('');
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [showPromo, setShowPromo] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (urlNiche) persistNiche(urlNiche);
  }, [urlNiche]);

  // Hydrate the form once auth resolves — signed-in customers shouldn't
  // re-type their identity for repeat purchases.
  useEffect(() => {
    if (!auth?.user) return;
    setForm(f => ({
      ...f,
      name:  f.name  || auth.user.name  || '',
      email: f.email || auth.user.email || '',
      // server stores phone as "+880XXXXXXXXXX"; UI captures only the 10 digits
      phone: f.phone || (auth.user.phone || '').replace(/^\+?880/, '').replace(/\D/g, '').slice(0, 10),
    }));
  }, [auth?.user]);

  useEffect(() => {
    api.packages().then(r => {
      const found = r.packages.find(p => p.code === pkgCode) || r.packages.find(p => p.code === 'standard');
      setPkg(found);
      if (found) trackViewContent({ packageCode: found.code, packageName: found.name, value: found.price_bdt });
    });
    if (nicheSlug) {
      api.niches().then(r => setNiche(r.niches.find(n => n.slug === nicheSlug) || null));
    }
  }, [pkgCode, nicheSlug]);

  if (!pkg) return (
    <div className="min-h-screen grid place-items-center bg-slate-50">
      <div className="flex items-center gap-3 text-slate-500">
        <span className="w-5 h-5 border-2 border-slate-300 border-t-red-500 rounded-full animate-spin"/>
        <span className="text-sm">Loading…</span>
      </div>
    </div>
  );

  const finalAmount = appliedPromo ? Math.round(pkg.price_bdt * (1 - appliedPromo.discount / 100)) : pkg.price_bdt;
  const savings = (pkg.was_price_bdt || pkg.price_bdt) - finalAmount;
  // Logged-in users skip the password — they already have an account.
  const formValid = form.name && form.email && form.phone && form.terms && (isLoggedIn || form.password);

  const applyPromo = () => {
    const codes = { EID25: 25, NEW10: 10, PUBLIC50: 50 };
    const code = promoCode.trim().toUpperCase();
    if (codes[code]) {
      setAppliedPromo({ code, discount: codes[code] });
      setError('');
    } else if (code) setError('Invalid promo code');
  };

  const handlePay = async (e) => {
    e?.preventDefault();
    setError('');
    if (!form.terms) return setError('Terms accept করুন');
    if (!/^\d{10}$/.test(form.phone)) return setError('সঠিক ১০ digit মোবাইল number দিন');
    setLoading(true);
    try {
      trackInitiateCheckout({ packageCode: pkg.code, packageName: pkg.name, value: finalAmount });
      // Build a clean payload — never send empty strings, the server's Zod
      // schema treats "" as a real value and fails its min-length checks.
      // Logged-in users skip name/email/password entirely; the server
      // resolves them from the Bearer token in lib/auth.js.
      const payload = {
        packageCode: pkg.code,
        phone: form.phone,
      };
      if (appliedPromo?.code) payload.promoCode = appliedPromo.code;
      if (nicheSlug)          payload.nicheSlug = nicheSlug;
      if (!isLoggedIn) {
        payload.name     = form.name;
        payload.email    = form.email;
        payload.password = form.password;
      }
      const r = await api.initPayment(payload);
      window.location.href = r.redirectUrl;
    } catch (err) {
      setError(err.message || 'Payment initialization failed');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-32 lg:pb-12">
      {/* Hard block: FB / IG / Messenger webviews can't carry the EPS
          payment session. Show a modal forcing the user out into a real
          browser before they reach the gateway. */}
      <InAppBrowserGuard mode="block"/>

      {/* Sticky top bar */}
      <nav className="sticky top-0 z-30 bg-white/85 backdrop-blur-xl border-b border-slate-200/70">
        <div className="max-w-2xl mx-auto px-5 h-14 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 text-slate-700 hover:text-slate-900 transition group">
            <span className="grid place-items-center w-8 h-8 rounded-full bg-slate-100 group-hover:bg-slate-200 transition text-base">←</span>
            <Logo size="sm"/>
          </Link>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-green-50 border border-green-200 text-[11px] font-bold en text-green-700">
            <span className="w-1.5 h-1.5 bg-green-500 rounded-full pulse-dot"/>
            SSL · 256-bit
          </div>
        </div>
        <div className="h-0.5 bg-slate-100">
          <div className="h-full w-[66%] bg-gradient-to-r from-red-600 via-red-500 to-red-400 rounded-r-full"/>
        </div>
      </nav>

      <main className="max-w-2xl mx-auto px-4 sm:px-5 pt-5 sm:pt-7">
        {/* Page heading */}
        <div className="px-1 mb-4 fade-in-up">
          <p className="en text-[11px] font-bold tracking-[0.18em] uppercase text-red-500">Checkout · Step 2 of 3</p>
          <h1 className="heading-bn text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">Almost yours.</h1>
          <p className="text-sm text-slate-500 mt-1">৬০ সেকেন্ডে CSV আপনার ইমেইলে পৌঁছাবে।</p>
        </div>

        {/* Hero order card */}
        <div className="relative overflow-hidden rounded-2xl bg-slate-900 text-white p-6 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.5)] fade-in-up-delay-1">
          <div className="absolute -top-20 -right-20 w-56 h-56 rounded-full blur-3xl opacity-50 orb-drift" style={{ background: 'radial-gradient(circle, rgba(211,47,47,0.6) 0%, transparent 70%)' }}/>
          <div className="absolute inset-0 opacity-[0.05]" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,1) 1px, transparent 1px)', backgroundSize: '28px 28px' }}/>

          <div className="relative">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="en inline-block text-[10px] font-extrabold tracking-[0.2em] uppercase px-2 py-0.5 rounded-full bg-red-500/20 border border-red-500/30 text-red-300">{pkg.name} Pack</span>
                  {niche && (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2 py-0.5 rounded-full bg-white/10 border border-white/20 text-white/90">
                      <span>{niche.icon}</span>
                      <span>{niche.name_en}</span>
                    </span>
                  )}
                </div>
                <h2 className="text-2xl sm:text-[26px] font-bold mt-2 leading-tight">{pkg.name_bn}</h2>
                <p className="text-sm text-white/55 mt-1">{pkg.folder_count}টি ফোল্ডার · CSV format</p>
              </div>
              <Link to="/" className="shrink-0 text-[11px] en font-semibold text-white/60 hover:text-white underline underline-offset-4 decoration-white/30 hover:decoration-white">Change</Link>
            </div>

            <div className="mt-5 pt-5 border-t border-white/10 space-y-2 text-sm">
              <Line label={`${pkg.name} Pack`} value={`${(pkg.was_price_bdt || pkg.price_bdt).toLocaleString()} টাকা`} dark/>
              {pkg.was_price_bdt && <Line label={`Launch Discount (${Math.round((1 - pkg.price_bdt / pkg.was_price_bdt) * 100)}%)`} value={`−${(pkg.was_price_bdt - pkg.price_bdt).toLocaleString()} টাকা`} discount dark/>}
              {appliedPromo && <Line label={`Promo: ${appliedPromo.code} (${appliedPromo.discount}%)`} value={`−${(pkg.price_bdt - finalAmount).toLocaleString()} টাকা`} discount dark/>}
            </div>

            <div className="relative mt-4 pt-4 border-t border-white/10 flex items-baseline justify-between">
              <span className="text-sm text-white/70">আপনি দিচ্ছেন</span>
              <div className="text-right">
                {savings > 0 && (
                  <div className="en text-[11px] font-bold text-green-400 -mb-0.5">You save {savings.toLocaleString()} টাকা</div>
                )}
                <div className="leading-none">
                  <span className="en text-4xl font-extrabold tracking-tight">{finalAmount.toLocaleString()}</span>
                  <span className="text-base font-semibold ml-1">টাকা</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Promo code — collapsible */}
        <div className="mt-3 fade-in-up-delay-2">
          {!appliedPromo && !showPromo && (
            <button type="button" onClick={() => setShowPromo(true)} className="en text-xs font-bold text-slate-600 hover:text-red-500 transition flex items-center gap-1.5 px-1">
              <span className="text-base leading-none">+</span> Have a promo code?
            </button>
          )}
          {showPromo && !appliedPromo && (
            <div className="flex gap-2 welcome-fade">
              <input type="text" placeholder="PROMO CODE" value={promoCode} autoFocus
                onChange={e => setPromoCode(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), applyPromo())}
                className="flex-1 px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl en text-xs uppercase tracking-[0.18em] font-bold focus:border-red-500 focus:ring-4 focus:ring-red-500/10 outline-none transition"/>
              <button type="button" onClick={applyPromo} className="bg-slate-900 hover:bg-red-500 text-white en text-xs font-bold px-5 py-2.5 rounded-xl transition">Apply</button>
            </div>
          )}
          {appliedPromo && (
            <div className="flex items-center justify-between bg-green-50 border border-green-200 text-green-700 rounded-xl px-3.5 py-2.5 welcome-pop">
              <span className="text-xs font-bold flex items-center gap-2">
                <span>✓</span> <span className="en tracking-wider">{appliedPromo.code}</span> applied — {appliedPromo.discount}% off
              </span>
              <button type="button" onClick={() => { setAppliedPromo(null); setPromoCode(''); }} className="text-[11px] en font-bold text-green-700/70 hover:text-green-900 underline">remove</button>
            </div>
          )}
        </div>

        {/* Form */}
        <form onSubmit={handlePay} className="mt-5 fade-in-up-delay-2">
          {isLoggedIn ? (
            <LoggedInAccountCard
              user={auth.user}
              phone={form.phone}
              onPhoneChange={v => setForm({ ...form, phone: v })}
              onSwitchAccount={async () => { await auth.logout(); }}
            />
          ) : (
            <Section title="Your Account" icon="👤">
              <div className="space-y-3.5">
                <Field label="পূর্ণ নাম" value={form.name} onChange={v => setForm({...form, name: v})} placeholder="Md. Rahim Uddin"/>
                <Field label="ইমেইল" type="email" value={form.email} onChange={v => setForm({...form, email: v})} placeholder="rahim@example.com" hint="CSV এই ইমেইলে পাঠানো হবে"/>
                <PhoneField value={form.phone} onChange={v => setForm({...form, phone: v})}/>
                <Field label="পাসওয়ার্ড" type="password" value={form.password} onChange={v => setForm({...form, password: v})} placeholder="৬+ অক্ষর — পরে dashboard এ login এর জন্য"/>
                <p className="text-[12px] text-slate-500 -mt-1.5 px-1">
                  Already have an account? <Link to="/login" className="text-red-500 font-bold hover:underline">Login first</Link> — checkout faster পরের বার।
                </p>
              </div>
            </Section>
          )}

          <Section title="Payment Method" icon="💳" className="mt-4">
            <div className="rounded-xl border-2 border-slate-200 hover:border-red-500/60 transition bg-slate-50/60 p-2 sm:p-3">
              <img
                src="/Checkout-Page-Pay_with_EPS.png"
                alt="Pay with EPS — Visa, Mastercard, American Express, bKash, Nagad, Rocket and more"
                className="w-full h-auto block"
                loading="lazy"
                width="4036"
                height="696"
              />
            </div>
            <div className="grid grid-cols-3 gap-2 mt-3 text-center">
              <Trust icon="🏦" label="BB licensed"/>
              <Trust icon="🔒" label="256-bit SSL"/>
              <Trust icon="⚡" label="Instant"/>
            </div>
          </Section>

          <label className="mt-4 flex items-start gap-3 p-4 bg-white border border-slate-200 rounded-xl cursor-pointer hover:border-slate-300 transition">
            <input type="checkbox" checked={form.terms} onChange={e => setForm({...form, terms: e.target.checked})}
              className="mt-0.5 w-4 h-4 accent-red-500 cursor-pointer shrink-0"/>
            <span className="text-[13px] leading-relaxed text-slate-700">
              আমি <a className="text-red-500 font-semibold underline">Terms</a> ও <a className="text-red-500 font-semibold underline">Acceptable Use</a> এর সাথে একমত — শুধুমাত্র legal marketing এর জন্য data ব্যবহার করব।
            </span>
          </label>

          {error && (
            <div className="mt-4 p-3.5 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm font-medium flex items-start gap-2 welcome-fade">
              <span className="shrink-0">⚠</span>
              <span>{error}</span>
            </div>
          )}

          {/* Desktop / inline pay button — hidden on mobile (sticky bar handles it) */}
          <button type="submit" disabled={loading || !formValid}
            className="hidden lg:flex mt-6 w-full items-center justify-center gap-2 rounded-xl bg-red-500 hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-extrabold text-base py-4 shadow-lg shadow-red-500/30 transition hover:-translate-y-0.5">
            {loading ? (
              <>
                <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin"/>
                Secure gateway এ পাঠানো হচ্ছে…
              </>
            ) : (
              <>🔒 <span className="en">{finalAmount.toLocaleString()}</span> টাকা payment করুন →</>
            )}
          </button>

          {/* Bottom guarantees */}
          <ul className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-slate-600">
            <Guarantee text="৬০ সেকেন্ডে CSV"/>
            <Guarantee text="Lifetime download access"/>
            <Guarantee text="৪৮-hour replacement"/>
          </ul>
        </form>
      </main>

      {/* Mobile sticky pay bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-xl border-t border-slate-200 shadow-[0_-8px_24px_-8px_rgba(15,23,42,0.15)]">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center gap-3" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
          <div className="shrink-0">
            <div className="text-[10px] uppercase tracking-[0.15em] en font-bold text-slate-500">Total</div>
            <div className="font-extrabold text-slate-900 leading-none mt-0.5">
              <span className="en text-xl">{finalAmount.toLocaleString()}</span>
              <span className="text-xs ml-1">টাকা</span>
            </div>
          </div>
          <button onClick={handlePay} disabled={loading || !formValid}
            className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-red-500 hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-extrabold text-sm py-3.5 shadow-lg shadow-red-500/30 transition active:scale-[0.98]">
            {loading ? (
              <>
                <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin"/>
                Processing…
              </>
            ) : (
              <>🔒 Pay Securely <span className="arrow-slide">→</span></>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function LoggedInAccountCard({ user, phone, onPhoneChange, onSwitchAccount }) {
  const initial = (user.name || user.email || '?').slice(0, 1).toUpperCase();
  return (
    <section className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
      <header className="px-5 pt-5 pb-3 flex items-center gap-2.5">
        <span className="grid place-items-center w-7 h-7 rounded-lg bg-red-500/10 text-base">👤</span>
        <h2 className="en font-bold text-slate-900">Your Account</h2>
        <span className="ml-auto text-[10px] en font-extrabold tracking-[0.18em] uppercase text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">Logged in</span>
      </header>
      <div className="px-5 pb-5 space-y-4">
        <div className="flex items-center gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
          <span className="grid place-items-center w-10 h-10 bg-gradient-to-br from-red-500 to-red-700 text-white rounded-full text-sm font-extrabold shrink-0">{initial}</span>
          <div className="min-w-0 flex-1">
            <div className="font-bold text-slate-900 truncate">{user.name || 'Customer'}</div>
            <div className="text-xs text-slate-500 truncate">{user.email}</div>
          </div>
          <button type="button" onClick={onSwitchAccount} className="text-[11px] en font-bold text-slate-500 hover:text-red-500 underline underline-offset-4 shrink-0">
            Switch account
          </button>
        </div>
        {/* Phone is per-order delivery info; let them confirm/update each
            time so a wrong number doesn't silently ride forward. */}
        <PhoneField value={phone} onChange={onPhoneChange}/>
      </div>
    </section>
  );
}

function Section({ title, icon, children, className = '' }) {
  return (
    <section className={`bg-white border border-slate-200 rounded-2xl shadow-sm ${className}`}>
      <header className="px-5 pt-5 pb-3 flex items-center gap-2.5">
        <span className="grid place-items-center w-7 h-7 rounded-lg bg-red-500/10 text-base">{icon}</span>
        <h2 className="en font-bold text-slate-900">{title}</h2>
      </header>
      <div className="px-5 pb-5">{children}</div>
    </section>
  );
}

function Field({ label, type='text', value, onChange, placeholder, hint }) {
  return (
    <div>
      <label className="text-[11px] en font-bold tracking-wider uppercase text-slate-500 mb-1.5 block">{label}</label>
      <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} required
        className="w-full px-4 py-3 bg-white border-2 border-slate-200 rounded-xl text-[15px] font-medium text-slate-900 outline-none transition focus:border-red-500 focus:ring-4 focus:ring-red-500/10 placeholder:text-slate-400 placeholder:font-normal"/>
      {hint && <p className="text-[11px] text-slate-500 mt-1.5 px-1">{hint}</p>}
    </div>
  );
}

function PhoneField({ value, onChange }) {
  return (
    <div>
      <label className="text-[11px] en font-bold tracking-wider uppercase text-slate-500 mb-1.5 block">মোবাইল</label>
      <div className="flex bg-white border-2 border-slate-200 rounded-xl overflow-hidden focus-within:border-red-500 focus-within:ring-4 focus-within:ring-red-500/10 transition">
        <span className="grid place-items-center px-3.5 bg-slate-50 border-r border-slate-200 en font-mono text-sm font-semibold text-slate-700">+880</span>
        <input type="tel" maxLength={10} value={value}
          onChange={e => onChange(e.target.value.replace(/\D/g, ''))}
          placeholder="1XXXXXXXXX" required
          className="flex-1 px-4 py-3 text-[15px] font-medium text-slate-900 outline-none placeholder:text-slate-400 placeholder:font-normal en"/>
      </div>
    </div>
  );
}

function Trust({ icon, label }) {
  return (
    <div className="flex flex-col items-center gap-1 py-2 px-2 bg-slate-50 rounded-lg">
      <span className="text-base">{icon}</span>
      <span className="en text-[10px] font-bold text-slate-600 tracking-wide">{label}</span>
    </div>
  );
}

function Guarantee({ text }) {
  return (
    <li className="flex items-center gap-2 px-3 py-2 bg-white border border-slate-200 rounded-lg">
      <span className="text-green-500 text-sm">✓</span>
      <span className="text-slate-700">{text}</span>
    </li>
  );
}

function Line({ label, value, discount, dark }) {
  return (
    <div className="flex justify-between items-center">
      <span className={`${dark ? (discount ? 'text-green-300' : 'text-white/60') : (discount ? 'text-green-700' : 'text-slate-600')} ${discount ? 'font-semibold' : ''}`}>{label}</span>
      <span className={`en font-bold ${dark ? (discount ? 'text-green-300' : 'text-white') : (discount ? 'text-green-700' : 'text-slate-800')}`}>{value}</span>
    </div>
  );
}
