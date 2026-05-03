import { useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { Logo } from '../components/Logo';
import { api } from '../api/client';
import { trackPurchase } from '../lib/pixel';
import { useAuth } from '../lib/auth';

export function PaymentSuccess() {
  const [params] = useSearchParams();
  const txn = params.get('txn') || params.get('merchantTransactionId') || params.get('MerchantTransactionId') || '';
  const [state, setState] = useState({ loading: true, error: null });
  const auth = useAuth();

  useEffect(() => {
    if (!txn) { setState({ loading: false, error: 'missing_txn' }); return; }
    api.finalizePayment(txn)
      .then((r) => {
        // Auto-log-in the buyer using the token returned by finalize.
        // Auth cookie can't survive the EPS round-trip across origins.
        if (r?.token && r?.user) auth.adoptSession({ user: r.user, token: r.token });
        if (r?.amountBdt) {
          trackPurchase({
            packageCode: r.packageCode,
            packageName: r.packageName,
            value: r.amountBdt,
            txnId: r.txnId,
          });
        }
        setState({ loading: false, error: null });
      })
      .catch(err => setState({ loading: false, error: err.message || 'verification_failed' }));
  }, [txn]);

  if (!state.loading && state.error) {
    return <Navigate to={`/payment/failed?reason=${encodeURIComponent(state.error)}&txn=${encodeURIComponent(txn)}`} replace/>;
  }

  return (
    <ResultLayout
      emoji={state.loading ? '⏳' : '✅'}
      title={state.loading ? 'Verifying payment…' : 'Payment Successful! 🎉'}
      subtitle={state.loading ? 'Payment confirm করছি — কয়েক সেকেন্ড সময় লাগবে।' : 'আপনার CSV files ready হচ্ছে।'}
    >
      {!state.loading && (
        <>
          <p className="mb-6 text-slate-600">আপনার dashboard এ order দেখুন এবং folders download করুন। আপনার ইমেইলেও link পাঠানো হয়েছে।</p>
          {txn && <p className="font-mono text-xs text-slate-400 mb-6">Transaction: {txn}</p>}
          <Link to="/dashboard" className="btn-primary w-full">Go to Dashboard →</Link>
        </>
      )}
    </ResultLayout>
  );
}
export function PaymentFailed() {
  const [params] = useSearchParams();
  return (
    <ResultLayout emoji="❌" title="Payment Failed" subtitle="চিন্তা করবেন না — কোন টাকা কাটা হয়নি।">
      <p className="mb-6 text-slate-600">আবার চেষ্টা করুন। যদি সমস্যা থেকে যায়, support এ contact করুন।</p>
      {params.get('reason') && <p className="text-xs text-slate-400 mb-4">Reason: {params.get('reason')}</p>}
      <Link to="/" className="btn-primary w-full">আবার Try করুন</Link>
    </ResultLayout>
  );
}
export function PaymentCancelled() {
  return (
    <ResultLayout emoji="⚠️" title="Payment Cancelled" subtitle="আপনি payment cancel করেছেন।">
      <p className="mb-6 text-slate-600">যেকোনো সময় আবার আসুন — আপনার pack এখনও available।</p>
      <Link to="/" className="btn-primary w-full">Back to Home</Link>
    </ResultLayout>
  );
}

function ResultLayout({ emoji, title, subtitle, children }) {
  return (
    <div className="min-h-screen bg-slate-50 grid place-items-center px-5 py-12">
      <div className="w-full max-w-md">
        <Link to="/" className="flex justify-center mb-8"><Logo size="md"/></Link>
        <div className="card p-8 text-center">
          <div className="text-6xl mb-4">{emoji}</div>
          <h1 className="en text-2xl font-bold tracking-tight mb-2">{title}</h1>
          <p className="text-slate-500 mb-6">{subtitle}</p>
          {children}
        </div>
      </div>
    </div>
  );
}
