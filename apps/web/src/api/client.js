// API base URL injected by SST at build time (Lambda Function URL).
// Falls back to /api proxy in dev (vite proxy) or local.
// Lambda Function URLs come with a trailing slash; strip it so we don't end
// up with `//api/...` which Lambda 404s on.
const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

// JWT bearer token stored in localStorage. The API and web are on different
// sites (lambda-url.aws vs publicpulse.com.bd), so the auth cookie is
// "third-party" and increasingly blocked by browsers (Chrome 3p-cookie
// phase-out, Safari ITP, Brave). The bearer token is the reliable transport;
// the cookie is set as a bonus for browsers that still allow it.
const TOKEN_KEY = 'cfbd_auth_token';
export const auth = {
  getToken: () => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } },
  setToken: (t) => { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch {} },
  clearToken: () => { try { localStorage.removeItem(TOKEN_KEY); } catch {} },
};

async function request(path, options = {}) {
  const url = API_BASE ? `${API_BASE}/api${path}` : `/api${path}`;
  const token = auth.getToken();
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (token && !headers.Authorization) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(url, {
    credentials: 'include',
    headers,
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    // 401 on /auth/me means our token is dead; clear it so the UI doesn't
    // get stuck in a "logged in but every request 401s" zombie state.
    if (res.status === 401 && path === '/auth/me') auth.clearToken();
    // Surface field-level Zod validation errors when the server provides
    // them so checkout failures are debuggable instead of opaque "Invalid input".
    let msg = err.error || `HTTP ${res.status}`;
    if (err.details?.fieldErrors) {
      const fields = Object.entries(err.details.fieldErrors).map(([k, v]) => `${k}: ${v.join(', ')}`).join(' · ');
      if (fields) msg = `${msg} — ${fields}`;
    }
    throw new Error(msg);
  }
  return res.json();
}

export const api = {
  // Auth
  signup: (data) => request('/auth/signup', { method: 'POST', body: JSON.stringify(data) }),
  login:  (data) => request('/auth/login',  { method: 'POST', body: JSON.stringify(data) }),
  logout: ()      => request('/auth/logout', { method: 'POST' }),
  me:     ()      => request('/auth/me'),

  // Catalog
  packages: () => request('/catalog/packages'),
  niches:   () => request('/catalog/niches'),
  folders:  () => request('/catalog/folders'),
  stats:    () => request('/catalog/stats'),

  // EPS
  initPayment:     (data)  => request('/eps/init',     { method: 'POST', body: JSON.stringify(data) }),
  finalizePayment: (txnId) => request('/eps/finalize', { method: 'POST', body: JSON.stringify({ txnId }) }),

  // Customer orders
  myOrders:    ()        => request('/orders'),
  myOrder:     (txn)     => request(`/orders/${txn}`),
  downloadUrl: (txn, fc) => request(`/orders/${txn}/download/${fc}`),

  // Admin
  admin: {
    stats:    () => request('/admin/stats'),
    orders:   (q='') => request('/admin/orders' + q),
    order:    (id) => request(`/admin/orders/${id}`),
    refund:   (id, reason) => request(`/admin/orders/${id}/refund`, { method: 'POST', body: JSON.stringify({ reason }) }),
    folders:  () => request('/admin/folders'),
    patchFolder: (code, data) => request(`/admin/folders/${code}`, { method: 'PATCH', body: JSON.stringify(data) }),
    uploadUrl: (code) => request(`/admin/folders/${code}/upload-url`, { method: 'POST' }),
    uploadComplete: (code) => request(`/admin/folders/${code}/upload-complete`, { method: 'POST' }),
    users:    (q='') => request('/admin/users' + q),
    user:     (id) => request(`/admin/users/${id}`),
  },
};

/**
 * Upload a CSV file to S3 directly using a pre-signed URL.
 * Bypasses Lambda 6MB body limit. Used by admin folder upload.
 */
export async function uploadFolderCsv(folderCode, file, onProgress) {
  // 1. Get signed upload URL + the Content-Disposition the signature expects
  const { uploadUrl, contentDisposition } = await api.admin.uploadUrl(folderCode);

  // 2. PUT file directly to S3 — must echo back the exact headers signed
  //    by the API (Content-Type + Content-Disposition), or S3 rejects it.
  await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl);
    xhr.setRequestHeader('Content-Type', 'text/csv');
    if (contentDisposition) xhr.setRequestHeader('Content-Disposition', contentDisposition);
    if (onProgress) {
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
      };
    }
    xhr.onload = () => xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload failed: ${xhr.status}`));
    xhr.onerror = () => reject(new Error('Upload failed'));
    xhr.send(file);
  });

  // 3. Notify backend to record metadata
  return api.admin.uploadComplete(folderCode);
}
