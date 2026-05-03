import { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Landing } from './pages/Landing';
import { Checkout } from './pages/Checkout';
import { Login, Signup } from './pages/Auth';
import { Dashboard } from './pages/Dashboard';
import { PaymentSuccess, PaymentFailed, PaymentCancelled } from './pages/PaymentResult';
import { NotFound } from './pages/NotFound';
import { AdminApp } from './pages/admin/AdminApp';
import { useAuth } from './lib/auth';
import { trackPageView } from './lib/pixel';

function Protected({ children, admin }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen grid place-items-center text-slate-400">Loading...</div>;
  if (!user) return <Navigate to="/login" replace/>;
  if (admin && user.role !== 'admin') return <Navigate to="/dashboard" replace/>;
  return children;
}

export function App() {
  const location = useLocation();
  // SPA route changes don't trigger the index.html pixel snippet, so fire
  // PageView manually whenever the URL changes. Push to GTM dataLayer too
  // so any analytics tag listening for `route_change` works.
  useEffect(() => {
    trackPageView();
    if (typeof window !== 'undefined' && window.dataLayer) {
      window.dataLayer.push({ event: 'route_change', page_path: location.pathname + location.search });
    }
  }, [location.pathname, location.search]);

  return (
    <Routes>
      {/* Landing renders for /, /pricing, /calculator, /about — it reads
          the pathname and scrolls to the matching section. Keeps URLs
          clean ("/pricing" instead of "/#pricing") and SEO-friendly. */}
      <Route path="/"           element={<Landing/>}/>
      <Route path="/pricing"    element={<Landing/>}/>
      <Route path="/calculator" element={<Landing/>}/>
      <Route path="/about"      element={<Landing/>}/>
      <Route path="/checkout"  element={<Checkout/>}/>
      <Route path="/login"     element={<Login/>}/>
      <Route path="/signup"    element={<Signup/>}/>
      <Route path="/dashboard" element={<Protected><Dashboard/></Protected>}/>
      <Route path="/admin/*"   element={<Protected admin><AdminApp/></Protected>}/>
      <Route path="/payment/success"   element={<PaymentSuccess/>}/>
      <Route path="/payment/failed"    element={<PaymentFailed/>}/>
      <Route path="/payment/cancelled" element={<PaymentCancelled/>}/>
      <Route path="*" element={<NotFound/>}/>
    </Routes>
  );
}
