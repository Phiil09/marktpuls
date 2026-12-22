import { useEffect, useMemo, useState } from 'react';
import { html } from './lib/html.js';
import { getMarket, MARKET_ORDER } from './data/marketData.js';
import { useTheme, useStoredState } from './hooks/useMarketData.js';
import { useRoute } from './hooks/useRoute.js';
import { Header, MobileTabBar } from './components/Header.js';
import { Home } from './components/Home.js';
import { MarketView } from './components/MarketView.js';
import { Screener } from './components/Screener.js';
import { WealthCalculator } from './components/WealthCalculator.js';
import { AssetPage } from './components/AssetView.js';
import { Methodik } from './components/Methodik.js';
import { SearchPalette } from './components/SearchPalette.js';
import { SettingsDialog } from './components/SettingsDialog.js';

export function App() {
  const [theme, toggleTheme] = useTheme();
  const [lastMarket, setLastMarket] = useStoredState('marktpuls-market', 'stocks');
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  useEffect(() => {
    const on = () => setSettingsOpen(true);
    window.addEventListener('marktpuls:settings', on);
    return () => window.removeEventListener('marktpuls:settings', on);
  }, []);
  // Seitenwechsel (auch „Zurück“ im Browser) schließt offene Fenster
  useEffect(() => {
    const on = () => { setSearchOpen(false); setSettingsOpen(false); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const route = useRoute();

  const scores = useMemo(() => Object.fromEntries(MARKET_ORDER.map((id) => [id, getMarket(id).score])), []);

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
      content = html`<${MarketView} marketId=${route.param || lastMarket} scores=${scores} />`; break;
    case 'entdecken':
      content = html`<${Screener} />`; break;
    case 'rechner':
      content = html`<${WealthCalculator} />`; break;
    case 'methodik':
      content = html`<${Methodik} />`; break;
    case 'watchlist':
      content = html`<${Screener} watchOnly=${true} />`; break;
    case 'asset':
      content = html`<${AssetPage} key=${route.param} id=${route.param} live=${route.query.has('live')} />`; break;
    default:
      content = html`<${Home} scores=${scores} onSearch=${() => setSearchOpen(true)} />`;
  }

  return html`
    <div className="relative min-h-screen">
      <div className="bg-mesh" aria-hidden="true" />
      <${Header} page=${route.page} theme=${theme} onToggleTheme=${toggleTheme}
        onSearch=${() => setSearchOpen(true)} onSettings=${() => setSettingsOpen(true)} />

      <main className="relative mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8">
        ${content}
      </main>

      <footer className="relative border-t border-slate-200/70 md:block dark:border-white/[0.06]">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-6 pb-28 pt-6 text-xs md:pb-6 text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p><b className="text-slate-700 dark:text-slate-300">MarktPuls</b> · Modellrechnung, keine Garantie und keine persönliche Anlageberatung.</p>
          <p><a href="#/methodik" className="tap font-semibold text-indigo-600 hover:underline dark:text-indigo-400">Methodik, Test und Quellen</a> · Kurse: Twelve Data, Binance, CoinGecko</p>
        </div>
      </footer>

      <${MobileTabBar} page=${route.page} onSearch=${() => setSearchOpen(true)} />
      <${SearchPalette} open=${searchOpen} onClose=${() => setSearchOpen(false)} />
      <${SettingsDialog} open=${settingsOpen} onClose=${() => setSettingsOpen(false)} />
    </div>
  `;
}
