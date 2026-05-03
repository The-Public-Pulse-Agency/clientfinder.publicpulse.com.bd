// Tiny niche-selection store. Survives across pages via sessionStorage so
// the customer doesn't lose their pick if they bounce between landing → pricing
// → checkout. Also exposes a subscribe hook for cross-component reactivity
// without pulling in zustand/redux for this single piece of state.

const KEY = 'cfbd_selected_niche';
const listeners = new Set();

export function getNiche() {
  try { return sessionStorage.getItem(KEY) || null; }
  catch { return null; }
}

export function setNiche(slug) {
  try {
    if (slug) sessionStorage.setItem(KEY, slug);
    else sessionStorage.removeItem(KEY);
  } catch {}
  listeners.forEach(fn => fn(slug));
}

export function clearNiche() { setNiche(null); }

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
