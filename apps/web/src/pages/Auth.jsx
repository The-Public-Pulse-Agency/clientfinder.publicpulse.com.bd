import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Logo } from '../components/Logo';
import { useAuth } from '../lib/auth';
import { api } from '../api/client';

export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const auth = useAuth();
  const nav = useNavigate();
  const loc = useLocation();

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      const u = await auth.login(email, password);
      const next = loc.state?.from || (u.role === 'admin' ? '/admin' : '/dashboard');
      nav(next);
    } catch (err) {
      setError(err.message || 'Login failed');
    }
    setLoading(false);
  };

  return (
    <AuthLayout title="Login" subtitle="আপনার dashboard এ access নিন">
      <form onSubmit={submit} className="space-y-4">
        <Field label="ইমেইল" type="email" value={email} onChange={setEmail} placeholder="you@example.com"/>
        <Field label="পাসওয়ার্ড" type="password" value={password} onChange={setPassword} placeholder="••••••••"/>
        {error && <div className="p-3 bg-red-50 border border-red-500 rounded-lg text-red-700 text-sm">{error}</div>}
        <button disabled={loading} className="btn-primary w-full">{loading ? '...' : 'Login →'}</button>
        <p className="text-center text-sm text-slate-500">
          নতুন? পেমেন্ট করার সময় account তৈরি হয়ে যাবে · <Link to="/" className="text-red-500 font-semibold">Buy a pack</Link>
        </p>
      </form>
    </AuthLayout>
  );
}

export function Signup() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const auth = useAuth();
  const nav = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      const r = await api.signup(form);
      auth.adoptSession({ user: r.user, token: r.token });
      nav('/dashboard');
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  };

  return (
    <AuthLayout title="Sign up" subtitle="নতুন account তৈরি করুন">
      <form onSubmit={submit} className="space-y-4">
        <Field label="পূর্ণ নাম" value={form.name} onChange={v => setForm({...form, name: v})}/>
        <Field label="ইমেইল" type="email" value={form.email} onChange={v => setForm({...form, email: v})}/>
        <Field label="মোবাইল (10 digits)" value={form.phone} onChange={v => setForm({...form, phone: v.replace(/\D/g,'')})}/>
        <Field label="পাসওয়ার্ড (৬+)" type="password" value={form.password} onChange={v => setForm({...form, password: v})}/>
        {error && <div className="p-3 bg-red-50 border border-red-500 rounded-lg text-red-700 text-sm">{error}</div>}
        <button disabled={loading} className="btn-primary w-full">{loading ? '...' : 'Sign up →'}</button>
        <p className="text-center text-sm text-slate-500">
          Already have an account? <Link to="/login" className="text-red-500 font-semibold">Login</Link>
        </p>
      </form>
    </AuthLayout>
  );
}

function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="min-h-screen bg-slate-50 grid place-items-center px-5 py-12">
      <div className="w-full max-w-md">
        <Link to="/" className="flex justify-center mb-8"><Logo size="md"/></Link>
        <div className="card p-8">
          <h1 className="en text-2xl font-bold tracking-tight mb-1">{title}</h1>
          <p className="text-sm text-slate-500 mb-6">{subtitle}</p>
          {children}
        </div>
      </div>
    </div>
  );
}

function Field({ label, type='text', value, onChange, placeholder }) {
  return (
    <div>
      <label className="text-xs en font-semibold text-slate-700 mb-1.5 block">{label}</label>
      <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} className="input" required/>
    </div>
  );
}
