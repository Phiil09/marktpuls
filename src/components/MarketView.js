import { useEffect, useState } from 'react';
import { html } from '../lib/html.js';
import { getMarket, MARKET_ORDER } from '../data/marketData.js';
import { fetchCryptoFearGreed } from '../data/api.js';
import { TONES, scoreTone } from '../lib/score.js';
import { Icon } from './Icon.js';
import { IndexStrip } from './IndexStrip.js';
import { Barometer } from './Barometer.js';
import { KpiCards } from './KpiCards.js';
import { Facts } from './Facts.js';
import { Simulator } from './Simulator.js';
import { getAsset } from '../data/assets.js';
import { useLiveTickers, withLive } from '../data/live.js';

const TILES = MARKET_ORDER.flatMap((id) => getMarket(id).indices.map((i) => getAsset(i.id)));

function useLiveTiles(indices) {
  const ticks = useLiveTickers(TILES);
  return indices.map((i) => {
    const x = withLive(getAsset(i.id), ticks);
    return x.liveTick ? { ...i, value: x.stats.last, change: x.stats.change1d, live: true } : i;
  });
}

const FNG = (v) => (v < 25 ? 'extreme Angst' : v < 45 ? 'Angst' : v < 56 ? 'neutral' : v < 76 ? 'Gier' : 'extreme Gier');
/** Echter Stimmungsindex für Krypto (live, alternative.me) */
function CryptoMood() {
  const [now, setNow] = useState(null);
  useEffect(() => {
    let off = false;
    fetchCryptoFearGreed(1).then((l) => !off && l.length && setNow(l.at(-1).value)).catch(() => {});
    return () => { off = true; };
  }, []);
  if (now == null) return null;
  return html`<p className="glass rounded-2xl px-4 py-3 text-sm">Krypto-Stimmung heute: <b className="font-mono">${now} von 100</b> (${FNG(now)}).
    <a className="ml-1 text-indigo-600 hover:underline dark:text-indigo-400" href="https://alternative.me/crypto/fear-and-greed-index/" target="_blank" rel="noopener noreferrer">Fear & Greed Index</a></p>`;
}

/** Märkte: berechnete Marktlage, Kennzahlen, Forschung und Gedankenspiel je Anlageklasse */
export function MarketView({ marketId, scores }) {
  const id = MARKET_ORDER.includes(marketId) ? marketId : 'stocks';
  const market = getMarket(id);
  const indices = useLiveTiles(market.indices);

  return html`
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Märkte</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">So stehen die Märkte gerade da, berechnet aus echten Kursen.</p>
        </div>
        <div className="grid w-full grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1 sm:w-auto dark:bg-white/5" role="tablist" aria-label="Anlageklasse">
          ${MARKET_ORDER.map((mid) => {
            const m = getMarket(mid);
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

      <div key=${market.id} className="fade-in space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500 dark:text-slate-400">
          <span>${market.tagline}</span>
          <span>Kurse bis ${new Date(market.asOf).toLocaleDateString('de-DE', { timeZone: 'UTC' })}</span>
        </div>
        <${IndexStrip} indices=${indices} />
        ${id === 'crypto' && html`<${CryptoMood} />`}
        <${Barometer} market=${market} score=${market.score} />
        <${KpiCards} kpis=${market.kpis} />
        <${Facts} marketId=${id} />
        <${Simulator} market=${market} baseScore=${market.score} />
      </div>
    </div>
  `;
}
