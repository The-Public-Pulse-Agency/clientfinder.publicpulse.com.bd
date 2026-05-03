import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../components/Logo';
import { useAuth } from '../lib/auth';
import { api } from '../api/client';
import { setNiche } from '../lib/niche';

export function Dashboard() {
  const [orders, setOrders] = useState([]);
  const [niches, setNiches] = useState([]);
  const [loading, setLoading] = useState(true);
  const auth = useAuth();

  useEffect(() => {
    Promise.all([
      api.myOrders().then(r => setOrders(r.orders)),
      api.niches().then(r => setNiches(r.niches)).catch(() => {}),
    ]).finally(() => setLoading(false));
  }, []);

  // Niches the customer hasn't bought from yet — used for the repeat-purchase
  // section so they always see a clear "what's next."
  const ownedNicheSlugs = useMemo(
    () => new Set(orders.filter(o => o.status === 'success' && o.niche_slug).map(o => o.niche_slug)),
    [orders]
  );
  const unowned = useMemo(
    () => niches.filter(n => !ownedNicheSlugs.has(n.slug)).slice(0, 8),
    [niches, ownedNicheSlugs]
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <DashNav user={auth.user} onLogout={auth.logout}/>
      <main className="max-w-5xl mx-auto px-5 py-8">
        <h1 className="en text-3xl font-bold tracking-tight mb-1">Welcome, {auth.user?.name}</h1>
        <p className="text-slate-500 mb-8">আপনার orders এবং downloads এক জায়গায়</p>

        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="en font-bold">My Orders</h2>
            {orders.length > 0 && (
              <span className="en text-xs text-slate-500">{orders.length} order{orders.length > 1 ? 's' : ''}</span>
            )}
          </div>
          {loading ? (
            <div className="py-12 text-center text-slate-400">Loading…</div>
          ) : orders.length === 0 ? (
            <div className="py-12 text-center">
              <div className="text-5xl mb-3">📭</div>
              <p className="text-slate-500 mb-4">এখনও কোন order নেই</p>
              <Link to="/" className="btn-primary">Browse niches</Link>
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map(o => <OrderRow key={o.id} order={o}/>)}
            </div>
          )}
        </div>

        {orders.some(o => o.status === 'success') && unowned.length > 0 && (
          <ExploreNiches unowned={unowned} ownedCount={ownedNicheSlugs.size}/>
        )}
      </main>
    </div>
  );
}

function OrderRow({ order }) {
  const [folders, setFolders] = useState([]);
  const [open, setOpen] = useState(false);
  const expand = async () => {
    if (open) { setOpen(false); return; }
    setOpen(true);
    if (folders.length || order.status !== 'success') return;
    const r = await api.myOrder(order.txn_id);
    setFolders(r.folders);
  };
  const download = async (folderCode) => {
    const r = await api.downloadUrl(order.txn_id, folderCode);
    window.location.href = r.url;
  };
  const statusColors = {
    success: 'bg-green-50 text-green-700', pending: 'bg-yellow-50 text-yellow-700',
    failed: 'bg-red-50 text-red-700', cancelled: 'bg-slate-50 text-slate-500',
    refunded: 'bg-purple-50 text-purple-700',
  };
  return (
    <div className="border border-slate-200 rounded-xl overflow-hidden">
      <div onClick={expand} className="p-4 flex items-center justify-between gap-4 cursor-pointer hover:bg-slate-50 transition">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1.5">
            <span className="en font-bold text-sm">{order.package_name}</span>
            {order.niche_slug && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-100">
                <span>{order.niche_icon}</span>
                <span>{order.niche_name}</span>
              </span>
            )}
            <span className={`en text-[10px] font-extrabold tracking-wider px-2 py-0.5 rounded ${statusColors[order.status]}`}>{order.status.toUpperCase()}</span>
          </div>
          <div className="text-xs text-slate-500 font-mono truncate">{order.txn_id}</div>
        </div>
        <div className="text-right shrink-0">
          <div className="en font-extrabold text-lg">৳{order.amount_bdt}</div>
          <div className="text-xs text-slate-500">{new Date(order.created_at).toLocaleDateString()}</div>
        </div>
      </div>
      {order.status === 'success' && open && folders.length > 0 && (
        <div className="bg-slate-50 border-t border-slate-200 p-4">
          <div className="text-[11px] en font-bold tracking-wider uppercase text-slate-500 mb-3">
            {folders.length} folder{folders.length > 1 ? 's' : ''} · click to download CSV
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
            {folders.map(fc => (
              <button
                key={fc}
                onClick={() => download(fc)}
                className="bg-white hover:bg-red-500 hover:text-white hover:border-red-500 hover:shadow-md border border-slate-200 rounded-lg p-3 transition group text-left"
              >
                <div className="text-xl mb-1">📥</div>
                <div className="font-mono text-[11px] font-bold">{fc}</div>
                <div className="text-[10px] text-slate-500 group-hover:text-white/80">Download CSV</div>
              </button>
            ))}
          </div>
          <p className="text-[11px] text-slate-500 mt-3">
            Tip: download links work for ১৪ দিন. পরে আবার dashboard থেকে fresh link নিন।
          </p>
        </div>
      )}
    </div>
  );
}

function ExploreNiches({ unowned, ownedCount }) {
  return (
    <div className="mt-6 card p-6 relative overflow-hidden">
      <div className="absolute -top-12 -right-12 w-48 h-48 rounded-full blur-3xl opacity-30" style={{ background: 'radial-gradient(circle, rgba(211,47,47,0.5), transparent 70%)' }}/>
      <div className="relative">
        <div className="flex items-baseline justify-between gap-3 mb-1">
          <h2 className="en font-bold">Explore More Niches</h2>
          <span className="text-xs text-slate-500">{ownedCount} of 18 unlocked</span>
        </div>
        <p className="text-sm text-slate-600 mb-5">
          আপনার নতুন niche-এ আরেকটা pack নিলে — সেই niche এর জন্য আলাদা branded download পাবেন।
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
          {unowned.map(n => (
            <Link
              key={n.slug}
              to={`/?niche=${n.slug}#pricing`}
              onClick={() => setNiche(n.slug)}
              className="group bg-slate-50 hover:bg-red-50 border-2 border-slate-200 hover:border-red-500 rounded-xl px-3 py-3 transition"
            >
              <div className="text-xl mb-1 leading-none">{n.icon}</div>
              <div className="text-[12.5px] font-bold text-slate-800 group-hover:text-red-700 leading-tight">{n.name_en}</div>
              {n.name_bn && <div className="text-[11px] text-slate-500 mt-0.5 leading-tight">{n.name_bn}</div>}
            </Link>
          ))}
        </div>
        <Link to="/" className="inline-flex items-center gap-1 mt-5 text-sm en font-bold text-red-500 hover:text-red-700">
          Browse all 18 niches →
        </Link>
      </div>
    </div>
  );
}

export function DashNav({ user, onLogout, admin }) {
  return (
    <nav className="bg-white border-b border-slate-200 sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-5 h-16 flex items-center justify-between">
        <Link to={admin ? '/admin' : '/dashboard'}><Logo size="sm"/></Link>
        <div className="flex items-center gap-3">
          {!admin && <Link to="/" className="text-sm font-semibold text-slate-600 hover:text-slate-900">Buy more</Link>}
          <span className="hidden sm:inline text-sm text-slate-500">{user?.email}</span>
          <button onClick={onLogout} className="text-sm font-semibold text-red-500 hover:text-red-700">Logout</button>
        </div>
      </div>
    </nav>
  );
}
