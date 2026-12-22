import { useSyncExternalStore } from 'react';

// Globale Watchlist (localStorage), von überall nutzbar
const KEY = 'marktpuls-watchlist';
const META = 'marktpuls-watchmeta'; // Name und Typ gemerkter Werte, die nicht in der eigenen Datenbank stehen
const DEFAULT = ['urth', 'bitcoin', 'nvda', 'aapl', 'gcf'];
const RENAMED = { 'eunl-de': 'urth', 'sap-de': 'sap' }; // frühere Kennungen
const read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const stored = read(KEY);
let ids = Array.isArray(stored) ? [...new Set(stored.map((id) => RENAMED[id] ?? id))] : DEFAULT;
let meta = read(META) ?? {};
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
    meta: (id) => meta[id] ?? { name: id, symbol: '' },
    toggle: (id, a) => {
      if (a?.live) {
        meta = { ...meta, [id]: { name: a.name, symbol: a.symbol, type: a.type } };
        try { localStorage.setItem(META, JSON.stringify(meta)); } catch { /* ignore */ }
      }
      save(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
    },
  };
}
