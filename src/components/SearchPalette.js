import { useEffect, useMemo, useRef, useState } from 'react';
import { html } from '../lib/html.js';
import { formatPrice } from '../lib/format.js';
import { searchAssets, searchCryptoLive, searchGlobal, getAsset, getAssets } from '../data/assets.js';
import { assetHref } from '../hooks/useRoute.js';
import { Icon } from './Icon.js';
import { Sparkline } from './Sparkline.js';
import { AssetAvatar, TypeBadge, SignalBadge, Change } from './AssetBits.js';

const FILTERS = [['all', 'Alle'], ['stock', 'Aktien'], ['etf', 'ETFs'], ['crypto', 'Krypto'], ['commodity', 'Rohstoffe']];
const liveCache = new Map(); // Suchbegriff → CoinGecko-Treffer (schont das Abruf-Limit)
const SUGGEST = ['Nvidia', 'MSCI World', 'Bitcoin', 'Gold', 'Apple', 'Dividende', 'Quanten'];

/** Such-Overlay (⌘K / Strg+K / „/“) mit Tastatur-Navigation und Live-Krypto-Suche */
export function SearchPalette({ open, onClose }) {
  const [q, setQ] = useState('');
  const [type, setType] = useState('all');
  const [sel, setSel] = useState(0);
  const [live, setLive] = useState({ items: [], loading: false, error: null });
  const [world, setWorld] = useState({ items: [], loading: false, error: null });
  const inputRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    if (open) { setQ(''); setType('all'); setSel(0); setTimeout(() => inputRef.current?.focus(), 30); document.body.style.overflow = 'hidden'; }
    else document.body.style.overflow = '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  const local = useMemo(() => {
    if (!q.trim()) {
      const all = type === 'all' ? getAssets() : getAssets().filter((a) => a.type === type);
      return [...all].sort((a, b) => Math.abs(b.stats.change1d) - Math.abs(a.stats.change1d)).slice(0, 8);
    }
    return searchAssets(q, type).slice(0, 12);
  }, [q, type]);

  // Live-Suche in Kryptowährungen (CoinGecko), entprellt
  useEffect(() => {
    if (!open || q.trim().length < 2 || !(type === 'all' || type === 'crypto')) { setLive({ items: [], loading: false, error: null }); return; }
    const ctrl = new AbortController();
    const filt = (items) => items.filter((c) => !getAsset(c.id) && !getAssets().some((a) => a.cg === c.id)).slice(0, 5);
    const ck = q.trim().toLowerCase();
    if (liveCache.has(ck)) { setLive({ items: filt(liveCache.get(ck)), loading: false, error: null }); return; }
    setLive((l) => ({ ...l, loading: true }));
    const t = setTimeout(() => {
      searchCryptoLive(q, ctrl.signal)
        .then((items) => { if (!items.partial) liveCache.set(ck, items); return items; })
        .then((items) => setLive({ items: items.filter((c) => !getAsset(c.id) && !getAssets().some((a) => a.cg === c.id)).slice(0, 5), loading: false, error: null }))
        .catch((e) => e.name !== 'AbortError' && setLive({ items: [], loading: false, error: e.message || 'Live-Suche nicht erreichbar' }));
    }, 350);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q, type, open]);

  // Weltweite Suche: alle Aktien & ETFs aller Börsen (Twelve Data, ohne Key)
  useEffect(() => {
    if (!open || q.trim().length < 2 || !['all', 'stock', 'etf'].includes(type)) { setWorld({ items: [], loading: false, error: null }); return; }
    const ctrl = new AbortController();
    setWorld((w) => ({ ...w, loading: true }));
    const t = setTimeout(() => {
      searchGlobal(q, ctrl.signal)
        .then((items) => {
          const known = new Set(getAssets().map((a) => (a.td ?? a.symbol).toUpperCase()));
          setWorld({ items: items.filter((g) => (type === 'all' || g.type === type) && !(g.us && known.has(g.symbol.toUpperCase()))).slice(0, 8), loading: false, error: null });
        })
        .catch((e) => e.name !== 'AbortError' && setWorld({ items: [], loading: false, error: e.message }));
    }, 400);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q, type, open]);

  const results = [...local, ...live.items, ...world.items];
  useEffect(() => setSel(0), [q, type]);
  useEffect(() => setSel((s) => Math.min(s, Math.max(0, results.length - 1))), [results.length]);

  const go = (a) => { location.hash = assetHref(a); onClose(); };
  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.max(0, Math.min(results.length - 1, s + 1))); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
    else if (e.key === 'Enter' && results[sel]) { e.preventDefault(); go(results[sel]); }
    else if (e.key === 'Escape') onClose();
    else if (e.key === 'Tab') {
      e.preventDefault();
      const i = FILTERS.findIndex(([id]) => id === type);
      setType(FILTERS[(i + (e.shiftKey ? FILTERS.length - 1 : 1)) % FILTERS.length][0]);
    }
  };
  useEffect(() => { listRef.current?.querySelector(`[data-i="${sel}"]`)?.scrollIntoView({ block: 'nearest' }); }, [sel]);

  if (!open) return null;

  return html`
    <div className="fixed inset-0 z-50 flex items-start justify-center p-0 sm:p-6 sm:pt-[10vh]" role="dialog" aria-modal="true" aria-label="Suche">
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm fade-in" onClick=${onClose} />
      <div className="pop-in relative flex h-full w-full flex-col overflow-hidden bg-white shadow-2xl sm:h-auto sm:max-h-[75vh] sm:max-w-2xl sm:rounded-2xl sm:border sm:border-slate-200 dark:bg-slate-900 sm:dark:border-white/10">
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 dark:border-white/10">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 text-slate-400"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input ref=${inputRef} value=${q} onChange=${(e) => setQ(e.target.value)} onKeyDown=${onKey}
            placeholder=${window.innerWidth < 640 ? 'Suchen …' : 'Aktie, ETF, Krypto oder Rohstoff – weltweit …'} aria-label="Suchbegriff" autoFocus
            className="h-14 flex-1 bg-transparent text-base outline-none placeholder:text-slate-400" autoComplete="off" spellCheck="false" />
          ${(live.loading || world.loading) && html`<div className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-500" />`}
          <button type="button" onClick=${onClose} className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-500 dark:border-white/10">
            <span className="hidden sm:inline">ESC</span><span className="sm:hidden">Schließen</span></button>
        </div>

        <div className="flex gap-1.5 overflow-x-auto border-b border-slate-200 px-4 py-2.5 no-scrollbar dark:border-white/10">
          ${FILTERS.map(([id, l]) => html`
            <button key=${id} type="button" onClick=${() => { setType(id); inputRef.current?.focus(); }}
              className=${'shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ' + (type === id
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10')}>${l}</button>`)}
        </div>

        <div ref=${listRef} className="flex-1 overflow-y-auto p-2">
          ${!q.trim() && html`
            <div className="px-2 pb-2 pt-1">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Beliebte Suchen</div>
              <div className="flex flex-wrap gap-1.5">
                ${SUGGEST.map((s) => html`<button key=${s} type="button" onClick=${() => setQ(s)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-600 hover:border-indigo-400 hover:text-indigo-500 dark:border-white/10 dark:text-slate-300">${s}</button>`)}
              </div>
              <div className="mb-1 mt-4 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Größte Bewegungen heute</div>
            </div>`}

          ${local.map((a, i) => html`<${Row} key=${a.id} asset=${a} i=${i} active=${sel === i} onHover=${() => setSel(i)} onPick=${() => go(a)} />`)}

          ${live.items.length > 0 && html`
            <div className="mb-1 mt-3 flex items-center gap-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" /> Weitere Kryptos · live via CoinGecko
            </div>
            ${live.items.map((c, j) => {
              const i = local.length + j;
              return html`
                <button key=${c.id} type="button" data-i=${i} onMouseEnter=${() => setSel(i)} onClick=${() => go(c)}
                  className=${'flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left ' + (sel === i ? 'bg-slate-100 dark:bg-white/5' : '')}>
                  <${AssetAvatar} asset=${c} size=${36} />
                  <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">${c.name}</div>
                    <div className="font-mono text-xs text-slate-500">${c.symbol}${c.rank ? ` · #${c.rank}` : ''}</div></div>
                  <span className="text-xs text-slate-400">Live laden →</span>
                </button>`;
            })}`}

          ${world.items.length > 0 && html`
            <div className="mb-1 mt-3 flex items-center gap-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <${Icon} name="Globe" size=${12} /> Weltweit · alle Börsen
            </div>
            ${world.items.map((g, j) => {
              const i = local.length + live.items.length + j;
              return html`
                <button key=${g.id} type="button" data-i=${i} onMouseEnter=${() => setSel(i)} onClick=${() => go(g)}
                  className=${'flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left ' + (sel === i ? 'bg-slate-100 dark:bg-white/5' : '')}>
                  <${AssetAvatar} asset=${g} size=${36} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2"><span className="truncate text-sm font-semibold">${g.name}</span><${TypeBadge} type=${g.type} /></div>
                    <div className="truncate text-xs text-slate-500"><span className="font-mono">${g.symbol}</span> · ${g.exchange} · ${g.country}${g.listings > 1 ? ` · ${g.listings} Börsen` : ''}</div>
                  </div>
                  <span className=${'shrink-0 text-xs ' + (g.us ? 'text-emerald-500' : 'text-slate-400')}>${g.us ? 'Analyse →' : 'Details →'}</span>
                </button>`;
            })}`}

          ${q.trim() && !results.length && !live.loading && !world.loading && !live.error && !world.error && html`
            <div className="px-4 py-12 text-center text-sm text-slate-500">
              Keine Treffer für „${q}“.<br />
              <span className="text-xs text-slate-400">Gesucht wird in der eigenen Datenbank, in Kryptos mit nennenswertem Handel und in Aktien & ETFs weltweit.</span>
            </div>`}
          ${world.error && html`<div className="px-3 py-2 text-xs text-amber-500">${world.error}</div>`}
          ${live.error && html`<div className="px-3 py-2 text-xs text-amber-500">${live.error}</div>`}
        </div>

        <div className="hidden items-center gap-4 border-t border-slate-200 px-4 py-2 text-[11px] text-slate-400 sm:flex dark:border-white/10">
          <span><kbd className="kbd">↑</kbd> <kbd className="kbd">↓</kbd> auswählen</span>
          <span><kbd className="kbd">↵</kbd> öffnen</span>
          <span><kbd className="kbd">Tab</kbd> Kategorie</span>
          <span className="ml-auto">${getAssets().length} Assets · weltweite Suche</span>
        </div>
      </div>
    </div>
  `;
}

function Row({ asset, i, active, onHover, onPick }) {
  const up = asset.stats.r1m >= 0;
  return html`
    <button type="button" data-i=${i} onMouseEnter=${onHover} onClick=${onPick}
      className=${'flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition ' + (active ? 'bg-slate-100 dark:bg-white/5' : '')}>
      <${AssetAvatar} asset=${asset} size=${38} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2"><span className="truncate text-sm font-semibold">${asset.name}</span><${TypeBadge} type=${asset.type} /></div>
        <div className="truncate text-xs text-slate-500"><span className="font-mono">${asset.symbol}</span> · ${asset.sector}</div>
      </div>
      <div className="hidden w-20 sm:block"><${Sparkline} data=${asset.series.slice(-30).map((p) => p.v)} color=${up ? '#10b981' : '#f43f5e'} height=${28} /></div>
      <div className="w-24 text-right">
        <div className="font-mono text-sm font-semibold tabular">${formatPrice(asset.stats.last)}</div>
        <${Change} value=${asset.stats.change1d} className="text-xs" />
      </div>
      <div className="hidden sm:block"><${SignalBadge} signal=${asset.signal} /></div>
    </button>
  `;
}
