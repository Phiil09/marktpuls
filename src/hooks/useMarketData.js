import { useCallback, useEffect, useRef, useState } from 'react';
import { loadMarket } from '../data/api.js';

const REFRESH_MS = 60_000;

/** Lädt einen Markt (Demo oder Live), aktualisiert im Live-Modus jede Minute. */
export function useMarketData(marketId, live) {
  const [state, setState] = useState({ market: null, errors: [], loading: true });
  const reqId = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++reqId.current;
    setState((s) => ({ ...s, loading: true }));
    try {
      const { market, errors } = await loadMarket(marketId, { live });
      if (id === reqId.current) setState({ market, errors, loading: false });
    } catch (e) {
      if (id === reqId.current) setState((s) => ({ ...s, errors: [e.message], loading: false }));
    }
  }, [marketId, live]);

  useEffect(() => {
    refresh();
    if (!live) return undefined;
    const t = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(t);
  }, [refresh, live]);

  return { ...state, refresh };
}

/** Dark-/Light-Mode, gespeichert im Browser */
export function useTheme() {
  const [theme, setTheme] = useState(() =>
    document.documentElement.classList.contains('dark') ? 'dark' : 'light',
  );
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#05070d' : '#f6f7fb');
    try { localStorage.setItem('marktpuls-theme', theme); } catch (e) { /* privater Modus */ }
  }, [theme]);
  return [theme, () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))];
}

/** Einfacher localStorage-State */
export function useStoredState(key, initial) {
  const [v, setV] = useState(() => {
    try { const s = localStorage.getItem(key); return s != null ? JSON.parse(s) : initial; } catch { return initial; }
  });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* ignore */ } }, [key, v]);
  return [v, setV];
}
