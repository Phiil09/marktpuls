import { useMemo, useRef, useState } from 'react';
import { html } from '../lib/html.js';
import { formatPrice } from '../lib/format.js';
import { INTERVALS, useLiveCandles, useTdKey, openSettings } from '../data/live.js';
import { Icon } from './Icon.js';

const W = 800, H = 340, VOL_H = 54, PAD_T = 12, PAD_B = 24;
const VISIBLE = [40, 80, 140, 220];

/** Intraday-Chart mit Kerzen (M1 … D1), Volumen und Live-Aktualisierung */
export function LiveChart({ asset, defaultInterval = '5m', onOpenSettings = openSettings }) {
  const [interval, setIntervalId] = useState(defaultInterval);
  const [mode, setMode] = useState('candles');
  const [zoom, setZoom] = useState(1);
  const [hover, setHover] = useState(null);
  const svgRef = useRef(null);
  const tdKey = useTdKey();
  const { candles, loading, error, source, connected } = useLiveCandles(asset, interval, true, tdKey);

  const data = useMemo(() => candles.slice(-VISIBLE[zoom]), [candles, zoom]);
  const last = data[data.length - 1];

  if (error === 'NO_KEY') return html`<${NeedsKey} asset=${asset} onOpenSettings=${onOpenSettings} />`;

  const lo = data.length ? Math.min(...data.map((c) => c.l)) : 0;
  const hi = data.length ? Math.max(...data.map((c) => c.h)) : 1;
  const pad = (hi - lo) * 0.06 || hi * 0.001 || 1;
  const yMin = lo - pad, yMax = hi + pad;
  const ticks = Array.from({ length: 5 }, (_, i) => yMin + ((yMax - yMin) * (i + 0.5)) / 5);
  const PAD_R = Math.max(60, Math.max(...ticks.map((v) => formatPrice(v).length), 4) * 7.4 + 18);
  const plotW = W - PAD_R;
  const priceH = H - PAD_B - VOL_H - PAD_T;
  const step = plotW / Math.max(data.length, 1);
  const cw = Math.max(1, Math.min(12, step * 0.7));
  const x = (i) => i * step + step / 2;
  const y = (v) => PAD_T + (1 - (v - yMin) / (yMax - yMin)) * priceH;
  const maxVol = Math.max(...data.map((c) => c.v), 1);
  const volY = (v) => H - PAD_B - (v / maxVol) * (VOL_H - 6);

  const up = last && data[0] ? last.c >= data[0].o : true;
  const lineColor = up ? '#10b981' : '#f43f5e';
  const linePath = data.map((c, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(c.c).toFixed(1)}`).join('');

  const iv = INTERVALS.find((i) => i.id === interval);
  const timeFmt = (t) => new Date(t).toLocaleString('de-DE', iv.ms >= 86400e3 ? { day: '2-digit', month: 'short' }
    : iv.ms >= 14400e3 ? { day: '2-digit', month: '2-digit', hour: '2-digit' } : { hour: '2-digit', minute: '2-digit' });

  const onMove = (e) => {
    if (!data.length) return;
    const rect = svgRef.current.getBoundingClientRect();
    const px = (((e.touches?.[0]?.clientX ?? e.clientX) - rect.left) / rect.width) * W;
    setHover(Math.max(0, Math.min(data.length - 1, Math.floor(px / step))));
  };
  const h = hover != null ? data[hover] : null;
  const show = h ?? last;
  const chg = show ? ((show.c - show.o) / show.o) * 100 : 0;

  return html`
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex rounded-xl bg-slate-100 p-1 dark:bg-white/5" role="tablist" aria-label="Kerzen-Intervall">
          ${INTERVALS.map((i) => html`
            <button key=${i.id} type="button" role="tab" aria-selected=${interval === i.id} onClick=${() => { setIntervalId(i.id); setHover(null); }}
              className=${'rounded-lg px-2.5 py-1 font-mono text-xs font-semibold transition ' + (interval === i.id
                ? 'bg-white text-slate-900 shadow-sm dark:bg-white/15 dark:text-white' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white')}>${i.label}</button>`)}
        </div>
        <div className="flex items-center gap-1">
          <button type="button" onClick=${() => setMode(mode === 'candles' ? 'line' : 'candles')} title="Kerzen / Linie"
            className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-white/5">${mode === 'candles' ? 'Kerzen' : 'Linie'}</button>
          <button type="button" onClick=${() => setZoom((z) => Math.max(0, z - 1))} aria-label="Hineinzoomen" disabled=${zoom === 0}
            className="rounded-lg px-2 py-1 text-sm font-bold text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-white/5">+</button>
          <button type="button" onClick=${() => setZoom((z) => Math.min(VISIBLE.length - 1, z + 1))} aria-label="Herauszoomen" disabled=${zoom === VISIBLE.length - 1}
            className="rounded-lg px-2 py-1 text-sm font-bold text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-white/5">−</button>
        </div>
      </div>

      <!-- OHLC-Zeile -->
      <div className="mb-1 flex min-h-[20px] flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-slate-500">
        ${show && html`
          <span className="text-slate-400">${timeFmt(show.t)}</span>
          <span>O <b className="text-slate-700 dark:text-slate-200">${formatPrice(show.o)}</b></span>
          <span>H <b className="text-slate-700 dark:text-slate-200">${formatPrice(show.h)}</b></span>
          <span>L <b className="text-slate-700 dark:text-slate-200">${formatPrice(show.l)}</b></span>
          <span>C <b className="text-slate-700 dark:text-slate-200">${formatPrice(show.c)}</b></span>
          <span className=${chg >= 0 ? 'text-emerald-500' : 'text-rose-500'}>${chg >= 0 ? '+' : ''}${chg.toFixed(2).replace('.', ',')} %</span>`}
        <span className="ml-auto flex items-center gap-1.5">
          ${connected
            ? html`<span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" /> <span className="text-emerald-500">LIVE</span>`
            : html`<span className="h-1.5 w-1.5 rounded-full bg-slate-400" /> ${loading ? 'lädt …' : 'getrennt'}`}
          ${source && html`<span className="text-slate-400">· ${source}</span>`}
        </span>
      </div>

      <div className="relative select-none">
        ${loading && html`<div className="pointer-events-none absolute right-2 top-2 z-10"><div className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-500" /></div>`}
        ${error && !data.length && html`<div className="absolute inset-0 z-10 flex items-center justify-center p-6 text-center text-sm text-amber-500">${error}</div>`}
        <svg ref=${svgRef} viewBox=${`0 0 ${W} ${H}`} className=${'w-full touch-pan-y transition-opacity ' + (loading && data.length ? 'opacity-50' : '')} role="img" aria-label=${`Intraday-Chart ${asset.name} ${iv.label}`}
          onMouseMove=${onMove} onTouchMove=${onMove} onMouseLeave=${() => setHover(null)} onTouchEnd=${() => setHover(null)}>
          ${data.length > 0 && html`
            <g>
              ${ticks.map((v, i) => html`<g key=${'t' + i}>
                <line x1="0" x2=${plotW} y1=${y(v)} y2=${y(v)} className="stroke-slate-200 dark:stroke-white/5" />
                <text x=${plotW + 8} y=${y(v) + 4} className="fill-slate-400" style=${{ font: '500 11px Geist Mono, monospace' }}>${formatPrice(v)}</text>
              </g>`)}
              ${[0, 0.25, 0.5, 0.75].map((f, i) => {
                const idx = Math.floor(f * (data.length - 1));
                return html`<text key=${'d' + i} x=${x(idx)} y=${H - 6} textAnchor=${i === 0 ? 'start' : 'middle'} className="fill-slate-400" style=${{ font: '500 11px Geist, sans-serif' }}>${timeFmt(data[idx].t)}</text>`;
              })}

              ${data.map((c, i) => html`<rect key=${'v' + c.t} x=${x(i) - cw / 2} y=${volY(c.v)} width=${cw} height=${H - PAD_B - volY(c.v)}
                fill=${c.c >= c.o ? '#10b981' : '#f43f5e'} fillOpacity="0.25" />`)}

              ${mode === 'candles'
                ? data.map((c, i) => {
                    const green = c.c >= c.o;
                    const col = green ? '#10b981' : '#f43f5e';
                    const top = y(Math.max(c.o, c.c)), bot = y(Math.min(c.o, c.c));
                    return html`<g key=${'c' + c.t}>
                      <line x1=${x(i)} x2=${x(i)} y1=${y(c.h)} y2=${y(c.l)} stroke=${col} strokeWidth="1" />
                      <rect x=${x(i) - cw / 2} y=${top} width=${cw} height=${Math.max(1, bot - top)} fill=${col} rx="0.5" />
                    </g>`;
                  })
                : html`<path d=${linePath} fill="none" stroke=${lineColor} strokeWidth="2" strokeLinejoin="round" />`}

              ${last && html`<g>
                <line x1="0" x2=${plotW} y1=${y(last.c)} y2=${y(last.c)} stroke=${last.c >= last.o ? '#10b981' : '#f43f5e'} strokeDasharray="2 3" strokeOpacity="0.8" />
                <rect x=${plotW + 2} y=${y(last.c) - 10} width=${PAD_R - 4} height="20" rx="4" fill=${last.c >= last.o ? '#10b981' : '#f43f5e'} />
                <text x=${plotW + 8} y=${y(last.c) + 4} fill="#fff" style=${{ font: '700 11px Geist Mono, monospace' }}>${formatPrice(last.c)}</text>
              </g>`}

              ${h && html`<g>
                <line x1=${x(hover)} x2=${x(hover)} y1=${PAD_T} y2=${H - PAD_B} className="stroke-slate-400 dark:stroke-white/30" strokeDasharray="3 3" />
                <line x1="0" x2=${plotW} y1=${y(h.c)} y2=${y(h.c)} className="stroke-slate-400 dark:stroke-white/20" strokeDasharray="3 3" />
              </g>`}
            </g>`}
        </svg>
      </div>
      <p className="mt-2 text-[11px] text-slate-400">
        ${asset.type === 'crypto'
          ? 'Echtzeit über Binance-WebSocket (USDT-Paar) – jede Kerze aktualisiert sich sekündlich.'
          : 'Intraday über Twelve Data, Aktualisierung jede Minute. Außerhalb der Börsenzeiten bleibt die letzte Kerze stehen.'}
      </p>
    </div>
  `;
}

function NeedsKey({ asset, onOpenSettings }) {
  const eu = /\.(DE|AS|PA|CO|SW)$/i.test(asset.symbol);
  return html`
    <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 p-6 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-500"><${Icon} name="Zap" size=${22} /></div>
      <h3 className="font-semibold">Live-Intraday für ${asset.type === 'etf' ? 'ETFs' : asset.type === 'commodity' ? 'Rohstoffe' : 'Aktien'}</h3>
      <p className="max-w-md text-sm text-slate-500 dark:text-slate-400">
        ${eu
          ? 'Europäische Börsenplätze (XETRA, Euronext …) gibt es bei kostenlosen Datenquellen leider nicht als Intraday. Der Tagesverlauf oben im Tab „Verlauf“ funktioniert trotzdem.'
          : 'Für M1/M5-Charts und Live-Kurse bei Aktien & ETFs brauchst du einen kostenlosen API-Key von Twelve Data (800 Abrufe/Tag). Der Key bleibt nur in deinem Browser.'}
      </p>
      ${!eu && html`<div className="flex flex-wrap justify-center gap-2">
        <button type="button" onClick=${onOpenSettings} className="rounded-xl bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400">Key eintragen</button>
        <a href="https://twelvedata.com/pricing" target="_blank" rel="noopener noreferrer" className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold dark:border-white/10">Kostenlosen Key holen ↗</a>
      </div>`}
    </div>
  `;
}
