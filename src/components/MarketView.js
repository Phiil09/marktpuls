import { html } from '../lib/html.js';
import { formatClock } from '../lib/format.js';
import { marketData, MARKET_ORDER, DATA_AS_OF } from '../data/marketData.js';
import { TONES, scoreTone } from '../lib/score.js';
import { useMarketData } from '../hooks/useMarketData.js';
import { Icon } from './Icon.js';
import { IndexStrip } from './IndexStrip.js';
import { Barometer } from './Barometer.js';
import { KpiCards } from './KpiCards.js';
import { NewsFeed } from './NewsFeed.js';
import { Simulator } from './Simulator.js';
import { Loading } from './AssetView.js';
import { getAsset } from '../data/assets.js';
import { useLiveTickers, withLive } from '../data/live.js';

// Index-Kacheln, für die es echte Kurse gibt → gleiche Zahlen wie in Screener & Detailseite
const REAL = { QQQ: 'qqq', XAU: 'gcf', BTC: 'bitcoin', ETH: 'ethereum', SOL: 'solana' };
const REAL_ASSETS = Object.values(REAL).map(getAsset).filter(Boolean);

function useRealIndices(indices) {
  const ticks = useLiveTickers(REAL_ASSETS);
  return indices.map((i) => {
    const a = getAsset(REAL[i.symbol]);
    if (!a || i.live) return i;
    const x = withLive(a, ticks);
    return { ...i, value: x.stats.last, change: x.stats.change1d, spark: a.series.slice(-30).map((p) => p.v), live: !!x.liveTick };
  });
}

/** Märkte: Sentiment-Barometer, Treiber, News & Simulator je Anlageklasse */
export function MarketView({ marketId, live, scores }) {
  const id = marketData[marketId] ? marketId : 'stocks';
  const { market, errors, loading, refresh } = useMarketData(id, live);
  const indices = useRealIndices(market?.indices ?? []);

  return html`
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Märkte</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Wie ist die Stimmung – und warum?</p>
        </div>
        <div className="grid w-full grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1 sm:w-auto dark:bg-white/5" role="tablist" aria-label="Anlageklasse">
          ${MARKET_ORDER.map((mid) => {
            const m = marketData[mid];
            const sel = mid === id;
            const s = scores[mid];
            const tone = TONES[scoreTone(s)];
            return html`
              <a key=${mid} href=${`#/maerkte/${mid}`} role="tab" aria-selected=${sel}
                className=${'flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition sm:px-4 ' +
                  (sel ? 'bg-white text-slate-900 shadow-sm dark:bg-white/15 dark:text-white' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white')}>
                <${Icon} name=${m.icon} size=${16} className="hidden sm:block" />
                <span className="truncate">${mid === 'etfs' ? html`<span className="sm:hidden">ETFs</span><span className="hidden sm:inline">${m.label}</span>` : m.label}</span>
                <span className=${'hidden rounded-md px-1.5 py-0.5 font-mono text-[11px] md:inline ' + tone.bg + ' ' + tone.text}>${s.toFixed(1).replace('.', ',')}</span>
              </a>`;
          })}
        </div>
      </div>

      ${!market ? html`<${Loading} />` : html`
        <div key=${market.id} className="fade-in space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>${market.tagline}</span>
            <span className="flex items-center gap-1.5">
              <${Icon} name="Clock" size=${13} />
              ${market.isLive ? `Live via ${market.liveSources.join(' & ')} · ${formatClock(market.updatedAt)} Uhr`
                : `Demo-Daten · Marktlage vom ${new Date(DATA_AS_OF).toLocaleDateString('de-DE')}`}
              <button type="button" onClick=${refresh} aria-label="Aktualisieren" className="ml-1 rounded-md p-1 hover:bg-slate-100 dark:hover:bg-white/5">
                <${Icon} name="RefreshCw" size=${13} className=${loading ? 'animate-spin' : ''} />
              </button>
            </span>
          </div>
          ${live && errors.length > 0 && html`
            <div className="flex items-start gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-700 dark:text-amber-200" role="status">
              <${Icon} name="AlertTriangle" size=${16} className="mt-0.5 shrink-0" />
              <div>${errors.map((e, i) => html`<div key=${i}>${e}</div>`)}</div>
            </div>`}
          <${IndexStrip} indices=${indices} />
          <${Barometer} market=${market} score=${market.score} />
          <${KpiCards} kpis=${market.kpis} />
          <${NewsFeed} news=${market.news} isLiveNews=${false} />
          <${Simulator} market=${market} baseScore=${market.score} />
        </div>`}
    </div>
  `;
}
