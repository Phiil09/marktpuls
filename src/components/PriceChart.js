import { useEffect, useMemo, useRef, useState } from 'react';
import { html } from '../lib/html.js';
import { smaSeries } from '../lib/analysis.js';
import { formatPrice } from '../lib/format.js';
import { fetchCandles, liveSource, useTdKey, openSettings } from '../data/live.js';

const RANGES = [
  { id: '1W', days: 7 }, { id: '1M', days: 30 }, { id: '3M', days: 91 },
  { id: '6M', days: 182 }, { id: 'YTD', days: null }, { id: '1J', days: 365 },
];
const W = 800, H = 300, PAD_T = 16, PAD_B = 28;

// Kurze Zeiträume genauer: Intraday-Kerzen statt Tagesschlusskursen
//   Krypto (Binance): 1W = 15 Min, 1M = 1 Std, 3M = 4 Std
//   Aktien/ETFs (Twelve Data, Key nötig): 1W = 15 Min, 1M = 1 Std, 3M = 4 Std
const FINE = {
  '1W': { iv: '15m', crypto: 700, td: 200, label: '15-Minuten' },
  '1M': { iv: '1h', crypto: 730, td: 200, label: 'Stunden' },
  '3M': { iv: '4h', crypto: 560, td: 200, label: '4-Stunden' },
};
const fineCache = new Map(); // "id|range" → { points, source, at }

function useFineSeries(asset, range) {
  const tdKey = useTdKey();
  const cfg = FINE[range];
  const src = cfg ? liveSource(asset) : null;
  const ck = `${asset.id}|${range}`;
  const [state, setState] = useState(() => fineCache.get(ck) ?? null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!cfg || !src) { setState(null); setLoading(false); return undefined; }
    const hit = fineCache.get(ck);
    setState(hit ?? null);
    if (hit && Date.now() - hit.at < 60e3) { setLoading(false); return undefined; }
    let cancel = false;
    setLoading(true);
    fetchCandles(asset, cfg.iv, src === 'binance' ? cfg.crypto : cfg.td)
      .then(({ candles, source }) => {
        if (cancel || candles.length < 10) return;
        const val = { points: candles.map((c) => ({ t: c.t, v: c.c })), source, at: Date.now() };
        fineCache.set(ck, val); setState(val);
      })
      .catch(() => {})
      .finally(() => !cancel && setLoading(false));
    return () => { cancel = true; };
  }, [ck, src, tdKey]);

  return { fine: cfg && src ? state : null, loading, needsKey: !!cfg && !src && asset.type !== 'crypto', label: cfg?.label };
}

/** Interaktiver Kurschart: Zeitraum, Fadenkreuz, gleitende Durchschnitte */
export function PriceChart({ asset, onRangeChange }) {
  const [range, setRange] = useState('1J');
  const [showSma, setShowSma] = useState({ s50: true, s200: false });
  const [hover, setHover] = useState(null);
  const svgRef = useRef(null);

  const full = asset.series;
  const lastT = full.at(-1).t;
  const start = useMemo(() => {
    const r = RANGES.find((x) => x.id === range);
    if (r.days == null) return new Date(new Date(lastT).getFullYear(), 0, 1).getTime();
    return lastT - r.days * 86400000;
  }, [range, lastT]);

  const { fine, loading: fineLoading, needsKey, label: fineLabel } = useFineSeries(asset, range);
  const { data, intraday } = useMemo(() => {
    if (fine) {
      const fLast = fine.points.at(-1).t;
      const days = RANGES.find((x) => x.id === range).days;
      const covers = fine.points[0].t <= fLast - days * 0.9 * 86400000; // sonst zeigt der Chart weniger als versprochen
      const f = fine.points.filter((p) => p.t >= fLast - (RANGES.find((x) => x.id === range).days * 86400000));
      if (covers && f.length >= 10) return { data: f, intraday: true };
    }
    const d = full.filter((p) => p.t >= start);
    return { data: d.length >= 2 ? d : full.slice(-2), intraday: false };
  }, [full, start, fine, range]);
  const sma50 = useMemo(() => smaSeries(full, 50).filter((p) => p.t >= data[0].t), [full, data]);
  const sma200 = useMemo(() => smaSeries(full, 200).filter((p) => p.t >= data[0].t), [full, data]);

  const lines = [...data, ...(showSma.s50 ? sma50 : []), ...(showSma.s200 ? sma200 : [])];
  const min = Math.min(...lines.map((p) => p.v)), max = Math.max(...lines.map((p) => p.v));
  const pad = (max - min) * 0.08 || Math.abs(max) * 0.01 || 1;
  const lo = min - pad, hi = max + pad;
  const t0 = data[0].t, t1 = data.at(-1).t;
  const ticks = Array.from({ length: 5 }, (_, i) => lo + ((hi - lo) * (i + 0.5)) / 5);
  const PAD_R = Math.max(56, Math.max(...ticks.map((v) => formatPrice(v).length)) * 7.4 + 14);
  const x = (t) => ((t - t0) / (t1 - t0 || 1)) * (W - PAD_R);
  const y = (v) => PAD_T + (1 - (v - lo) / (hi - lo)) * (H - PAD_T - PAD_B);
  const path = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join('');

  const first = data[0].v, last = data.at(-1).v;
  const periodRet = ((last - first) / first) * 100;
  const up = periodRet >= 0;
  const color = up ? '#10b981' : '#f43f5e';
  const gid = 'pc-' + asset.id.replace(/[^a-z0-9]/gi, '');

  const dateTicks = Array.from({ length: 5 }, (_, i) => t0 + ((t1 - t0) * i) / 4);
  const dateFmt = (t) => new Date(t).toLocaleString('de-DE', range === '1W' && intraday ? { weekday: 'short', hour: '2-digit', minute: '2-digit' }
    : range === '1W' || range === '1M' || range === '3M' ? { day: '2-digit', month: 'short' } : { month: 'short', year: '2-digit' });

  const onMove = (e) => {
    const rect = svgRef.current.getBoundingClientRect();
    const px = (((e.touches?.[0]?.clientX ?? e.clientX) - rect.left) / rect.width) * W;
    const t = t0 + (px / (W - PAD_R)) * (t1 - t0);
    let best = 0;
    for (let i = 0; i < data.length; i++) if (Math.abs(data[i].t - t) < Math.abs(data[best].t - t)) best = i;
    setHover(best);
  };

  const h = hover != null ? data[hover] : null;
  const hRet = h ? ((h.v - first) / first) * 100 : null;

  const select = (id) => { setRange(id); setHover(null); onRangeChange?.(id); };

  return html`
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="min-h-[44px]">
          ${h
            ? html`<div className="font-mono text-xl font-bold tabular">${formatPrice(h.v)} <span className="text-sm text-slate-500">${asset.currency}</span></div>
                <div className="text-xs text-slate-500 dark:text-slate-400">${new Date(h.t).toLocaleString('de-DE', intraday
                  ? { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }
                  : { weekday: 'short', day: '2-digit', month: 'long', year: 'numeric' })}
                  · <span className=${hRet >= 0 ? 'text-emerald-500' : 'text-rose-500'}>${hRet >= 0 ? '+' : ''}${hRet.toFixed(2).replace('.', ',')} % seit Beginn</span></div>`
            : html`<div className=${'font-mono text-xl font-bold tabular ' + (up ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400')}>
                  ${up ? '+' : ''}${periodRet.toFixed(2).replace('.', ',')} %</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Wertentwicklung im Zeitraum ${range}</div>`}
        </div>
        <div className="flex rounded-xl bg-slate-100 p-1 dark:bg-white/5" role="tablist" aria-label="Zeitraum">
          ${RANGES.map((r) => html`
            <button key=${r.id} type="button" role="tab" aria-selected=${range === r.id} onClick=${() => select(r.id)}
              className=${'rounded-lg px-2.5 py-1 text-xs font-semibold transition sm:px-3 ' + (range === r.id
                ? 'bg-white text-slate-900 shadow-sm dark:bg-white/15 dark:text-white' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white')}>${r.id}</button>`)}
        </div>
      </div>

      <div className="relative select-none">
        <svg ref=${svgRef} viewBox=${`0 0 ${W} ${H}`} className="w-full touch-pan-y" role="img"
          aria-label=${`Kursverlauf ${asset.name}, Zeitraum ${range}`}
          onMouseMove=${onMove} onTouchMove=${onMove} onMouseLeave=${() => setHover(null)} onTouchEnd=${() => setHover(null)}>
          <defs>
            <linearGradient id=${gid} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor=${color} stopOpacity="0.35" />
              <stop offset="100%" stopColor=${color} stopOpacity="0" />
            </linearGradient>
          </defs>
          ${ticks.map((v, i) => html`<g key=${i}>
            <line x1="0" x2=${W - PAD_R} y1=${y(v)} y2=${y(v)} className="stroke-slate-200 dark:stroke-white/5" />
            <text x=${W - PAD_R + 8} y=${y(v) + 4} className="fill-slate-400" style=${{ font: '500 11px Geist Mono, monospace' }}>${formatPrice(v)}</text>
          </g>`)}
          ${dateTicks.map((t, i) => html`<text key=${i} x=${x(t)} y=${H - 8} textAnchor=${i === 0 ? 'start' : i === 4 ? 'end' : 'middle'}
            className="fill-slate-400" style=${{ font: '500 11px Geist, sans-serif' }}>${dateFmt(t)}</text>`)}
          <line x1="0" x2=${W - PAD_R} y1=${y(first)} y2=${y(first)} stroke=${color} strokeOpacity="0.4" strokeDasharray="2 4" />

          <path d=${path(data) + `L${x(t1)},${H - PAD_B}L0,${H - PAD_B}Z`} fill=${`url(#${gid})`} />
          ${showSma.s200 && sma200.length > 1 && html`<path d=${path(sma200)} fill="none" stroke="#a78bfa" strokeWidth="1.5" strokeDasharray="5 4" />`}
          ${showSma.s50 && sma50.length > 1 && html`<path d=${path(sma50)} fill="none" stroke="#38bdf8" strokeWidth="1.5" />`}
          <path d=${path(data)} fill="none" stroke=${color} strokeWidth="2.25" strokeLinejoin="round" />

          ${h ? html`
            <line x1=${x(h.t)} x2=${x(h.t)} y1=${PAD_T} y2=${H - PAD_B} className="stroke-slate-400 dark:stroke-white/30" strokeDasharray="3 3" />
            <line x1="0" x2=${W - PAD_R} y1=${y(h.v)} y2=${y(h.v)} className="stroke-slate-400 dark:stroke-white/20" strokeDasharray="3 3" />
            <circle cx=${x(h.t)} cy=${y(h.v)} r="5" fill=${color} className="stroke-white dark:stroke-slate-950" strokeWidth="2.5" />`
          : html`<circle cx=${x(t1)} cy=${y(last)} r="4" fill=${color} />
                 <circle cx=${x(t1)} cy=${y(last)} r="10" fill=${color} fillOpacity="0.2"><animate attributeName="r" values="4;12;4" dur="2s" repeatCount="indefinite" /></circle>`}
        </svg>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-4 text-xs">
        <${Toggle} on=${showSma.s50} color="#38bdf8" label="Ø 50 Tage" onClick=${() => setShowSma((s) => ({ ...s, s50: !s.s50 }))} />
        <${Toggle} on=${showSma.s200} color="#a78bfa" label="Ø 200 Tage" dashed onClick=${() => setShowSma((s) => ({ ...s, s200: !s.s200 }))} />
        ${FINE[range] && html`<span className="flex items-center gap-1.5 text-slate-400">
          ${fineLoading && html`<span className="h-3 w-3 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-500" />`}
          ${intraday
            ? html`<span className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 font-semibold text-emerald-600 dark:text-emerald-400">${fineLabel}-Kerzen · ${fine.source}</span>`
            : needsKey
              ? html`<button type="button" onClick=${openSettings} className="rounded-md bg-indigo-500/10 px-1.5 py-0.5 font-semibold text-indigo-500 hover:bg-indigo-500/20">Genauer mit Twelve-Data-Key →</button>`
              : html`<span>Tageskurse</span>`}
        </span>`}
        <span className="ml-auto text-slate-400">Hoch ${formatPrice(Math.max(...data.map((p) => p.v)))} · Tief ${formatPrice(Math.min(...data.map((p) => p.v)))}</span>
      </div>
    </div>
  `;
}

function Toggle({ on, color, label, onClick, dashed }) {
  return html`
    <button type="button" onClick=${onClick} aria-pressed=${on}
      className=${'inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-medium transition ' + (on ? 'bg-slate-100 text-slate-800 dark:bg-white/10 dark:text-white' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200')}>
      <span className="inline-block h-0.5 w-4 rounded" style=${{ background: on ? (dashed ? `repeating-linear-gradient(90deg, ${color} 0 4px, transparent 4px 7px)` : color) : '#94a3b8' }} />
      ${label}
    </button>
  `;
}
