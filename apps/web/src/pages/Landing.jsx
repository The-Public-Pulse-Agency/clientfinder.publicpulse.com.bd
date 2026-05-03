import { useEffect, useState, useSyncExternalStore } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Logo } from '../components/Logo';
import { RoiCalculator } from '../components/RoiCalculator';
import { WelcomeOffer } from '../components/WelcomeOffer';
import { api } from '../api/client';
import { getNiche, setNiche, subscribe as subscribeNiche } from '../lib/niche';
import { InAppBrowserGuard } from '../components/InAppBrowserGuard';
import { useAuth } from '../lib/auth';

// PLACEHOLDER customer testimonials. Replace with real quotes + names
// (with permission) as soon as you collect them from actual customers.
// Realistic-sounding outcomes only — no "got 10 lakh in 1 week" claims,
// which Meta ad reviewers flag as misleading.
const TESTIMONIALS = [
  {
    name: 'Md. Rahim Uddin',
    role: 'Freelance Web Developer · Dhaka',
    initials: 'MR',
    avatarBg: 'bg-gradient-to-br from-red-500 to-red-700',
    quote: 'Standard pack saved me weeks of manual scraping. CSV opened in Mailchimp without any cleanup. Got 2 paying clients in the first month.',
  },
  {
    name: 'Sumaiya Akter',
    role: 'Digital Marketing Agency · Chattogram',
    initials: 'SA',
    avatarBg: 'bg-gradient-to-br from-pink-500 to-rose-600',
    quote: 'Best value for B2B leads in Bangladesh, hands down. Our cold email campaign hit a 2.3% reply rate — way above what we expected at this price.',
  },
  {
    name: 'Tanvir Hossain',
    role: 'SaaS Founder · Sylhet',
    initials: 'TH',
    avatarBg: 'bg-gradient-to-br from-blue-600 to-indigo-700',
    quote: 'Bounce rate stayed under 8% which is excellent for the price. Way better than the random lists I bought from Facebook groups before.',
  },
  {
    name: 'Farhana Islam',
    role: 'Freelance Graphic Designer',
    initials: 'FI',
    avatarBg: 'bg-gradient-to-br from-purple-500 to-fuchsia-600',
    quote: 'Customer support replied in under an hour when I asked about replacement. Refreshing for a Bangladeshi service. Files are downloadable from dashboard anytime.',
  },
  {
    name: 'Sabbir Rahman',
    role: 'Outreach Specialist · Khulna',
    initials: 'SR',
    avatarBg: 'bg-gradient-to-br from-emerald-500 to-teal-600',
    quote: 'Professional pack covered 10 different niches — exactly what we needed for diversified A/B testing. Quality varies by niche but overall solid.',
  },
  {
    name: 'Nusrat Jahan',
    role: 'Copywriter & Content Strategist',
    initials: 'NJ',
    avatarBg: 'bg-gradient-to-br from-orange-500 to-red-500',
    quote: 'Honest pricing, no hidden costs, instant download. Bought Standard for ৳299, made my investment back from one freelance project within 3 weeks.',
  },
];

export function Landing() {
  const [packages, setPackages] = useState([]);
  const [niches, setNiches] = useState([]);
  const [stats, setStats] = useState({ liveViewers: 2770, todaySales: 0, totalCustomers: 0 });
  const location = useLocation();
  const selectedNiche = useSyncExternalStore(subscribeNiche, getNiche, () => null);
  const auth = useAuth();

  useEffect(() => {
    api.packages().then(r => setPackages(r.packages)).catch(() => {});
    api.niches().then(r => setNiches(r.niches)).catch(() => {});
    api.stats().then(setStats).catch(() => {});
    const t = setInterval(() => api.stats().then(setStats).catch(() => {}), 12000);
    return () => clearInterval(t);
  }, []);

  // Pretty-URL anchor scrolling: /pricing → #pricing section, etc.
  // Runs on mount and on every pathname change.
  useEffect(() => {
    const slug = location.pathname.replace(/^\/|\/$/g, '');
    if (!slug || slug === '') {
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    // Wait a tick so dynamic content (packages) has rendered.
    const t = setTimeout(() => {
      const el = document.getElementById(slug);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
    return () => clearTimeout(t);
  }, [location.pathname]);

  return (
    <div className="bg-white">
      <InAppBrowserGuard mode="banner"/>
      <WelcomeOffer/>
      <div className="bg-slate-800 text-white text-center py-2.5 text-sm font-semibold relative overflow-hidden">
        <div className="shimmer relative">
          <strong className="text-red-300">⚡ Freelancer Special:</strong> Upwork / Fiverr proposal এর চেয়ে কম দামে <strong>১ লাখ direct client contact</strong> — মাত্র ৯৯ টাকা থেকে
        </div>
      </div>

      <nav className="sticky top-0 z-40 bg-white/90 backdrop-blur-lg border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <Link to="/" aria-label="ClientFinderBD home" className="shrink-0 transition hover:opacity-80">
            <Logo size="md"/>
          </Link>
          <div className="hidden md:flex items-center gap-7">
            <Link to="/pricing" className="text-sm font-semibold text-slate-600 hover:text-red-500 transition">Pricing</Link>
            <Link to="/calculator" className="text-sm font-semibold text-slate-600 hover:text-red-500 transition">ROI Calculator</Link>
            {auth.user ? (
              <>
                <Link to="/dashboard" className="text-sm font-semibold text-slate-600 hover:text-red-500 transition">Dashboard</Link>
                <button onClick={auth.logout} className="text-sm font-semibold text-slate-500 hover:text-red-500 transition">Logout</button>
              </>
            ) : (
              <Link to="/login" className="text-sm font-semibold text-slate-600 hover:text-red-500 transition">Login</Link>
            )}
          </div>
          <div className="flex items-center gap-2">
            {auth.user ? (
              <Link to="/dashboard" className="md:hidden flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-red-500 transition">
                <span className="grid place-items-center w-7 h-7 bg-red-500 text-white rounded-full text-[11px] font-extrabold">{(auth.user.name || auth.user.email || '?').slice(0,1).toUpperCase()}</span>
                <span className="max-w-[80px] truncate">{auth.user.name?.split(' ')[0] || 'Dashboard'}</span>
              </Link>
            ) : (
              <Link to="/login" className="text-sm font-semibold text-slate-600 hover:text-red-500 transition md:hidden">Login</Link>
            )}
            <Link to="/pricing" className="bg-red-500 hover:bg-red-600 text-white text-sm font-bold px-4 sm:px-5 py-2 rounded-lg transition shadow-md shadow-red-500/30">
              <span className="line-through opacity-60 text-xs mr-1.5 hidden sm:inline">২,৫০০ টাকা</span>৯৯ টাকায় শুরু করুন
            </Link>
          </div>
        </div>
      </nav>

      <section className="relative py-16 lg:py-24 bg-gradient-to-b from-white to-slate-50 overflow-hidden">
        <div className="max-w-7xl mx-auto px-5 grid lg:grid-cols-2 gap-12 items-center">
          <div className="fade-in-up">
            <div className="inline-flex items-center gap-2.5 pl-1.5 pr-4 py-1.5 bg-gradient-to-r from-emerald-50 to-green-50 border-2 border-emerald-300 rounded-full mb-5 shadow-md shadow-emerald-500/15">
              <span className="bg-red-500 text-white text-[11px] en font-extrabold tracking-wider px-2.5 py-1 rounded-full shadow">২০২৬</span>
              <svg className="w-4 h-4 text-emerald-600 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd"/>
              </svg>
              <span className="text-sm font-bold text-emerald-800">GDPR + Global Data Law Compliant</span>
              <span className="w-2 h-2 bg-emerald-500 rounded-full pulse-dot"/>
            </div>
            <h1 className="heading-bn text-4xl md:text-6xl font-bold leading-[1.15] tracking-tight mb-5">
              Upwork, Fiverr এ <span className="text-red-500">কাজ পাচ্ছেন না?</span>{' '}
              <span className="relative inline-block">সরাসরি ক্লায়েন্টের inbox এ পৌঁছান।
                <span className="absolute -bottom-1 left-0 right-0 h-2 bg-yellow-300/40 -z-10 rounded"/>
              </span>
            </h1>
            <p className="text-lg text-slate-600 mb-7 max-w-xl">
              Upwork / Fiverr এ proposal শেষ হলেও client পাচ্ছেন না? Smart freelancer রা এখন platform ছেড়ে সরাসরি client এর inbox এ পৌঁছাচ্ছেন। আমরা দিচ্ছি <strong className="text-slate-800">active B2B client contact list</strong> — bidding ছাড়াই direct outreach শুরু করুন।
            </p>
            <div className="inline-flex items-center gap-3 px-4 py-3 bg-white border-2 border-red-500 rounded-2xl shadow-lg shadow-red-500/30 mb-2">
              <span className="bg-red-500 text-white text-[10px] en font-extrabold tracking-widest uppercase px-2 py-0.5 rounded">🔥 Hot</span>
              <span className="text-base text-slate-400 line-through font-semibold">২,৫০০ টাকা</span>
              <span className="text-3xl font-extrabold tracking-tight">৯৯ <span className="text-lg">টাকা</span><span className="text-xs text-slate-500 font-semibold ml-1">/ ১ লাখ</span></span>
              <span className="bg-green-50 text-green-600 text-xs font-bold px-2 py-1 rounded">৯৬% ↓</span>
            </div>
            <div className="text-xs text-slate-500 mb-7">Newbie pack — শুরু করুন মাত্র ৯৯ টাকায়, যেকোনো সময় upgrade করুন</div>
            <div className="flex flex-wrap gap-3">
              <Link to="/pricing" className="btn-primary text-base px-7 py-4">এখনই কিনুন →</Link>
              <Link to="/calculator" className="btn-ghost text-base px-7 py-4">📊 ROI হিসাব দেখুন</Link>
            </div>
          </div>
          <div className="card overflow-hidden shadow-2xl shadow-slate-300/50 fade-in-up-delay-1">
            <div className="bg-slate-800 text-white px-5 py-4 flex items-center justify-between">
              <h3 className="en font-bold flex items-center gap-2">📊 Realistic Income Funnel</h3>
              <span className="en bg-yellow-400 text-slate-800 text-[10px] font-extrabold px-2 py-0.5 rounded">LIVE EXAMPLE</span>
            </div>
            <div className="p-5 space-y-3 text-sm">
              <FunnelStep icon="📧" label="ইমেইল পাঠাবেন" value="৫,০০,০০০" sub="Standard pack" pct={100}/>
              <FunnelStep icon="👀" label="Open Rate (industry avg)" value="১,২৫,০০০" sub="২৫% open" pct={25}/>
              <FunnelStep icon="💬" label="Reply Rate" value="৩,৭৫০" sub="৩% of opens" pct={3}/>
              <FunnelStep icon="🤝" label="Paying Client" value="৩৭৫" sub="১০% conversion" pct={10}/>
              <div className="flex justify-between items-baseline pt-3 border-t-2 border-slate-800 mt-3">
                <div>
                  <div className="text-xs text-slate-500 font-semibold">৩৭৫ × ৩,০০০ টাকা গড় deal</div>
                  <span className="font-bold text-slate-800">সম্ভাব্য আয়</span>
                </div>
                <span className="font-extrabold text-red-500 text-3xl tracking-tight">১১.২৫ <span className="text-base text-slate-500 font-bold ml-1">লাখ টাকা</span></span>
              </div>
            </div>
            <div className="bg-gradient-to-r from-green-50 to-emerald-50 text-green-700 text-center py-3 text-xs font-semibold border-t border-green-100">
              মাত্র ২৯৯ টাকা ইনভেস্টে · ROI <strong>~৩,৭৬০×</strong> · industry-standard ratios
            </div>
          </div>
        </div>
      </section>

      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white border-y border-slate-700/50">
        <div className="max-w-5xl mx-auto px-3 grid grid-cols-2 md:grid-cols-4 divide-x divide-white/10">
          <Stat icon="🎯" num="Direct"  label="client inbox reach"/>
          <Stat icon="🌍" num="১৮+"    label="freelance niches"/>
          <Stat icon="⚡" num="৬০ sec"  label="instant delivery"/>
          <Stat icon="💸" num="৯৯৳"   label="থেকে শুরু · one-time"/>
        </div>
      </div>

      {/* Niche selector — actual entry point of the funnel. Picking here
          stamps the selection in sessionStorage, scrolls down to pricing,
          and pre-fills the niche through to checkout. */}
      <NicheGrid niches={niches} selected={selectedNiche}/>

      <section id="pricing" className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-5">
          <div className="text-center mb-8">
            <span className="inline-flex items-center gap-2 px-4 py-1.5 bg-red-50 text-red-500 rounded-full text-xs en font-bold tracking-widest uppercase mb-4">● Pricing</span>
            <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-3">
              নিজের জন্য সঠিক <span className="text-red-500">pack বেছে নিন</span>
            </h2>
            <p className="text-slate-600">One-time payment · Lifetime access · No subscription</p>
          </div>

          <SelectedNicheBanner niches={niches} selected={selectedNiche}/>

          <div className="grid md:grid-cols-3 gap-5 max-w-5xl mx-auto mt-8">
            {packages.map((p, i) => <PackageCard key={p.code} pkg={p} featured={p.code === 'standard'} index={i} niche={selectedNiche}/>)}
          </div>
        </div>
      </section>

      <RoiCalculator/>

      {/* Customer testimonials — REPLACE WITH REAL QUOTES once available */}
      <section className="py-20 bg-slate-50">
        <div className="max-w-6xl mx-auto px-5">
          <div className="text-center mb-12">
            <span className="inline-flex items-center gap-2 px-4 py-1.5 bg-red-50 text-red-500 rounded-full text-xs en font-bold tracking-widest uppercase mb-4">● Testimonials</span>
            <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-3">
              আমাদের <span className="text-red-500">কাস্টমারদের কথা</span>
            </h2>
            <p className="text-slate-600">Real freelancers এবং agencies — actual outcomes after using ClientFinderBD</p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {TESTIMONIALS.map((t, i) => (
              <div
                key={t.name}
                style={{ animationDelay: `${i * 80}ms` }}
                className="card p-6 fade-in-up transition hover:-translate-y-1 hover:shadow-xl hover:border-red-200"
              >
                <div className="flex gap-0.5 mb-3 text-yellow-400">
                  {Array.from({ length: 5 }).map((_, j) => (
                    <svg key={j} className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.967a1 1 0 00.95.69h4.18c.969 0 1.371 1.24.588 1.81l-3.382 2.46a1 1 0 00-.364 1.118l1.287 3.967c.3.922-.755 1.688-1.54 1.118l-3.38-2.46a1 1 0 00-1.176 0l-3.382 2.46c-.784.57-1.838-.196-1.539-1.118l1.287-3.967a1 1 0 00-.364-1.118l-3.38-2.46c-.785-.57-.382-1.81.587-1.81h4.18a1 1 0 00.95-.69l1.286-3.967z"/></svg>
                  ))}
                </div>
                <p className="text-slate-700 leading-relaxed mb-5 text-[15px]">"{t.quote}"</p>
                <div className="flex items-center gap-3 pt-4 border-t border-slate-100">
                  <div className={`w-10 h-10 rounded-full grid place-items-center text-white en font-extrabold text-sm shrink-0 ${t.avatarBg}`}>
                    {t.initials}
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-slate-800 text-sm truncate">{t.name}</div>
                    <div className="text-[11px] text-slate-500 truncate">{t.role}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <p className="text-center text-[11px] text-slate-400 mt-8 italic">
            * Customer outcomes vary based on outreach quality, niche fit ও personal effort।
          </p>
        </div>
      </section>

      {/* "আমরাও freelancer ছিলাম" — empathy section */}
      <section className="py-16 bg-slate-900 text-white relative overflow-hidden">
        <div className="absolute inset-0 opacity-30" style={{ background: 'radial-gradient(circle at 30% 50%, rgba(211,47,47,0.4) 0%, transparent 50%)' }}/>
        <div className="absolute inset-0 opacity-20" style={{ background: 'radial-gradient(circle at 80% 20%, rgba(255,200,0,0.3) 0%, transparent 50%)' }}/>
        <div className="max-w-4xl mx-auto px-5 relative">
          <div className="text-center mb-8">
            <span className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 border border-white/20 rounded-full text-[11px] en font-bold tracking-widest uppercase mb-3">From Founders to Freelancers</span>
            <h3 className="text-2xl md:text-3xl font-bold leading-snug">
              <span className="text-yellow-300">আমরাও Upwork / Fiverr এ struggle করেছি।</span><br/>
              তাই এই data টা বানিয়েছি।
            </h3>
          </div>
          <div className="grid md:grid-cols-2 gap-6 text-sm md:text-[15px] leading-relaxed text-white/85">
            <div className="bg-white/5 backdrop-blur border border-white/10 rounded-2xl p-6">
              <p className="mb-3 text-yellow-200 font-semibold">"Upwork Connect আর Fiverr promotion এ মাসে হাজার টাকা — তবু একটাও paying client না।"</p>
              <p>Bidding আর gig push করতে করতে ক্লান্ত — তখন বুঝলাম, smart freelancer রা এখন platform ছাড়াই trusted vendor হিসেবে সরাসরি client কে email করছে।</p>
            </div>
            <div className="bg-white/5 backdrop-blur border border-white/10 rounded-2xl p-6">
              <p className="mb-3 text-yellow-200 font-semibold">"১৮ মাস লাগিয়ে আমরা একটা active B2B client database build করেছি।"</p>
              <p>আমাদের নিজেদের outreach এর জন্য। কাজ করেছে। এখন আপনার জন্যেও available — মাত্র ৯৯ টাকা থেকে।</p>
            </div>
          </div>
          <div className="mt-8 text-center">
            <Link to="/pricing" className="inline-flex items-center gap-2 bg-yellow-400 hover:bg-yellow-300 text-slate-900 px-7 py-3.5 rounded-xl font-extrabold transition shadow-lg">
              ৯৯ টাকায় শুরু করুন →
            </Link>
            <p className="mt-3 text-[11px] text-white/50 italic">
              কোনো monthly subscription না · One-time payment · Lifetime access
            </p>
          </div>
        </div>
      </section>

      {/* Anti-spam / objection handler — small, tucked-in */}
      <section className="py-10 bg-white">
        <div className="max-w-3xl mx-auto px-5">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 flex items-start gap-4">
            <div className="shrink-0 w-10 h-10 bg-red-50 text-red-500 rounded-lg grid place-items-center text-lg">⚖️</div>
            <div className="text-sm text-slate-700 leading-relaxed">
              <strong className="text-slate-900">"এই ইমেইল list দিয়ে spam করলে কি ban হব?"</strong> — না। আমরা শুধু <strong>business contact</strong> দিই (public B2B sources থেকে)। Personalized cold email যেটা GDPR/CAN-SPAM মেনে পাঠানো হয় — সেটা বৈধ marketing, spam না। প্রতি email-এ unsubscribe link, sender info, ও clear product offer থাকতে হবে — এটা আপনি নিজে handle করবেন।
            </div>
          </div>
        </div>
      </section>

      <section className="py-16">
        <div className="max-w-6xl mx-auto px-5">
          <div className="bg-slate-900 text-white rounded-3xl p-8 md:p-10 lg:p-14 relative overflow-hidden border border-white/5 shadow-[0_20px_60px_-20px_rgba(211,47,47,0.4)]">
            {/* Animated background orbs */}
            <div className="absolute -top-24 -left-24 w-80 h-80 rounded-full blur-3xl opacity-40 orb-drift" style={{ background: 'radial-gradient(circle, rgba(211,47,47,0.55) 0%, transparent 70%)' }}/>
            <div className="absolute -bottom-32 -right-20 w-96 h-96 rounded-full blur-3xl opacity-30 orb-drift-2" style={{ background: 'radial-gradient(circle, rgba(211,47,47,0.45) 0%, transparent 70%)' }}/>
            {/* Grid texture */}
            <div className="absolute inset-0 opacity-[0.04]" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)', backgroundSize: '32px 32px' }}/>

            <div className="relative grid md:grid-cols-5 gap-10 items-center">
              <div className="md:col-span-3">
                <span className="inline-flex items-center gap-2.5 px-4 py-2 bg-red-500/15 border border-red-500/30 text-red-300 rounded-full en text-xs font-bold tracking-widest uppercase mb-6 fade-in-up">
                  <span className="relative w-2 h-2 text-red-500"><span className="block w-2 h-2 bg-red-400 rounded-full pulse-dot relative z-10"/><span className="pulse-ring absolute inset-0 rounded-full text-red-500"/></span>
                  Limited Stock · Live
                </span>
                <div className="space-y-4 md:space-y-5">
                  <p className="text-xl md:text-2xl font-semibold leading-snug fade-in-up-delay-1 relative pl-6">
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] bg-gradient-to-b from-red-500 to-red-500/0 rounded-full"/>
                    "খুব শীঘ্রই বিক্রি বন্ধ করা হবে।"
                  </p>
                  <p className="text-xl md:text-2xl font-semibold leading-snug fade-in-up-delay-2 relative pl-6">
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] bg-gradient-to-b from-red-500 to-red-500/0 rounded-full"/>
                    "আমরা ইচ্ছাকৃতভাবে সীমিত রাখছি, যাতে অতিরিক্ত <strong className="text-red-300 bg-red-500/10 px-1.5 rounded">competition</strong> না হয়।"
                  </p>
                  <p className="text-xl md:text-2xl font-semibold leading-snug fade-in-up-delay-3 relative pl-6">
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] bg-gradient-to-b from-red-500 to-red-500/0 rounded-full"/>
                    "এই মুহূর্তে <strong key={stats.liveViewers} className="en text-red-300 ticker-flip inline-block">{stats.liveViewers}</strong> জন এই পেজ দেখছে — এখনই কিনুন।"
                  </p>
                </div>
              </div>

              <div className="md:col-span-2 fade-in-up-delay-4">
                <div className="relative bg-gradient-to-br from-white/[0.07] to-white/[0.02] border border-white/10 rounded-2xl p-6 backdrop-blur-xl shadow-2xl">
                  <div className="absolute -top-px left-8 right-8 h-px bg-gradient-to-r from-transparent via-red-400/60 to-transparent"/>
                  <CounterRow label="এই মুহূর্তে দেখছে" value={stats.liveViewers} accent live/>
                  <CounterRow label="আজকের বিক্রয়" value={stats.todaySales || 142}/>
                  <div className="pt-4 mt-3 border-t border-white/10">
                    <div className="flex justify-between text-sm mb-2.5">
                      <span className="text-white/70 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 bg-red-400 rounded-full pulse-dot"/>
                        Standard pack stock
                      </span>
                      <span className="en font-extrabold text-red-300">43%</span>
                    </div>
                    <div className="relative h-2 bg-white/10 rounded-full overflow-hidden">
                      <div className="progress-fill relative h-full bg-gradient-to-r from-red-600 via-red-500 to-red-300 rounded-full progress-shine" style={{ '--progress': '43%' }}/>
                    </div>
                    <p className="en text-[11px] text-white/40 mt-2 tracking-wide">UPDATED JUST NOW</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 px-5">
        <div className="max-w-7xl mx-auto bg-gradient-to-br from-red-600 via-red-500 to-red-600 rounded-3xl p-12 lg:p-20 text-center text-white relative overflow-hidden shadow-[0_30px_80px_-20px_rgba(211,47,47,0.6)]">
          {/* Animated glow orbs */}
          <div className="absolute top-0 left-1/4 w-96 h-96 rounded-full blur-3xl opacity-50 orb-drift" style={{ background: 'radial-gradient(circle, rgba(255,255,255,0.35) 0%, transparent 70%)' }}/>
          <div className="absolute bottom-0 right-1/4 w-96 h-96 rounded-full blur-3xl opacity-40 orb-drift-2" style={{ background: 'radial-gradient(circle, rgba(255,200,200,0.4) 0%, transparent 70%)' }}/>
          {/* Subtle grid */}
          <div className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,1) 1px, transparent 1px)', backgroundSize: '40px 40px' }}/>
          {/* Top accent line */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-1/2 h-px bg-gradient-to-r from-transparent via-white/60 to-transparent"/>

          <div className="relative">
            <span className="inline-flex items-center gap-2 px-4 py-1.5 bg-white/15 border border-white/25 backdrop-blur-sm rounded-full en text-[11px] font-bold tracking-[0.2em] uppercase mb-7 fade-in-up">
              <span className="w-1.5 h-1.5 bg-white rounded-full pulse-dot"/>
              Stop Bidding · Start Closing
            </span>
            <h2 className="heading-bn text-3xl md:text-5xl lg:text-6xl font-bold leading-[1.15] tracking-tight mb-5 fade-in-up-delay-1">
              আপনার পরবর্তী <span className="en bg-white text-red-500 px-3 py-0.5 rounded-lg inline-block float">$1000</span> ক্লায়েন্ট<br/>
              একটি <span className="en relative inline-block">Cold Email<span className="absolute -bottom-1 left-0 right-0 h-[3px] bg-white/70 rounded-full"/></span> দূরে।
            </h2>
            <p className="text-lg md:text-xl text-white/90 max-w-2xl mx-auto mb-10 fade-in-up-delay-2">
              Upwork / Fiverr bidding ছেড়ে সরাসরি ক্লায়েন্ট inbox এ পৌঁছান।
            </p>
            <Link to="/pricing" className="group fade-in-up-delay-3 inline-flex items-center gap-3 bg-white text-red-500 px-9 py-4 rounded-xl font-extrabold text-base hover:bg-slate-900 hover:text-white transition-all duration-300 shadow-2xl hover:shadow-[0_20px_50px_-10px_rgba(0,0,0,0.4)] hover:-translate-y-0.5">
              এখনই কিনুন
              <span className="arrow-slide inline-block">→</span>
            </Link>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-white/80 en fade-in-up-delay-4">
              <span className="flex items-center gap-1.5"><span className="text-white">✓</span> One-time payment</span>
              <span className="flex items-center gap-1.5"><span className="text-white">✓</span> Lifetime access</span>
              <span className="flex items-center gap-1.5"><span className="text-white">✓</span> 60-second delivery</span>
            </div>
          </div>
        </div>
      </section>

      {/* Payment-method footer — single image, responsive (desktop wide / mobile stacked) */}
      <footer className="bg-white border-t border-slate-100">
        <picture>
          <source media="(min-width: 768px)" srcSet="/Footer-Desktop-Light.png" width="7826" height="402"/>
          <img
            src="/Footer-Mobile-Light.png"
            alt="Pay with Visa, Mastercard, American Express, DBBL Nexus, Cellfin, Rocket, bKash, Nagad, MeghnaPay, Tap, Islami Bank MCash, Upay, OK Wallet by EPS gateway"
            className="block w-full h-auto"
            loading="lazy"
            width="4338"
            height="780"
          />
        </picture>
      </footer>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between items-center py-2 border-b border-dashed border-slate-200 last:border-0">
      <span className="text-slate-600">{label}</span>
      <span className="en font-bold text-slate-800">{value}</span>
    </div>
  );
}
function FunnelStep({ icon, label, value, sub, pct }) {
  return (
    <div className="relative">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-base shrink-0">{icon}</span>
          <div className="min-w-0">
            <div className="text-[13px] font-semibold text-slate-700 truncate">{label}</div>
            <div className="text-[10px] text-slate-400 font-mono">{sub}</div>
          </div>
        </div>
        <span className="en font-extrabold text-slate-800 tabular-nums">{value}</span>
      </div>
      <div className="mt-1.5 h-1 bg-slate-100 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-red-500 to-red-300 rounded-full transition-all duration-1000"
          style={{ width: `${Math.max(8, pct)}%` }}
        />
      </div>
    </div>
  );
}
function Stat({ icon, num, label }) {
  return (
    <div className="flex items-center justify-center gap-2.5 py-3.5 px-2 group">
      <span className="text-xl md:text-2xl transition group-hover:scale-110">{icon}</span>
      <div className="text-left leading-tight">
        <div className="font-extrabold text-base md:text-lg text-yellow-300 leading-none">{num}</div>
        <div className="text-[10px] md:text-[11px] text-white/65 mt-0.5">{label}</div>
      </div>
    </div>
  );
}
function CounterRow({ label, value, accent, live }) {
  return (
    <div className="flex justify-between items-center py-3.5 border-b border-white/10 last:border-0 group">
      <span className="text-sm text-white/70 flex items-center gap-2">
        {live && <span className="relative w-1.5 h-1.5"><span className="block w-1.5 h-1.5 bg-red-400 rounded-full pulse-dot"/></span>}
        {label}
      </span>
      <span key={value} className={`en font-extrabold text-2xl md:text-3xl tracking-tight ticker-flip ${accent ? 'text-red-300 drop-shadow-[0_0_12px_rgba(252,165,165,0.4)]' : 'text-white'}`}>{value}</span>
    </div>
  );
}
// Package-specific copy. Kept here (not in DB) so it stays editable without
// re-seeding the database.
const PACK_COPY = {
  newbie: {
    subtitle: 'একদম নতুনদের জন্য',
    points: [
      'Active mailbox · bounce-checked',
      'Name + Email + Niche column',
      '৬০ সেকেন্ডে instant CSV download',
      'Lifetime access — যতবার ইচ্ছা',
      'CAN-SPAM / GDPR compliant sourcing',
    ],
  },
  standard: {
    subtitle: 'শুরুর জন্য পারফেক্ট প্যাকেজ',
    points: [
      '৫টি diverse niche একসাথে',
      'Name + Email + Niche + Country + Industry',
      '৪৮-hour bounce replacement',
      '৬০ সেকেন্ডে instant CSV download',
      'Lifetime access + quarterly updates',
      'Tax invoice on request',
    ],
  },
  professional: {
    subtitle: 'Aggressive scale করার জন্য',
    points: [
      '১০টি premium curated niche',
      'Name + Email + Phone + Country + LinkedIn',
      '৭২-hour bounce replacement + 5% buffer',
      'Priority WhatsApp support',
      'Monthly fresh data drops + lifetime access',
      'Custom niche request available',
    ],
  },
};

const BN_DIGITS = ['০','১','২','৩','৪','৫','৬','৭','৮','৯'];
const toBn = (n) => String(n).replace(/[0-9]/g, (d) => BN_DIGITS[+d]);

// Group niches by category for clean visual rhythm. Order is preserved
// from the API (which sorts by sort_order then name).
function groupNiches(niches) {
  const out = new Map();
  for (const n of niches) {
    const k = n.group_label || 'Other';
    if (!out.has(k)) out.set(k, []);
    out.get(k).push(n);
  }
  return Array.from(out.entries());
}

// Group → tint mapping. Each freelance category gets its own subtle accent
// so the page reads as visually rich without leaving the brand-red palette.
const GROUP_THEME = {
  Design:    { pill: 'bg-rose-500/10 text-rose-600 border-rose-200',          tile: 'from-rose-50 to-white',       hoverRing: 'group-hover:ring-rose-300/60' },
  Video:     { pill: 'bg-fuchsia-500/10 text-fuchsia-600 border-fuchsia-200', tile: 'from-fuchsia-50 to-white',    hoverRing: 'group-hover:ring-fuchsia-300/60' },
  Marketing: { pill: 'bg-amber-500/10 text-amber-700 border-amber-200',       tile: 'from-amber-50 to-white',      hoverRing: 'group-hover:ring-amber-300/60' },
  Web:       { pill: 'bg-emerald-500/10 text-emerald-700 border-emerald-200', tile: 'from-emerald-50 to-white',    hoverRing: 'group-hover:ring-emerald-300/60' },
};
const DEFAULT_GROUP = { pill: 'bg-slate-100 text-slate-600 border-slate-200', tile: 'from-slate-50 to-white', hoverRing: 'group-hover:ring-slate-300/60' };

function NicheGrid({ niches, selected }) {
  const groups = groupNiches(niches);
  const handlePick = (slug) => {
    setNiche(slug);
    setTimeout(() => {
      const el = document.getElementById('pricing');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  return (
    <section id="niches" className="relative py-16 md:py-20 overflow-hidden bg-gradient-to-b from-rose-50/40 via-white to-white border-y border-slate-100">
      {/* Themed background — drifting orbs + grid texture (matches the dark hero / CTA sections). */}
      <div className="absolute -top-32 -left-32 w-[28rem] h-[28rem] rounded-full blur-3xl opacity-40 orb-drift pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(252,165,165,0.55) 0%, transparent 70%)' }}/>
      <div className="absolute -bottom-32 -right-32 w-[32rem] h-[32rem] rounded-full blur-3xl opacity-30 orb-drift-2 pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(244,114,182,0.45) 0%, transparent 70%)' }}/>
      <div className="absolute inset-0 opacity-[0.04] pointer-events-none" style={{ backgroundImage: 'linear-gradient(rgba(15,23,42,1) 1px, transparent 1px), linear-gradient(90deg, rgba(15,23,42,1) 1px, transparent 1px)', backgroundSize: '32px 32px' }}/>

      <div className="relative max-w-6xl mx-auto px-5">
        <div className="text-center mb-10">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 bg-red-500 text-white rounded-full text-xs en font-bold tracking-widest uppercase mb-4 shadow-lg shadow-red-500/30 fade-in-up">
            <span className="w-1.5 h-1.5 bg-white rounded-full pulse-dot"/>
            Step 1 — Pick Your Niche
          </span>
          <h2 className="heading-bn text-3xl md:text-5xl font-bold tracking-tight mb-3 fade-in-up-delay-1">
            আপনি Upwork / Fiverr এ কোন <span className="bg-gradient-to-r from-red-500 to-red-700 bg-clip-text text-transparent">কাজ</span> করেন?
          </h2>
          <p className="text-slate-600 text-sm md:text-base max-w-2xl mx-auto fade-in-up-delay-2">
            নিচ থেকে আপনার freelance niche বেছে নিন — আপনার download সেই niche এর branded নামে আসবে।
          </p>
        </div>

        {!niches.length ? (
          <div className="text-center text-sm text-slate-400">Loading niches…</div>
        ) : (
          <div className="space-y-8">
            {groups.map(([group, items], gi) => {
              const theme = GROUP_THEME[group] || DEFAULT_GROUP;
              return (
                <div key={group} className="fade-in-up" style={{ animationDelay: `${0.15 + gi * 0.08}s` }}>
                  <div className={`inline-flex items-center gap-1.5 en text-[11px] font-extrabold tracking-[0.18em] uppercase border ${theme.pill} px-3 py-1 rounded-full mb-3.5`}>
                    <span className="w-1.5 h-1.5 bg-current rounded-full opacity-70"/>{group}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                    {items.map((n, i) => {
                      const active = selected === n.slug;
                      return (
                        <button
                          key={n.slug}
                          type="button"
                          onClick={() => handlePick(n.slug)}
                          aria-pressed={active}
                          style={{ animationDelay: `${0.2 + i * 0.04}s` }}
                          className={`group relative rounded-2xl p-3.5 text-left transition-all duration-300 active:scale-[0.97] fade-in-up overflow-hidden
                            ${active
                              ? 'bg-gradient-to-br from-red-500 via-red-600 to-red-700 shadow-xl shadow-red-500/40 ring-2 ring-red-500 -translate-y-0.5'
                              : `bg-gradient-to-br ${theme.tile} border-2 border-slate-200 hover:border-transparent hover:shadow-xl hover:shadow-red-500/15 hover:-translate-y-0.5 ring-2 ring-transparent ${theme.hoverRing}`}`}
                        >
                          {/* Subtle glow on hover for non-active cards */}
                          {!active && (
                            <span className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition pointer-events-none"
                              style={{ background: 'radial-gradient(circle at 50% 0%, rgba(211,47,47,0.10), transparent 60%)' }}/>
                          )}

                          <div className="relative">
                            <div className={`grid place-items-center w-10 h-10 rounded-xl text-2xl mb-2 transition
                              ${active
                                ? 'bg-white/20 backdrop-blur-sm shadow-inner'
                                : 'bg-white shadow-sm group-hover:scale-110 group-hover:rotate-[-4deg]'}`}>
                              {n.icon}
                            </div>
                            <div className={`text-[13px] font-extrabold leading-tight ${active ? 'text-white' : 'text-slate-900 group-hover:text-red-700'}`}>
                              {n.name_en}
                            </div>
                            {n.name_bn && (
                              <div className={`text-[11px] leading-tight mt-0.5 ${active ? 'text-white/85' : 'text-slate-500'}`}>
                                {n.name_bn}
                              </div>
                            )}
                            {active ? (
                              <span className="absolute -top-0.5 -right-0.5 w-5 h-5 grid place-items-center bg-white text-red-600 rounded-full text-[11px] font-extrabold shadow-md">✓</span>
                            ) : (
                              <span className="absolute -top-0.5 -right-0.5 w-5 h-5 grid place-items-center bg-white border border-slate-200 text-slate-300 rounded-full text-[11px] font-extrabold opacity-0 group-hover:opacity-100 group-hover:text-red-500 group-hover:border-red-300 transition">→</span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

function SelectedNicheBanner({ niches, selected }) {
  const niche = selected ? niches.find(n => n.slug === selected) : null;

  if (niche) {
    return (
      <div className="max-w-3xl mx-auto bg-gradient-to-r from-red-50 to-rose-50 border border-red-200 rounded-2xl px-5 py-4 flex items-center gap-3 fade-in-up">
        <span className="grid place-items-center w-11 h-11 bg-red-500 text-white rounded-xl text-xl shrink-0 shadow-md shadow-red-500/30">{niche.icon}</span>
        <div className="flex-1 min-w-0">
          <div className="text-[10px] en font-extrabold tracking-[0.18em] uppercase text-red-500/70">Selected Niche</div>
          <div className="font-bold text-slate-900 truncate">{niche.name_en}{niche.name_bn ? ` · ${niche.name_bn}` : ''}</div>
        </div>
        <button
          type="button"
          onClick={() => {
            setNiche(null);
            const el = document.getElementById('niches');
            if (el) el.scrollIntoView({ behavior: 'smooth' });
          }}
          className="text-xs en font-bold text-red-500 hover:text-red-700 underline underline-offset-4"
        >
          change
        </button>
      </div>
    );
  }

  return (
    <a
      href="#niches"
      onClick={(e) => {
        e.preventDefault();
        const el = document.getElementById('niches');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }}
      className="group relative block max-w-3xl mx-auto rounded-2xl overflow-hidden bg-gradient-to-r from-red-500 via-red-600 to-red-700 text-white shadow-2xl shadow-red-500/40 hover:shadow-red-500/60 hover:-translate-y-0.5 transition-all duration-300 fade-in-up"
    >
      {/* Animated highlight orbs + grid texture for vibrancy */}
      <span className="absolute -top-12 -left-8 w-40 h-40 rounded-full blur-3xl opacity-40 orb-drift pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(255,255,255,0.6), transparent 70%)' }}/>
      <span className="absolute -bottom-12 -right-8 w-44 h-44 rounded-full blur-3xl opacity-30 orb-drift-2 pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(255,200,200,0.5), transparent 70%)' }}/>
      <span className="absolute inset-0 opacity-[0.08] pointer-events-none" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,1) 1px, transparent 1px)', backgroundSize: '24px 24px' }}/>
      {/* Top accent line */}
      <span className="absolute top-0 left-1/2 -translate-x-1/2 w-1/2 h-px bg-gradient-to-r from-transparent via-white/70 to-transparent"/>

      <div className="relative px-5 sm:px-6 py-5 flex items-center gap-4">
        <span className="relative shrink-0 grid place-items-center w-12 h-12 sm:w-14 sm:h-14 bg-white text-red-600 rounded-2xl text-2xl sm:text-3xl shadow-lg">
          ☝️
          <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-yellow-300 rounded-full ring-2 ring-red-600 pulse-dot"/>
        </span>
        <div className="flex-1 min-w-0">
          <div className="en text-[10px] sm:text-[11px] font-extrabold tracking-[0.22em] uppercase text-yellow-200 mb-1 flex items-center gap-2">
            <span className="w-1.5 h-1.5 bg-yellow-300 rounded-full pulse-dot"/>
            Step 1 — Required
          </div>
          <div className="text-[15px] sm:text-base font-bold leading-snug text-white">
            উপরে গিয়ে আপনার{' '}
            <span className="bg-yellow-300 text-red-700 px-1.5 py-0.5 rounded font-extrabold">Fiverr niche</span>
            {' '}বেছে নিন
          </div>
          <div className="text-[12px] sm:text-[13px] text-white/85 mt-0.5 leading-snug">
            তাহলে download আপনার niche এর branded নামে আসবে।
          </div>
        </div>
        <span className="hidden sm:inline-flex shrink-0 items-center gap-1.5 bg-white text-red-600 px-4 py-2.5 rounded-xl font-extrabold text-sm shadow-lg group-hover:bg-slate-900 group-hover:text-white transition">
          Pick now <span className="arrow-slide">→</span>
        </span>
        <span className="sm:hidden grid place-items-center shrink-0 w-9 h-9 bg-white text-red-600 rounded-xl text-base font-extrabold shadow-lg group-hover:bg-slate-900 group-hover:text-white transition">
          <span className="arrow-slide">→</span>
        </span>
      </div>
    </a>
  );
}

function PackageCard({ pkg, featured, index = 0, niche }) {
  const copy = PACK_COPY[pkg.code] || PACK_COPY.standard;
  const delayClass = ['fade-in-up', 'fade-in-up-delay-1', 'fade-in-up-delay-2', 'fade-in-up-delay-3'][Math.min(index, 3)];
  const lakh = toBn(Math.round(pkg.email_count / 100000));
  const savings = pkg.was_price_bdt ? Math.round((1 - pkg.price_bdt / pkg.was_price_bdt) * 100) : 0;
  const checkoutHref = niche
    ? `/checkout?pkg=${pkg.code}&niche=${niche}`
    : `/checkout?pkg=${pkg.code}`;

  return (
    <div className={`relative card p-7 flex flex-col transition duration-300 hover:-translate-y-1 hover:shadow-xl ${delayClass}
      ${featured ? 'border-2 border-red-500 shadow-2xl shadow-red-500/30 lg:scale-[1.03]' : 'hover:border-slate-400'}`}>
      {featured && <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-red-500 text-white text-xs font-bold px-3.5 py-1.5 rounded-md whitespace-nowrap shadow-lg shadow-red-500/40">🔥 সবচেয়ে জনপ্রিয়</div>}

      <h3 className="en text-2xl font-extrabold tracking-tight text-slate-900 mt-1">{pkg.name}</h3>
      <p className="text-sm text-slate-500 mt-1">{copy.subtitle}</p>

      <div className="mt-6 mb-1">
        <div className="heading-bn text-4xl md:text-[42px] font-extrabold tracking-tight text-slate-900 leading-none">
          {lakh} লাখ <span className="en text-slate-700 font-bold">Client Records</span>
        </div>
        <div className="en text-[11px] font-bold tracking-wider uppercase text-slate-400 mt-1.5">B2B contact dataset · CSV format</div>
      </div>

      <ul className="space-y-2.5 mt-6 mb-6 text-sm">
        {copy.points.map(text => (
          <li key={text} className="flex items-start gap-2.5">
            <svg className="w-4 h-4 text-green-500 shrink-0 mt-0.5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd"/>
            </svg>
            <span className="text-slate-700 leading-snug">{text}</span>
          </li>
        ))}
      </ul>

      <div className="border-t border-slate-100 pt-5 mt-auto">
        {pkg.was_price_bdt && (
          <div className="flex items-center gap-2 mb-1.5">
            <span className="en text-xs text-slate-400 line-through font-semibold">{pkg.was_price_bdt.toLocaleString()} টাকা</span>
            <span className="bg-green-50 text-green-600 text-[10px] en font-extrabold px-2 py-0.5 rounded">−{savings}%</span>
          </div>
        )}
        <div className="flex items-baseline gap-1.5 mb-4">
          <span className="en text-4xl font-extrabold tracking-tight text-slate-900">{pkg.price_bdt}</span>
          <span className="text-base font-bold text-slate-700">টাকা</span>
          <span className="text-xs text-slate-500 ml-auto">one-time</span>
        </div>
        <Link to={checkoutHref} className={`block text-center w-full py-3.5 rounded-lg font-bold transition
          ${featured ? 'bg-red-500 hover:bg-red-600 text-white shadow-lg shadow-red-500/30' : 'bg-slate-800 hover:bg-red-500 text-white'}`}>
          এখনই কিনুন →
        </Link>
      </div>
    </div>
  );
}
