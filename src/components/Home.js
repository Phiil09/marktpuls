import { useMemo } from 'react';
import { html } from '../lib/html.js';
import { TONES, scoreTone, moodLabel } from '../lib/score.js';
import { getAssets } from '../data/assets.js';
import { getMarket, MARKET_ORDER } from '../data/marketData.js';
import { useWatchlist } from '../hooks/useWatchlist.js';
import { assetHref } from '../hooks/useRoute.js';
import { formatPrice } from '../lib/format.js';
import { Icon } from './Icon.js';
import { SentimentGauge } from './SentimentGauge.js';
import { MiniAssetCard } from './AssetView.js';
import { AssetAvatar, SignalBadge, Change } from './AssetBits.js';
import { HorizonPicker } from './HorizonPicker.js';
import { useLiveTickers, withLive } from '../data/live.js';

const CHIPS = ['nvda', 'urth', 'bitcoin', 'aapl', 'gcf'];

/** Startseite: Suche, Stimmung aller Märkte, Top-Signale, Gewinner/Verlierer, Watchlist */
export function Home({ scores, onSearch }) {
  const assets = getAssets();
  const wl = useWatchlist();
  const base = ['vt', 'urth', 'vea', 'agg'].map((id) => assets.find((a) => a.id === id)).filter(Boolean);
  const movers = useMemo(() => assets.filter((a) => a.type !== 'crypto').sort((a, b) => b.stats.change1d - a.stats.change1d), [assets]);
  const chipAssets = useMemo(() => CHIPS.map((id) => assets.find((a) => a.id === id)).filter(Boolean), [assets]);
  const ticks = useLiveTickers(chipAssets);
  const watch = assets.filter((a) => wl.ids.includes(a.id));

  return html`
    <div className="fade-in space-y-10">
      <!-- Hero -->
      <section className="relative pt-4 text-center sm:pt-10">
        <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/70 px-3 py-1 text-xs font-medium text-slate-600 backdrop-blur dark:border-white/10 dark:bg-white/5 dark:text-slate-300">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" /> ${assets.length} Werte mit echten Kursen
        </div>
        <h1 className="mx-auto mt-5 max-w-3xl text-4xl font-extrabold tracking-tight sm:text-6xl">
          Kaufen, ja oder nein?
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-base text-slate-500 sm:text-lg dark:text-slate-400">
          Such einen Wert und sag, wie lange du anlegen willst. MarktPuls zeigt die Chance auf ein Plus. Das Modell ist am US-Markt seit 1926 getestet: <a href="#/methodik" className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400">so gut trifft es</a>.
        </p>
        <button type="button" onClick=${onSearch}
          className="group mx-auto mt-8 flex w-full max-w-xl items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 text-left shadow-xl shadow-indigo-500/5 transition hover:border-indigo-400 dark:border-white/10 dark:bg-white/5 dark:shadow-none dark:hover:border-indigo-400/60">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-slate-400 group-hover:text-indigo-500"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <span className="flex-1 text-slate-400">z. B. Apple, MSCI World, Bitcoin, Gold …</span>
          <kbd className="kbd hidden sm:inline-block">⌘ K</kbd>
        </button>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          ${chipAssets.map((a) => withLive(a, ticks)).map((a) => html`
            <a key=${a.id} href=${assetHref(a)} className="tap inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/60 py-1 pl-1 pr-3 text-xs font-medium hover:border-indigo-400 dark:border-white/10 dark:bg-white/5">
              <${AssetAvatar} asset=${a} size=${20} /> ${a.name} <${Change} value=${a.stats.change1d} decimals=${1} />
            </a>`)}
        </div>
      </section>

      <!-- Marktstimmung -->
      <section>
        <${Heading} title="Marktlage" sub="Aus echten Kursen berechnet, von 1 (schwach) bis 10 (stark)" />
        <div className="grid gap-4 md:grid-cols-3">
          ${MARKET_ORDER.map((id) => {
            const m = getMarket(id);
            const s = scores[id];
            const tone = TONES[scoreTone(s)];
            return html`
              <a key=${id} href=${'#/maerkte/' + id}
                className="glass glass-hover group relative overflow-hidden rounded-2xl p-5 text-left">
                <div className=${'pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full opacity-20 blur-3xl ' + tone.dot} />
                <div className="relative flex items-center justify-between">
                  <div className="flex items-center gap-2 font-semibold"><${Icon} name=${m.icon} size=${18} className="text-slate-400" /> ${m.label}</div>
                  <${Icon} name="ArrowUpRight" size=${18} className="text-slate-400 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-slate-900 dark:group-hover:text-white" />
                </div>
                <div className="relative mt-2"><${SentimentGauge} score=${s} size="sm" /></div>
                <div className="relative mt-2 text-center">
                  <span className=${'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ' + tone.bg + ' ' + tone.text}>
                    <span className=${'h-1.5 w-1.5 rounded-full ' + tone.dot} /> ${moodLabel(s)}</span>
                </div>
              </a>`;
          })}
        </div>
      </section>

      <!-- Top-Signale -->
      <section>
        <${Heading} title="Solide Bausteine" sub="Weltweit gestreute Aktien-ETFs und ein Anleihen-ETF. Die Zahl zeigt die Chance auf ein Plus." link="#/entdecken" />
        <div className="mb-4 flex flex-wrap items-center gap-3 text-sm"><span className="text-slate-500 dark:text-slate-400">Haltedauer</span><${HorizonPicker} className="w-full max-w-xs" /></div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          ${base.map((a) => html`<${MiniAssetCard} key=${a.id} asset=${a} />`)}
        </div>
      </section>

      <!-- Gewinner / Verlierer -->
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <${MoverList} title="Gewinner am letzten Handelstag" icon="TrendingUp" items=${movers.slice(0, 5)} />
        <${MoverList} title="Verlierer am letzten Handelstag" icon="TrendingDown" items=${movers.slice(-5).reverse()} />
      </section>

      ${watch.length > 0 && html`
        <section>
          <${Heading} title="Deine Watchlist" sub="Mit Stern markierte Assets" link="#/watchlist" />
          <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar">
            ${watch.map((a) => html`<div key=${a.id} className="w-64 shrink-0"><${MiniAssetCard} asset=${a} /></div>`)}
          </div>
        </section>`}
    </div>
  `;
}

function Heading({ title, sub, link }) {
  return html`
    <div className="mb-4 flex items-end justify-between gap-3">
      <div>
        <h2 className="text-xl font-bold tracking-tight">${title}</h2>
        ${sub && html`<p className="text-sm text-slate-500 dark:text-slate-400">${sub}</p>`}
      </div>
      ${link && html`<a href=${link} className="tap shrink-0 text-sm font-semibold text-indigo-500 hover:text-indigo-400">Alle →</a>`}
    </div>
  `;
}

function MoverList({ title, icon, items }) {
  return html`
    <div className="glass rounded-2xl p-4">
      <h3 className="mb-2 flex items-center gap-2 px-1 font-semibold"><${Icon} name=${icon} size=${16} className="text-slate-400" /> ${title}</h3>
      ${items.map((a, i) => html`
        <a key=${a.id} href=${assetHref(a)} className="flex items-center gap-3 rounded-xl px-1 py-2 transition hover:bg-slate-100 dark:hover:bg-white/5">
          <span className="w-4 text-center font-mono text-xs text-slate-400">${i + 1}</span>
          <${AssetAvatar} asset=${a} size=${32} />
          <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">${a.name}</div><div className="font-mono text-xs text-slate-500">${a.symbol}</div></div>
          <div className="text-right"><div className="font-mono text-sm tabular">${formatPrice(a.stats.last)}</div><${Change} value=${a.stats.change1d} className="text-xs font-semibold" /></div>
          <div className="hidden sm:block"><${SignalBadge} signal=${a.signal} /></div>
        </a>`)}
    </div>
  `;
}
