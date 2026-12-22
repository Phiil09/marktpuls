import { useMemo, useState } from 'react';
import { html } from '../lib/html.js';
import { formatPrice } from '../lib/format.js';
import { getAssets, getAsset } from '../data/assets.js';
import { VERDICTS } from '../lib/analysis.js';
import { useHorizon } from '../hooks/useHorizon.js';
import { HorizonPicker } from './HorizonPicker.js';
import { useWatchlist } from '../hooks/useWatchlist.js';
import { assetHref } from '../hooks/useRoute.js';
import { Icon } from './Icon.js';
import { Sparkline } from './Sparkline.js';
import { AssetAvatar, TypeBadge, SignalBadge, Change, WatchButton } from './AssetBits.js';
import { Empty } from './AssetView.js';
import { useLiveTickers, withLive } from '../data/live.js';

const TYPES = [['all', 'Alle'], ['stock', 'Aktien'], ['etf', 'ETFs'], ['crypto', 'Krypto'], ['commodity', 'Rohstoffe']];
const SIGNALS = [['all', 'Alle Antworten'], ['buy', 'Ja'], ['hold', 'Nur wenig'], ['avoid', 'Nein']];
const RANK = { buy: 2, hold: 1, avoid: 0 };
const COLS = [
  { id: 'name', label: 'Name', get: (a) => a.name, align: 'left' },
  { id: 'price', label: 'Kurs', get: (a) => a.stats.last },
  { id: 'd1', label: '1 T', get: (a) => a.stats.change1d, hide: 'sm' },
  { id: 'm1', label: '1 M', get: (a) => a.stats.r1m, hide: 'md' },
  { id: 'y1', label: '1 J', get: (a) => a.stats.r1y, hide: 'sm' },
  { id: 'vol', label: 'Schwankung', get: (a) => a.stats.vol, hide: 'lg' },
  { id: 'trend', label: '3 Monate', get: (a) => a.stats.r3m, hide: 'md', chart: true },
  { id: 'signal', label: 'Kaufen?', get: (a, y) => RANK[a.signal.by[y].verdict] * 1000 + (a.signal.by[y].score ?? -1) },
];

/** Entdecken: filter- und sortierbare Liste aller Assets */
export function Screener({ watchOnly = false }) {
  const [type, setType] = useState('all');
  const [sig, setSig] = useState('all');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState({ id: 'signal', dir: -1 });
  const wl = useWatchlist();
  const [years] = useHorizon();
  const live = useLiveTickers(getAssets());
  // Gemerkte Werte aus der Live-Suche: ohne Kurse in der Liste, aber anklickbar und entfernbar
  const extras = watchOnly ? wl.ids.filter((id) => !getAsset(id)) : [];

  const rows = useMemo(() => {
    let list = getAssets().map((a) => withLive(a, live));
    if (watchOnly) list = list.filter((a) => wl.ids.includes(a.id));
    if (type !== 'all') list = list.filter((a) => a.type === type);
    if (sig !== 'all') list = list.filter((a) => a.signal.by[years].verdict === sig);
    if (q.trim()) list = list.filter((a) => a.search.includes(q.trim().toLowerCase()));
    const col = COLS.find((c) => c.id === sort.id);
    return [...list].sort((a, b) => {
      const x = col.get(a, years), y = col.get(b, years);
      return (typeof x === 'string' ? x.localeCompare(y) : x - y) * sort.dir;
    });
  }, [type, sig, q, sort, watchOnly, wl.ids, live, years]);

  const counts = useMemo(() => {
    const base = watchOnly ? getAssets().filter((a) => wl.ids.includes(a.id)) : getAssets();
    return Object.fromEntries(['buy', 'hold', 'avoid'].map((v) => [v, base.filter((a) => a.signal.by[years].verdict === v).length]));
  }, [watchOnly, wl.ids, years]);

  const toggleSort = (id) => setSort((s) => ({ id, dir: s.id === id ? -s.dir : id === 'name' ? 1 : -1 }));
  const hideCls = (c) => (c.hide === 'sm' ? 'hidden sm:table-cell' : c.hide === 'md' ? 'hidden md:table-cell' : c.hide === 'lg' ? 'hidden lg:table-cell' : '');

  return html`
    <div className="fade-in space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">${watchOnly ? 'Watchlist' : 'Entdecken'}</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            ${watchOnly ? 'Deine gemerkten Assets – mit aktueller Einschätzung.' : `${getAssets().length} Aktien, ETFs, Kryptos & Rohstoffe – echte Kurse der letzten 12 Monate.`}
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          ${['buy', 'hold', 'avoid'].map((v) => html`
            <button key=${v} type="button" onClick=${() => setSig(sig === v ? 'all' : v)}
              className=${'glass rounded-xl px-3 py-2 text-left transition ' + (sig === v ? 'ring-2 ring-offset-0 ' + VERDICTS[v].border.replace('border', 'ring') : '')}>
              <div className=${'font-mono text-xl font-bold ' + VERDICTS[v].text}>${counts[v]}</div>
              <div className="text-[11px] text-slate-500">${VERDICTS[v].answer}</div>
            </button>`)}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-sm"><span className="text-slate-500 dark:text-slate-400">Haltedauer</span><${HorizonPicker} className="w-full max-w-xs" /></div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input value=${q} onChange=${(e) => setQ(e.target.value)} placeholder="Filtern …" aria-label="Liste filtern" autoComplete="off"
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none placeholder:text-slate-500 focus:border-indigo-400 dark:border-white/10 dark:bg-white/5 dark:placeholder:text-slate-400" />
        </div>
        <div className="flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1 no-scrollbar dark:bg-white/5">
          ${TYPES.map(([id, l]) => html`<button key=${id} type="button" onClick=${() => setType(id)}
            className=${'shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ' + (type === id ? 'bg-white shadow-sm dark:bg-white/15' : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white')}>${l}</button>`)}
        </div>
        <select value=${sig} onChange=${(e) => setSig(e.target.value)} aria-label="Nach Antwort filtern"
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-white/10 dark:bg-slate-900">
          ${SIGNALS.map(([id, l]) => html`<option key=${id} value=${id}>${l}</option>`)}
        </select>
      </div>

      ${!rows.length && !extras.length
        ? html`<${Empty} icon=${watchOnly ? 'Sparkles' : 'Info'} title=${watchOnly ? 'Noch nichts gemerkt' : 'Keine Treffer'}
            text=${watchOnly ? 'Tippe auf den Stern bei einem Asset, um es hier zu sammeln.' : 'Passe die Filter an.'}>
            ${watchOnly && html`<a href="#/entdecken" className="mt-4 inline-block rounded-xl bg-indigo-500 px-4 py-2 text-sm font-semibold text-white">Assets entdecken</a>`}
          <//>`
        : rows.length > 0 && html`
        <div className="glass overflow-x-auto rounded-2xl">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                <th className="w-8 sm:w-10"></th>
                ${COLS.map((c) => html`
                  <th key=${c.id} className=${'px-2 py-3 font-semibold ' + (c.align === 'left' ? 'text-left' : 'text-right') + ' ' + hideCls(c)}>
                    <button type="button" onClick=${() => toggleSort(c.id)} className=${'inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white ' + (sort.id === c.id ? 'text-slate-900 dark:text-white' : '')}>
                      ${c.label}${sort.id === c.id && html`<span>${sort.dir > 0 ? '↑' : '↓'}</span>`}
                    </button>
                  </th>`)}
              </tr>
            </thead>
            <tbody>
              ${rows.map((a) => html`
                <tr key=${a.id} onClick=${() => { location.hash = assetHref(a); }}
                  className="cursor-pointer border-b border-slate-100 transition last:border-0 hover:bg-slate-50 dark:border-white/5 dark:hover:bg-white/[0.03]">
                  <td className="pl-2"><${WatchButton} active=${wl.has(a.id)} onToggle=${() => wl.toggle(a.id)} /></td>
                  <td className="px-2 py-2.5">
                    <a href=${assetHref(a)} className="flex min-h-[40px] items-center gap-3" onClick=${(e) => e.stopPropagation()}>
                      <span className="hidden sm:block"><${AssetAvatar} asset=${a} size=${34} /></span>
                      <div className="min-w-0">
                        <div className="line-clamp-2 w-[84px] font-semibold leading-tight sm:line-clamp-1 sm:w-auto sm:max-w-[220px]">${a.name}</div>
                        <div className="flex items-center gap-1.5 text-xs text-slate-500"><span className="font-mono">${a.symbol}</span><span className="hidden sm:inline"><${TypeBadge} type=${a.type} /></span></div>
                      </div>
                    </a>
                  </td>
                  <td className="px-2 text-right font-mono font-semibold tabular">${formatPrice(a.stats.last)}<div className="sm:hidden"><${Change} value=${a.stats.change1d} decimals=${1} className="text-xs" /></div></td>
                  <td className="hidden px-2 text-right sm:table-cell"><${Change} value=${a.stats.change1d} decimals=${1} className="text-xs" /></td>
                  <td className="hidden px-2 text-right md:table-cell"><${Change} value=${a.stats.r1m} decimals=${1} className="text-xs" /></td>
                  <td className="hidden px-2 text-right sm:table-cell"><${Change} value=${a.stats.r1y} decimals=${0} className="text-xs" /></td>
                  <td className="hidden px-2 text-right font-mono text-xs lg:table-cell">${a.stats.vol.toFixed(0)} %</td>
                  <td className="hidden w-28 px-2 md:table-cell"><${Sparkline} data=${a.series.slice(-91).map((p) => p.v)} color=${a.stats.r3m >= 0 ? '#10b981' : '#f43f5e'} height=${28} fill=${false} /></td>
                  <td className="px-2 pr-3 text-right"><${SignalBadge} signal=${a.signal} /></td>
                </tr>`)}
            </tbody>
          </table>
        </div>`}
      ${extras.length > 0 && html`
        <div className="glass rounded-2xl p-4">
          <h2 className="font-semibold">Aus der Live-Suche</h2>
          <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">Kurs und Einschätzung laden, wenn du den Wert öffnest.</p>
          ${extras.map((id) => html`<div key=${id} className="flex items-center gap-2">
            <${WatchButton} active=${true} onToggle=${() => wl.toggle(id)} />
            <a href=${`#/asset/${encodeURIComponent(id)}?live`} className="min-w-0 flex-1 truncate rounded-lg px-2 py-2 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-white/5">${wl.meta(id).name} <span className="font-mono text-xs font-normal text-slate-500">${wl.meta(id).symbol}</span></a>
          </div>`)}
        </div>`}
      <p className="max-w-3xl text-xs text-slate-500 dark:text-slate-400">„Nein“ kann auch heißen, dass die Haltedauer zu kurz ist. Bei Krypto steht keine Prozentzahl, weil die Geschichte zu kurz ist. <a href="#/methodik" className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400">So entsteht die Antwort</a></p>
      <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
        <${Icon} name="Clock" size=${12} /> Aktien und ETFs: Schlusskurse vom ${new Date(getAssets().find((a) => a.type === 'stock').asOf).toLocaleDateString('de-DE', { timeZone: 'UTC' })}. Alle Veränderungen ohne Dividenden und Zinsen. Krypto wird live nachgeladen.
      </p>
    </div>
  `;
}
