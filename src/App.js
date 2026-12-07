import { useEffect, useMemo, useState } from 'react';
import { html } from './lib/html.js';
import { computeScore } from './lib/score.js';
import { marketData, MARKET_ORDER } from './data/marketData.js';
import { useTheme, useStoredState } from './hooks/useMarketData.js';
import { useRoute } from './hooks/useRoute.js';
import { Header, MobileTabBar } from './components/Header.js';
import { Home } from './components/Home.js';
import { MarketView } from './components/MarketView.js';
import { Screener } from './components/Screener.js';
import { WealthCalculator } from './components/WealthCalculator.js';
import { AssetPage } from './components/AssetView.js';
import { SearchPalette } from './components/SearchPalette.js';
import { SettingsDialog } from './components/SettingsDialog.js';

export function App() {
  const [theme, toggleTheme] = useTheme();
  const [live, setLive] = useStoredState('marktpuls-live', false);
  const [lastMarket, setLastMarket] = useStoredState('marktpuls-market', 'stocks');
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  useEffect(() => {
    const on = () => setSettingsOpen(true);
    window.addEventListener('marktpuls:settings', on);
    return () => window.removeEventListener('marktpuls:settings', on);
  }, []);
  const route = useRoute();

  const scores = useMemo(() => Object.fromEntries(MARKET_ORDER.map((id) => [id, computeScore(marketData[id].kpis)])), []);

  useEffect(() => { if (route.page === 'maerkte' && route.param) setLastMarket(route.param); }, [route]);

  // Tastenkürzel: ⌘K / Strg+K / „/“ öffnet die Suche
  useEffect(() => {
    const on = (e) => {
      const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
      if (((e.metaKey || e.ctrlKey) && (e.key || '').toLowerCase() === 'k') || (e.key === '/' && !typing)) {
        e.preventDefault(); setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  let content;
  switch (route.page) {
    case 'maerkte':
      content = html`<${MarketView} marketId=${route.param || lastMarket} live=${live} scores=${scores} />`; break;
    case 'entdecken':
      content = html`<${Screener} />`; break;
    case 'rechner':
      content = html`<${WealthCalculator} />`; break;
    case 'watchlist':
      content = html`<${Screener} watchOnly=${true} />`; break;
    case 'asset':
      content = html`<${AssetPage} key=${route.param} id=${route.param} live=${route.query.has('live')} />`; break;
    default:
      content = html`<${Home} scores=${scores} onSearch=${() => setSearchOpen(true)} onOpenMarket=${(id) => { location.hash = '#/maerkte/' + id; }} />`;
  }

  return html`
    <div className="relative min-h-screen">
      <div className="bg-mesh" aria-hidden="true" />
      <${Header} page=${route.page} theme=${theme} onToggleTheme=${toggleTheme}
        live=${live} onToggleLive=${() => setLive((l) => !l)} onSearch=${() => setSearchOpen(true)} onSettings=${() => setSettingsOpen(true)} />

      <main className="relative mx-auto max-w-7xl px-4 pb-32 pt-6 sm:px-6 sm:pt-8 md:pb-16">
        ${content}
      </main>

      <footer className="relative hidden border-t border-slate-200/70 md:block dark:border-white/[0.06]">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-6 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p><b className="text-slate-700 dark:text-slate-300">MarktPuls</b> · Keine Anlageberatung. Signale sind regelbasierte Einschätzungen, keine Kaufempfehlung.</p>
          <p>Kurse: Yahoo Finance & CoinGecko · Sentiment: alternative.me · Icons: Lucide</p>
        </div>
      </footer>

      <${MobileTabBar} page=${route.page} onSearch=${() => setSearchOpen(true)} />
      <${SearchPalette} open=${searchOpen} onClose=${() => setSearchOpen(false)} />
      <${SettingsDialog} open=${settingsOpen} onClose=${() => setSettingsOpen(false)} />
    </div>
  `;
}
