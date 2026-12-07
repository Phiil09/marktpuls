import { useSyncExternalStore } from 'react';

// Globale Watchlist (localStorage), von überall nutzbar
const KEY = 'marktpuls-watchlist';
const DEFAULT = ['urth', 'bitcoin', 'nvda', 'aapl', 'gcf'];
let ids;
try { const x = JSON.parse(localStorage.getItem(KEY)); ids = Array.isArray(x) ? x : DEFAULT; } catch { ids = DEFAULT; }
const listeners = new Set();

function save(next) {
  ids = next;
  try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch { /* ignore */ }
  listeners.forEach((l) => l());
}

export function useWatchlist() {
  const list = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => ids);
  return {
    ids: list,
    has: (id) => list.includes(id),
    toggle: (id) => save(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]),
  };
}
