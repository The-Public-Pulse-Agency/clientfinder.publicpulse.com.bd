import { useEffect, useState } from 'react';
import { useAuth } from '../../lib/auth';
import { api, uploadFolderCsv } from '../../api/client';
import { DashNav } from '../Dashboard';

export function AdminApp() {
  const auth = useAuth();
  const [tab, setTab] = useState('dashboard');

  if (!auth.user || auth.user.role !== 'admin') {
    return <div className="min-h-screen grid place-items-center text-slate-500">Admin access required.</div>;
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <DashNav user={auth.user} onLogout={auth.logout} admin/>
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-5 flex gap-1 overflow-x-auto">
          {[['dashboard', '📊 Dashboard'], ['orders', '📦 Orders'], ['folders', '📁 Folders'], ['users', '👥 Users']].map(([key, label]) => (
            <button key={key} onClick={() => setTab(key)}
              className={`px-4 py-3 text-sm font-semibold border-b-2 transition whitespace-nowrap
                ${tab === key ? 'border-red-500 text-red-500' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>{label}</button>
          ))}
        </div>
      </div>
      <main className="max-w-7xl mx-auto px-5 py-8">
        {tab === 'dashboard' && <DashboardTab/>}
        {tab === 'orders'    && <OrdersTab/>}
        {tab === 'folders'   && <FoldersTab/>}
        {tab === 'users'     && <UsersTab/>}
      </main>
    </div>
  );
}

function DashboardTab() {
  const [data, setData] = useState(null);
  useEffect(() => { api.admin.stats().then(setData); }, []);
  if (!data) return <div className="text-slate-400">Loading...</div>;
  return (
    <div>
      <h1 className="en text-2xl font-bold mb-6">Dashboard</h1>
      <div className="grid sm:grid-cols-3 gap-4 mb-8">
        <Stat label="Today's Orders" num={data.today.orders} sub={`৳${Number(data.today.revenue).toLocaleString()}`}/>
        <Stat label="This Month" num={data.month.orders} sub={`৳${Number(data.month.revenue).toLocaleString()}`}/>
        <Stat label="Total" num={data.total.orders} sub={`৳${Number(data.total.revenue).toLocaleString()} · ${data.total.customers} customers`}/>
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="card p-5">
          <h3 className="en font-bold mb-3">Sales by Package</h3>
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-slate-500"><th className="py-2">Package</th><th>Sales</th><th>Revenue</th></tr></thead>
            <tbody>
              {data.byPackage.map(r => (
                <tr key={r.code} className="border-t border-slate-100">
                  <td className="py-2 font-semibold">{r.name}</td>
                  <td>{r.sales}</td>
                  <td className="en font-bold">৳{Number(r.revenue).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card p-5">
          <h3 className="en font-bold mb-3">Recent Orders</h3>
          <div className="space-y-2 text-sm">
            {data.recentOrders.map(o => (
              <div key={o.txn_id} className="flex justify-between items-center py-2 border-b border-slate-100 last:border-0">
                <div>
                  <div className="font-mono text-xs text-slate-400">{o.txn_id}</div>
                  <div className="text-xs text-slate-600">{o.email}</div>
                </div>
                <div className="text-right">
                  <div className="en font-bold">৳{o.amount_bdt}</div>
                  <span className={`text-[10px] px-2 py-0.5 rounded en font-bold tracking-wider ${
                    o.status === 'success' ? 'bg-green-50 text-green-700' :
                    o.status === 'pending' ? 'bg-yellow-50 text-yellow-700' :
                    'bg-red-50 text-red-700'}`}>{o.status.toUpperCase()}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function OrdersTab() {
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');
  const load = () => {
    const q = new URLSearchParams();
    if (filter) q.set('status', filter);
    if (search) q.set('search', search);
    api.admin.orders('?' + q.toString()).then(r => setOrders(r.orders));
  };
  useEffect(load, [filter, search]);
  const refund = async (id) => {
    if (!confirm('Refund this order via EPS?')) return;
    try { await api.admin.refund(id, 'Admin manual refund'); load(); alert('Refunded'); }
    catch (err) { alert(err.message); }
  };
  return (
    <div>
      <div className="flex flex-wrap gap-3 mb-5 items-center">
        <h1 className="en text-2xl font-bold flex-1">Orders</h1>
        <input placeholder="Search txn/email/name..." value={search} onChange={e => setSearch(e.target.value)} className="input max-w-xs"/>
        <select value={filter} onChange={e => setFilter(e.target.value)} className="input max-w-[150px]">
          <option value="">All status</option><option value="success">Success</option>
          <option value="pending">Pending</option><option value="failed">Failed</option>
          <option value="cancelled">Cancelled</option><option value="refunded">Refunded</option>
        </select>
      </div>
      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
            <tr><th className="py-3 px-4">Txn / Customer</th><th>Pack</th><th>Amount</th><th>Status</th><th>Date</th><th></th></tr>
          </thead>
          <tbody>
            {orders.map(o => (
              <tr key={o.id} className="border-t border-slate-100">
                <td className="py-3 px-4">
                  <div className="font-mono text-xs">{o.txn_id}</div>
                  <div className="text-xs text-slate-500">{o.name} · {o.email}</div>
                </td>
                <td className="text-sm font-semibold">{o.package_name}</td>
                <td className="en font-bold">৳{o.amount_bdt}</td>
                <td>
                  <span className={`text-[10px] px-2 py-0.5 rounded en font-bold tracking-wider ${
                    o.status === 'success' ? 'bg-green-50 text-green-700' :
                    o.status === 'pending' ? 'bg-yellow-50 text-yellow-700' :
                    'bg-red-50 text-red-700'}`}>{o.status.toUpperCase()}</span>
                </td>
                <td className="text-xs text-slate-500">{new Date(o.created_at).toLocaleString()}</td>
                <td className="text-right pr-4">
                  {o.status === 'success' && <button onClick={() => refund(o.id)} className="text-xs text-red-500 font-semibold hover:underline">Refund</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function FoldersTab() {
  const [folders, setFolders] = useState([]);
  const [uploading, setUploading] = useState(null);
  const [progress, setProgress] = useState(0);
  const load = () => api.admin.folders().then(r => setFolders(r.folders));
  useEffect(load, []);

  const upload = async (code) => {
    const fileEl = document.createElement('input');
    fileEl.type = 'file';
    fileEl.accept = '.csv';
    fileEl.onchange = async () => {
      if (!fileEl.files[0]) return;
      setUploading(code); setProgress(0);
      try {
        await uploadFolderCsv(code, fileEl.files[0], setProgress);
        alert(`✓ ${code}.csv uploaded`);
        load();
      } catch (err) {
        alert(`Upload failed: ${err.message}`);
      } finally {
        setUploading(null); setProgress(0);
      }
    };
    fileEl.click();
  };

  const setStatus = async (code, status) => {
    await api.admin.patchFolder(code, { status });
    load();
  };

  return (
    <div>
      <h1 className="en text-2xl font-bold mb-6">Folders (CFBD01–CFBD40)</h1>
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
        {folders.map(f => (
          <div key={f.code} className="card p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-sm font-bold">{f.code}</span>
              <span className={`text-[9px] en font-extrabold tracking-wider px-2 py-0.5 rounded ${
                f.status === 'available' ? 'bg-green-50 text-green-700' :
                f.status === 'coming_soon' ? 'bg-yellow-50 text-yellow-700' :
                'bg-slate-100 text-slate-500'}`}>{f.status.toUpperCase()}</span>
            </div>
            <div className="text-xs text-slate-500 mb-3">
              Sold: {f.sold_count}{f.stock_cap ? `/${f.stock_cap}` : ''}<br/>
              {f.size_bytes ? `${(f.size_bytes / 1024 / 1024).toFixed(1)}MB` : 'No file'}
            </div>
            <div className="flex flex-col gap-1.5">
              <button onClick={() => upload(f.code)} disabled={uploading === f.code}
                className="text-xs bg-slate-800 hover:bg-red-500 text-white py-1.5 rounded font-semibold transition disabled:opacity-50">
                {uploading === f.code ? `${progress}%` : '📤 Upload CSV'}
              </button>
              <select value={f.status} onChange={e => setStatus(f.code, e.target.value)} className="text-xs px-2 py-1 border border-slate-200 rounded">
                <option value="available">Available</option>
                <option value="coming_soon">Coming Soon</option>
                <option value="disabled">Disabled</option>
              </select>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function UsersTab() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  useEffect(() => {
    const q = search ? `?search=${encodeURIComponent(search)}` : '';
    api.admin.users(q).then(r => setUsers(r.users));
  }, [search]);
  return (
    <div>
      <div className="flex gap-3 mb-5">
        <h1 className="en text-2xl font-bold flex-1">Users</h1>
        <input placeholder="Search name/email/phone..." value={search} onChange={e => setSearch(e.target.value)} className="input max-w-xs"/>
      </div>
      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
            <tr><th className="py-3 px-4">Name</th><th>Email / Phone</th><th>Role</th><th>Orders</th><th>Spent</th><th>Joined</th></tr>
          </thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id} className="border-t border-slate-100">
                <td className="py-3 px-4 font-semibold">{u.name}</td>
                <td>
                  <div className="text-xs">{u.email}</div>
                  <div className="text-xs text-slate-500">{u.phone}</div>
                </td>
                <td>
                  <span className={`text-[10px] en font-bold px-2 py-0.5 rounded ${
                    u.role === 'admin' ? 'bg-red-50 text-red-700' : 'bg-slate-100 text-slate-600'}`}>{u.role}</span>
                </td>
                <td>{u.paid_orders}</td>
                <td className="en font-bold">৳{Number(u.total_spent).toLocaleString()}</td>
                <td className="text-xs text-slate-500">{new Date(u.created_at).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Stat({ label, num, sub }) {
  return (
    <div className="card p-5">
      <div className="text-xs en font-bold tracking-widest uppercase text-slate-500 mb-1">{label}</div>
      <div className="en text-3xl font-extrabold tracking-tight">{num}</div>
      <div className="text-sm text-slate-500 mt-1">{sub}</div>
    </div>
  );
}
