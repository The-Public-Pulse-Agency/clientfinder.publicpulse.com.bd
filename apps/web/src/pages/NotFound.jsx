import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../components/Logo';

// Soft 404 — SST CloudFront serves index.html for every path, so the React
// Router catch-all renders this. Provides the SEO checkup tool a "custom 404"
// experience and gives the user a path back rather than a hard redirect.
export function NotFound() {
  useEffect(() => {
    // Hint to Google that this is a missing page even though HTTP status
    // is 200 (SPA limitation). Googlebot honors this signal.
    document.title = '404 — Page not found · ClientFinderBD';
  }, []);

  return (
    <main className="min-h-screen bg-slate-50 grid place-items-center px-5 py-16">
      <div className="max-w-md w-full text-center">
        <Link to="/" className="inline-block mb-8" aria-label="ClientFinderBD home">
          <Logo size="md"/>
        </Link>
        <div className="card p-8">
          <div className="en text-7xl font-extrabold tracking-tight bg-gradient-to-br from-red-500 to-red-700 bg-clip-text text-transparent leading-none mb-4">
            404
          </div>
          <h1 className="text-xl font-bold text-slate-900 mb-2">এই page টা খুঁজে পাওয়া যাচ্ছে না</h1>
          <p className="text-sm text-slate-500 mb-6 leading-relaxed">
            URL এ একটু typo হয়ে থাকতে পারে অথবা page টা সরিয়ে দেওয়া হয়েছে। নিচের link থেকে ফিরে যান।
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <Link to="/" className="bg-red-500 hover:bg-red-600 text-white font-bold py-3 rounded-lg transition shadow-md shadow-red-500/30">Home</Link>
            <Link to="/pricing" className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold py-3 rounded-lg transition">Pricing</Link>
            <Link to="/calculator" className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold py-3 rounded-lg transition">ROI Calculator</Link>
            <Link to="/login" className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold py-3 rounded-lg transition">Login</Link>
          </div>
          <p className="text-[11px] text-slate-400 mt-6">
            সমস্যা থাকলে — <a href="mailto:info@publicpulse.com.bd" className="text-red-500 font-semibold hover:underline">info@publicpulse.com.bd</a>
          </p>
        </div>
      </div>
    </main>
  );
}
