import { html } from '../lib/html.js';
import { Icon } from './Icon.js';

export const NAV = [
  { id: 'home', href: '#/', label: 'Übersicht', icon: 'Activity' },
  { id: 'maerkte', href: '#/maerkte', label: 'Märkte', icon: 'Gauge' },
  { id: 'entdecken', href: '#/entdecken', label: 'Entdecken', icon: 'BarChart3' },
  { id: 'watchlist', href: '#/watchlist', label: 'Watchlist', icon: 'Sparkles' },
  { id: 'rechner', href: '#/rechner', label: 'Rechner', icon: 'Wallet' },
];

const SearchIcon = (size = 16, sw = 2) => html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth=${sw}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>`;

/** Kopfzeile: Logo, Navigation, Suche, Live-Schalter, Theme */
export function Header({ page, theme, onToggleTheme, live, onToggleLive, onSearch, onSettings }) {
  const current = page === 'asset' ? 'entdecken' : page;
  return html`
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/70 backdrop-blur-xl dark:border-white/[0.06] dark:bg-[#05070d]/70">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <a href="#/" className="flex items-center gap-2.5" aria-label="MarktPuls Startseite">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 via-cyan-400 to-indigo-500 text-white shadow-lg shadow-cyan-500/25">
            <${Icon} name="Activity" size=${19} strokeWidth=${2.6} />
          </div>
          <span className="text-[17px] font-extrabold tracking-tight">Markt<span className="gradient-text">Puls</span></span>
        </a>

        <nav className="ml-4 hidden items-center gap-1 md:flex" aria-label="Hauptnavigation">
          ${NAV.map((n) => html`
            <a key=${n.id} href=${n.href} aria-current=${current === n.id ? 'page' : undefined}
              className=${'rounded-lg px-3 py-2 text-sm font-medium transition ' + (current === n.id
                ? 'bg-slate-900/5 text-slate-900 dark:bg-white/10 dark:text-white' : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white')}>${n.label}</a>`)}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <button type="button" onClick=${onSearch} aria-label="Suche öffnen"
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white/60 px-3 py-2 text-sm text-slate-500 transition hover:border-indigo-400 dark:border-white/10 dark:bg-white/5 dark:text-slate-400 lg:w-64">
            ${SearchIcon()}
            <span className="hidden lg:inline">Suchen …</span>
            <kbd className="kbd ml-auto hidden lg:inline-block">⌘K</kbd>
          </button>
          <button type="button" onClick=${onToggleLive} aria-pressed=${live}
            title=${live ? 'Live-Daten aktiv (Krypto via CoinGecko & alternative.me)' : 'Live-Daten für das Markt-Barometer einschalten'}
            className=${'hidden items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition sm:inline-flex ' +
              (live ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
                : 'border-slate-200 text-slate-500 hover:bg-slate-100 dark:border-white/10 dark:text-slate-400 dark:hover:bg-white/5')}>
            <span className=${'h-2 w-2 rounded-full ' + (live ? 'animate-pulse bg-emerald-500' : 'bg-slate-400')} />
            ${live ? 'Live' : 'Demo'}
          </button>
          <button type="button" onClick=${onSettings} aria-label="Einstellungen" title="Einstellungen (Live-Daten)"
            className="rounded-xl border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-100 dark:border-white/10 dark:text-slate-400 dark:hover:bg-white/5">
            <${Icon} name="SlidersHorizontal" size=${16} />
          </button>
          <button type="button" onClick=${onToggleTheme} aria-label=${theme === 'dark' ? 'Hellen Modus aktivieren' : 'Dunklen Modus aktivieren'}
            className="rounded-xl border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-100 dark:border-white/10 dark:text-slate-400 dark:hover:bg-white/5">
            <${Icon} name=${theme === 'dark' ? 'Sun' : 'Moon'} size=${16} />
          </button>
        </div>
      </div>
    </header>
  `;
}

/** Untere Tab-Leiste auf dem Handy (App-Gefühl) */
export function MobileTabBar({ page, onSearch }) {
  const current = page === 'asset' ? 'entdecken' : page;
  const items = [NAV[0], NAV[1], { id: 'search' }, NAV[2], NAV[3], NAV[4]];
  return html`
    <nav className="fixed inset-x-3 bottom-3 z-40 md:hidden" aria-label="Navigation">
      <div className="grid grid-cols-6 items-center rounded-2xl border border-slate-200/80 bg-white/85 px-1 py-1.5 shadow-2xl shadow-black/10 backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/85">
        ${items.map((n) => n.id === 'search'
          ? html`<button key="s" type="button" onClick=${onSearch} aria-label="Suchen"
              className="mx-auto -mt-7 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 via-cyan-500 to-indigo-500 text-white shadow-lg shadow-cyan-500/30">
              ${SearchIcon(22, 2.5)}
            </button>`
          : html`<a key=${n.id} href=${n.href} aria-current=${current === n.id ? 'page' : undefined}
              className=${'flex flex-col items-center gap-0.5 rounded-xl py-1 text-[10px] font-semibold ' + (current === n.id ? 'text-slate-900 dark:text-white' : 'text-slate-400')}>
              <${Icon} name=${n.icon} size=${20} strokeWidth=${current === n.id ? 2.4 : 2} /> ${n.label}
            </a>`)}
      </div>
    </nav>
  `;
}
