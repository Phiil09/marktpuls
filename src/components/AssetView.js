import { useEffect, useMemo, useRef, useState } from 'react';
import { html } from '../lib/html.js';
import { monthlyReturns, RISK_LABELS } from '../lib/analysis.js';
import { formatPrice } from '../lib/format.js';
import { getAsset, loadCryptoLive, loadGlobalLive, findAlternatives, similarAssets, TYPE_META } from '../data/assets.js';
import { useWatchlist } from '../hooks/useWatchlist.js';
import { assetHref } from '../hooks/useRoute.js';
import { Icon } from './Icon.js';
import { PriceChart } from './PriceChart.js';
import { LiveChart } from './LiveChart.js';
import { useLiveTickers, withLive, useTdKey, openSettings } from '../data/live.js';
import { SignalCard } from './SignalCard.js';
import { Sparkline } from './Sparkline.js';
import { AssetAvatar, TypeBadge, SignalBadge, Change, WatchButton } from './AssetBits.js';

/** Lädt das Asset (lokal oder live) und zeigt die Detailseite */
export function AssetPage({ id, live }) {
  const local = getAsset(id);
  const [state, setState] = useState({ asset: local && !live ? local : null, error: null });
  const tdKey = useTdKey();
  const isGlobal = id.startsWith('td~');

  useEffect(() => {
    let cancel = false;
    if (isGlobal) {
      setState({ asset: null, error: null });
      loadGlobalLive(id)
        .then((a) => !cancel && setState({ asset: a, error: null }))
        .catch((e) => !cancel && setState({ asset: null, error: e.message, code: e.code, meta: e.meta }));
      return () => { cancel = true; };
    }
    const loc = getAsset(id);
    // Lokale Krypto-Assets im Hintergrund live aktualisieren; unbekannte Coins live laden
    if (loc && !live && loc.type !== 'crypto') { setState({ asset: loc, error: null }); return; }
    if (loc) setState({ asset: loc, error: null });
    loadCryptoLive(loc?.cg ?? id)
      .then((a) => !cancel && setState({ asset: a, error: null }))
      .catch((e) => !cancel && setState((s) => ({ asset: s.asset, error: s.asset ? null : e.message })));
    return () => { cancel = true; };
  }, [id, live, isGlobal ? tdKey : '']);

  if (state.error && state.meta) return html`<${GlobalUnavailable} meta=${state.meta} code=${state.code} message=${state.error} />`;
  if (state.error) return html`<${Empty} icon="AlertTriangle" title="Asset konnte nicht geladen werden" text=${/fetch|load failed|network/i.test(state.error) ? 'Die Datenquelle ist gerade nicht erreichbar, oder diesen Wert gibt es nicht.' : state.error}>
    <a href="#/entdecken" className="mt-4 inline-block rounded-xl bg-indigo-500 px-4 py-2 text-sm font-semibold text-white">Zurück zu allen Assets</a>
  <//>`;
  if (!state.asset) return html`<${Loading} />`;
  return html`<${AssetView} key=${state.asset.id + (state.asset.live ? '-live' : '')} asset=${state.asset} />`;
}

function AssetView({ asset: base }) {
  const live = useLiveTickers([base]);
  const asset = withLive(base, live);
  const st = asset.stats;
  const [chartTab, setChartTab] = useState(base.type === 'crypto' ? 'live' : 'history');
  const wl = useWatchlist();
  const months = useMemo(() => monthlyReturns(asset.series), [asset]);
  const similar = useMemo(() => similarAssets(asset), [asset]);
  const t = TYPE_META[asset.type];

  return html`
    <div className="fade-in space-y-6">
      <a href="#/entdecken" className="tap inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900 dark:hover:text-white">
        <${Icon} name="ChevronDown" size=${15} className="rotate-90" /> Alle Assets
      </a>

      <!-- Kopf -->
      <div className="flex flex-wrap items-start gap-4">
        <${AssetAvatar} asset=${asset} size=${56} />
        <div className="min-w-[60%] flex-1 sm:min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">${asset.name}</h1>
            <${WatchButton} active=${wl.has(asset.id)} onToggle=${() => wl.toggle(asset.id, asset)} />
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
            <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">${asset.symbol}</span>
            <${TypeBadge} type=${asset.type} />
            <span>${asset.sector}</span><span>·</span><span>${asset.region}</span>
            ${asset.exchange && html`<span className="hidden sm:inline">· ${asset.exchange}</span>`}
            ${asset.live && html`<span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-bold text-emerald-500">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" /> LIVE</span>`}
          </div>
          ${asset.desc && html`<p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-300">${asset.desc}</p>`}
        </div>
        <div className="w-full sm:w-auto sm:text-right">
          <${LivePrice} value=${st.last} currency=${asset.currency} live=${!!asset.liveTick} />
          <div className="mt-1 flex items-center gap-2 text-sm sm:justify-end"><${Change} value=${st.change1d} /> <span className="text-slate-500 dark:text-slate-400">${asset.liveTick ? 'heute' : 'Schlusskurs ' + new Date(asset.asOf).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' })}</span></div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_400px]">
        <div className="min-w-0 space-y-6">
          <div className="glass rounded-2xl p-4 sm:p-6">
            <div className="mb-4 flex items-center gap-1 border-b border-slate-200 dark:border-white/10" role="tablist" aria-label="Chart-Ansicht">
              ${[['live', 'Live · Intraday', 'Zap'], ['history', 'Verlauf · 1W–1J', 'LineChart']].map(([id, l, ic]) => html`
                <button key=${id} type="button" role="tab" aria-selected=${chartTab === id} onClick=${() => setChartTab(id)}
                  className=${'-mb-px flex items-center gap-1.5 border-b-2 px-3 pb-2.5 text-sm font-semibold transition ' + (chartTab === id
                    ? 'border-indigo-500 text-slate-900 dark:text-white' : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white')}>
                  <${Icon} name=${ic} size=${14} /> ${l}</button>`)}
            </div>
            ${chartTab === 'live'
              ? html`<${LiveChart} asset=${base} defaultInterval=${base.type === 'crypto' ? '5m' : '5m'} />`
              : html`<${PriceChart} asset=${base} />`}
          </div>

          <!-- Performance -->
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            ${[['1 Woche', st.r1w], ['1 Monat', st.r1m], ['3 Monate', st.r3m], ['6 Monate', st.r6m], ['YTD', st.ytd], ['1 Jahr', st.r1y]].map(([l, v]) => html`
              <div key=${l} className=${'rounded-xl border p-3 text-center ' + (v >= 0 ? 'border-emerald-500/20 bg-emerald-500/[0.06]' : 'border-rose-500/20 bg-rose-500/[0.06]')}>
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">${l}</div>
                <${Change} value=${v} decimals=${1} className="text-sm font-bold" />
              </div>`)}
          </div>

          <!-- Statistik -->
          <div className="grid gap-4 md:grid-cols-2">
            <${StatBlock} title="Risiko" icon="ShieldAlert" rows=${[
              ['Volatilität (1 J.)', `${st.vol.toFixed(1).replace('.', ',')} %`, 'Schwankungsbreite pro Jahr'],
              ['Volatilität (30 T.)', `${st.vol30.toFixed(1).replace('.', ',')} %`],
              ['Max. Rückgang', `${st.maxDrawdown.toFixed(1).replace('.', ',')} %`, 'Größter Verlust vom Hoch in 12 Monaten'],
              ['Sharpe-Ratio', st.sharpe.toFixed(2).replace('.', ','), 'Rendite pro Risikoeinheit (> 1 = gut)'],
              ['Positive Tage', `${st.upDays.toFixed(0)} %`],
            ]}>
              <${RiskMeter} cls=${st.riskClass} />
            <//>
            <${StatBlock} title="Technik" icon="Activity" rows=${[
              ['RSI (14)', st.rsi.toFixed(0), 'beschreibt die letzten 14 Tage, sagt nichts voraus'],
              ['Ø 50 Tage', formatPrice(st.sma50), st.aboveSma50 ? 'Kurs darüber ✓' : 'Kurs darunter'],
              ['Ø 200 Tage', formatPrice(st.sma200), st.aboveSma200 ? 'Kurs darüber ✓' : 'Kurs darunter'],
              ['Ø 50 zu Ø 200', st.goldenCross ? 'darüber' : 'darunter', 'Unter Ø 200 schwankte der US-Markt seit 1926 stärker (25 % statt 13 %)'],
            ]}>
              <${RangeBar} st=${st} />
            <//>
          </div>

          ${(asset.pe || asset.mcap || asset.div || asset.analyst || asset.ath) && html`
            <${StatBlock} title="Fundamentaldaten" icon="BarChart3" grid rows=${[
              asset.mcap && ['Marktkapitalisierung', bigNum(asset.mcap) + ' ' + (asset.type === 'crypto' ? 'USD' : asset.currency)],
              asset.pe && ['KGV (12 M.)', asset.pe.toFixed(1).replace('.', ',')],
              asset.fpe && ['KGV erwartet', asset.fpe.toFixed(1).replace('.', ',')],
              asset.eps && ['Gewinn je Aktie', formatPrice(asset.eps)],
              asset.div != null && ['Dividendenrendite', `${asset.div.toFixed(2).replace('.', ',')} %`],
              asset.analyst && ['Analysten-Konsens', analystLabel(asset.analyst)],
              asset.rank && ['Rang (Marktkap.)', '#' + asset.rank],
              asset.ath && ['Allzeithoch', `${formatPrice(asset.ath)} (${(((st.last - asset.ath) / asset.ath) * 100).toFixed(0)} %)`],
            ].filter(Boolean)} />`}

          <!-- Monatsrenditen -->
          <div className="glass rounded-2xl p-4 sm:p-6">
            <h3 className="mb-4 flex items-center gap-2 font-semibold"><${Icon} name="BarChart3" size=${16} className="text-slate-400" /> Monatsrenditen</h3>
            <${MonthBars} months=${months} />
          </div>

          <${ReturnCalculator} asset=${asset} />
        </div>

        <div className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          <${SignalCard} asset=${asset} />
        </div>
      </div>

      ${similar.length > 0 && html`
        <div>
          <h3 className="mb-3 font-semibold">Ähnliche ${t.plural}</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            ${similar.map((a) => html`<${MiniAssetCard} key=${a.id} asset=${a} />`)}
          </div>
        </div>`}
    </div>
  `;
}

export function MiniAssetCard({ asset: base }) {
  const asset = withLive(base, useLiveTickers([base]));
  const up = asset.stats.r1m >= 0;
  return html`
    <a href=${assetHref(asset)} className="glass glass-hover group block rounded-2xl p-4">
      <div className="flex items-center gap-3">
        <${AssetAvatar} asset=${asset} size=${36} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">${asset.name}</div>
          <div className="font-mono text-xs text-slate-500">${asset.symbol}</div>
        </div>
        <${SignalBadge} signal=${asset.signal} />
      </div>
      <div className="mt-3 flex items-end justify-between">
        <div>
          <div className="font-mono font-bold tabular">${formatPrice(asset.stats.last)}</div>
          <${Change} value=${asset.stats.change1d} className="text-xs" />
        </div>
        <div className="w-24"><${Sparkline} data=${asset.series.slice(-30).map((p) => p.v)} color=${up ? '#10b981' : '#f43f5e'} height=${32} /></div>
      </div>
    </a>
  `;
}

function StatBlock({ title, icon, rows, children, grid }) {
  return html`
    <div className="glass rounded-2xl p-4 sm:p-5">
      <h3 className="mb-3 flex items-center gap-2 font-semibold"><${Icon} name=${icon} size=${16} className="text-slate-400" /> ${title}</h3>
      ${children}
      <dl className=${grid ? 'grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4' : 'divide-y divide-slate-200/70 dark:divide-white/5'}>
        ${rows.map(([k, v, hint]) => html`
          <div key=${k} className=${grid ? '' : 'flex items-baseline justify-between gap-3 py-2'}>
            <dt className="text-sm text-slate-500 dark:text-slate-400">${k}${hint && !grid ? html`<span className="block text-[11px] text-slate-400 dark:text-slate-500">${hint}</span>` : ''}</dt>
            <dd className="font-mono text-sm font-semibold tabular">${v}</dd>
          </div>`)}
      </dl>
    </div>
  `;
}

function RiskMeter({ cls }) {
  return html`
    <div className="mb-3">
      <div className="mb-1.5 flex justify-between text-xs"><span className="text-slate-500">Risikoklasse</span><span className="font-semibold">${cls}/6 · ${RISK_LABELS[cls]}</span></div>
      <div className="grid grid-cols-6 gap-1">
        ${[1, 2, 3, 4, 5, 6].map((i) => html`<div key=${i} className=${'h-2 rounded-full ' + (i <= cls
          ? ['', 'bg-emerald-500', 'bg-lime-500', 'bg-yellow-400', 'bg-amber-500', 'bg-orange-500', 'bg-rose-500'][i]
          : 'bg-slate-200 dark:bg-white/10')} />`)}
      </div>
    </div>
  `;
}

function RangeBar({ st }) {
  return html`
    <div className="mb-3">
      <div className="mb-1.5 flex justify-between text-xs text-slate-500"><span>12-Monats-Spanne</span><span>${st.fromHigh.toFixed(1).replace('.', ',')} % vom Hoch</span></div>
      <div className="relative h-2 rounded-full bg-gradient-to-r from-rose-500/40 via-amber-400/40 to-emerald-500/40">
        <div className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-slate-900 dark:border-slate-900 dark:bg-white"
          style=${{ left: `${st.rangePos}%` }} />
      </div>
      <div className="mt-1 flex justify-between font-mono text-[11px] text-slate-400"><span>${formatPrice(st.low)}</span><span>${formatPrice(st.high)}</span></div>
    </div>
  `;
}

function MonthBars({ months }) {
  const max = Math.max(...months.map((m) => Math.abs(m.ret)), 1);
  return html`
    <div className="flex h-40 items-stretch gap-1 sm:gap-2">
      ${months.map((m) => {
        const h = (Math.abs(m.ret) / max) * 50;
        const up = m.ret >= 0;
        return html`
          <div key=${m.key} className="group relative flex flex-1 flex-col items-center">
            <div className="relative w-full flex-1">
              <div className="absolute inset-x-0 top-1/2 border-t border-slate-200 dark:border-white/10" />
              <div className=${'absolute inset-x-0.5 rounded-sm transition-all sm:inset-x-1 ' + (up ? 'bg-emerald-500/80 group-hover:bg-emerald-400' : 'bg-rose-500/80 group-hover:bg-rose-400')}
                style=${up ? { bottom: '50%', height: `${h}%` } : { top: '50%', height: `${h}%` }} />
              <div className="pointer-events-none absolute left-1/2 top-0 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-1.5 py-0.5 font-mono text-[11px] text-white group-hover:block dark:bg-white dark:text-slate-900">
                ${up ? '+' : ''}${m.ret.toFixed(1).replace('.', ',')} %</div>
            </div>
            <div className="mt-1 text-[10px] text-slate-400">${m.label.replace('.', '')}</div>
          </div>`;
      })}
    </div>
  `;
}

/** „Was wäre, wenn ich investiert hätte?“ – Einmalanlage & Sparplan */
function ReturnCalculator({ asset }) {
  const [input, setInput] = useState('1000');
  const amount = Math.min(1e7, Math.max(0, Number(input) || 0));
  const [mode, setMode] = useState('once');
  const all = asset.series;
  const last = all.at(-1).v;
  // Gleicher Zeitraum wie „1 J“ in Statistik und Chart: die letzten 365 Tage
  const s = useMemo(() => {
    const from = all.at(-1).t - 365 * 86400000;
    const i = all.findIndex((p) => p.t >= from);
    return all.slice(Math.max(0, i > 0 && all[i].t > from ? i - 1 : i));
  }, [all]);

  const result = useMemo(() => {
    if (mode === 'once') {
      const val = (amount / s[0].v) * last;
      return { invested: amount, value: val };
    }
    // Sparplan: monatlich am ersten Handelstag
    const buys = [];
    let month = -1;
    for (const p of s) {
      const m = new Date(p.t).getUTCMonth();
      if (m !== month) { month = m; buys.push(p.v); }
    }
    const rates = buys.slice(-12); // 12 Monate = 12 Raten, auch wenn 13 Kalendermonate berührt sind
    return { invested: amount * rates.length, value: rates.reduce((sum, v) => sum + (amount / v) * last, 0) };
  }, [amount, mode, s, last]);

  const gain = result.value - result.invested;
  const pct = result.invested ? (gain / result.invested) * 100 : 0;
  const eur = (v) => v.toLocaleString('de-DE', { maximumFractionDigits: 0 });

  return html`
    <div className="glass rounded-2xl p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 font-semibold"><${Icon} name="Wallet" size=${16} className="text-slate-400" /> Rendite-Rechner</h3>
        <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold dark:bg-white/5">
          ${[['once', 'Einmalanlage'], ['plan', 'Sparplan monatl.']].map(([id, l]) => html`
            <button key=${id} type="button" onClick=${() => setMode(id)}
              className=${'rounded-lg px-3 py-1 transition ' + (mode === id ? 'bg-white shadow-sm dark:bg-white/15' : 'text-slate-500')}>${l}</button>`)}
        </div>
      </div>
      <div className="grid items-center gap-5 sm:grid-cols-2">
        <div>
          <label className="text-sm text-slate-500 dark:text-slate-400" htmlFor="calc-amt">
            ${mode === 'once' ? 'Vor 12 Monaten investiert' : 'Monatliche Sparrate'}</label>
          <div className="mt-1 flex items-center gap-2">
            <input id="calc-amt" type="number" min="1" step="50" max="10000000" value=${input} onChange=${(e) => setInput(e.target.value.replace(/^0+(?=\d)/, ''))}
              onBlur=${() => setInput(String(Math.max(1, amount)))}
              className="w-32 rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-lg font-bold outline-none focus:border-indigo-400 dark:border-white/10 dark:bg-white/5" />
            <span className="text-slate-500">${asset.currency === 'EUR' ? '€' : asset.currency === 'USD' ? '$' : asset.currency}</span>
          </div>
          <input type="range" min=${mode === 'once' ? 100 : 25} max=${mode === 'once' ? 20000 : 1000} step=${mode === 'once' ? 100 : 25} value=${amount}
            onChange=${(e) => setInput(e.target.value)} className="slider mt-4" aria-label="Betrag" />
        </div>
        <div className="rounded-xl bg-slate-100 p-4 dark:bg-white/5">
          <div className="text-xs text-slate-500">Eingezahlt ${eur(result.invested)} → heute wert</div>
          <div className="font-mono text-3xl font-bold tabular">${eur(result.value)}</div>
          <div className=${'mt-1 font-mono text-sm font-semibold ' + (gain >= 0 ? 'text-emerald-500' : 'text-rose-500')}>
            ${gain >= 0 ? '+' : '−'}${eur(Math.abs(gain))} (${pct >= 0 ? '+' : '−'}${Math.abs(pct).toFixed(1).replace('.', ',')} %)</div>
          <div className="mt-2 text-[11px] text-slate-400">Vergangene Wertentwicklung ist kein Indikator für die Zukunft. Ohne Kosten, Steuern und Wechselkurse.</div>
        </div>
      </div>
    </div>
  `;
}

const bigNum = (n) => n >= 1e12 ? (n / 1e12).toFixed(2).replace('.', ',') + ' Bio.' : n >= 1e9 ? (n / 1e9).toFixed(1).replace('.', ',') + ' Mrd.' : (n / 1e6).toFixed(0) + ' Mio.';
const analystLabel = (a) => `${a.toFixed(1).replace('.', ',')} · ${a <= 1.5 ? 'Strong Buy' : a <= 2.5 ? 'Buy' : a <= 3.5 ? 'Hold' : 'Sell'}`;

export function Loading() {
  return html`<div className="flex min-h-[50vh] items-center justify-center gap-3 text-slate-500"><div className="boot-dot" /> Lade Daten …</div>`;
}

/** Wertpapier aus der weltweiten Suche, für das (noch) keine Kurse geladen werden können */
function GlobalUnavailable({ meta, code, message }) {
  const alts = findAlternatives(meta.name);
  const listings = (meta.alternatives ?? []).filter((l) => l.id !== meta.id && l.us);
  return html`
    <div className="fade-in mx-auto max-w-2xl space-y-4">
      <a href="#/entdecken" className="tap inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900 dark:hover:text-white">← Alle Assets</a>
      <div className="glass rounded-2xl p-6">
        <div className="flex items-center gap-3">
          <${AssetAvatar} asset=${meta} size=${48} />
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold">${meta.name}</h1>
            <div className="text-sm text-slate-500"><span className="font-mono">${meta.symbol}</span> · ${meta.exchange}${meta.country ? ' · ' + meta.country : ''}${meta.currency ? ' · ' + meta.currency : ''}</div>
          </div>
        </div>
        <div className="mt-5 rounded-xl bg-indigo-500/10 p-4 text-sm text-slate-700 dark:text-slate-200">
          ${code === 'NO_KEY' ? html`
              <p className="font-semibold">Für Kurse & Analyse brauchst du einen kostenlosen Twelve-Data-Key.</p>
              <p className="mt-1 text-slate-500 dark:text-slate-400">Registrierung kostet nichts (800 Abrufe/Tag). Der Key bleibt nur in deinem Browser.${!meta.us ? ' Hinweis: Dieser Börsenplatz liegt außerhalb der USA – den gibt es bei Twelve Data erst im Bezahl-Tarif.' : ''}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick=${openSettings} className="rounded-xl bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400">Key eintragen</button>
                <a href="https://twelvedata.com/register" target="_blank" rel="noopener noreferrer" className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold dark:border-white/10">Kostenlos registrieren ↗</a>
              </div>`
            : code === 'PAID' ? html`
              <p className="font-semibold">Kurse von ${meta.exchange} gibt es bei Twelve Data nur im Bezahl-Tarif.</p>
              <p className="mt-1 text-slate-500 dark:text-slate-400">Kostenlos sind US-Börsen. Viele europäische Werte und ETFs haben ein gleichwertiges US-Gegenstück – siehe unten.</p>`
            : html`<p>${message}</p>`}
        </div>
      </div>
      ${listings.length > 0 && html`
        <div className="glass rounded-2xl p-4">
          <h2 className="mb-2 px-1 font-semibold">Gleiches Wertpapier an einer US-Börse</h2>
          ${listings.map((l) => html`<a key=${l.id} href=${'#/asset/' + encodeURIComponent(l.id)} className="flex items-center justify-between rounded-xl px-2 py-2 hover:bg-slate-100 dark:hover:bg-white/5">
            <span className="font-mono text-sm font-semibold">${l.symbol}</span><span className="text-xs text-slate-500">${l.exchange} · ${l.currency}</span></a>`)}
        </div>`}
      ${alts.length > 0 && html`
        <div>
          <h2 className="mb-2 font-semibold">Ähnliche Werte mit vollständiger Analyse</h2>
          <div className="grid gap-3 sm:grid-cols-2">${alts.map((a) => html`<${MiniAssetCard} key=${a.id} asset=${a} />`)}</div>
        </div>`}
    </div>
  `;
}

export function Empty({ icon, title, text, children }) {
  return html`
    <div className="glass mx-auto max-w-md rounded-2xl p-8 text-center">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-white/5"><${Icon} name=${icon} size=${22} /></div>
      <h2 className="font-semibold">${title}</h2>
      <p className="mt-1 text-sm text-slate-500">${text}</p>
      ${children}
    </div>
  `;
}

/** Kurs mit kurzem Aufblinken bei Live-Änderung (grün = hoch, rot = runter) */
function LivePrice({ value, currency, live }) {
  const [flash, setFlash] = useState(null);
  const prev = useRef(value);
  useEffect(() => {
    if (value === prev.current) return undefined;
    setFlash(value > prev.current ? 'up' : 'down');
    prev.current = value;
    const t = setTimeout(() => setFlash(null), 700);
    return () => clearTimeout(t);
  }, [value]);
  return html`
    <div className=${'rounded-lg px-1 font-mono text-3xl font-bold tabular transition-colors duration-500 sm:text-4xl ' +
      (flash === 'up' ? 'bg-emerald-500/15 text-emerald-500' : flash === 'down' ? 'bg-rose-500/15 text-rose-500' : '')}>
      ${formatPrice(value)}<span className="ml-1 text-base text-slate-400">${currency}</span>
      ${live && html`<span className="ml-2 inline-block h-2 w-2 animate-pulse rounded-full bg-emerald-500 align-middle" title="Live-Kurs" />`}
    </div>
  `;
}
