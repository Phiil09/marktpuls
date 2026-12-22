// Kleine wiederverwendbare Bausteine rund um Assets
import { html } from '../lib/html.js';
import { VERDICTS } from '../lib/analysis.js';
import { TYPE_META } from '../data/assets.js';
import { useHorizon } from '../hooks/useHorizon.js';
import { Icon } from './Icon.js';

const PALETTE = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316', '#84cc16'];
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Logo-Ersatz: farbiger Kreis mit Kürzel (oder echtes Bild bei Live-Krypto) */
export function AssetAvatar({ asset, size = 40 }) {
  const color = PALETTE[hash(asset.symbol) % PALETTE.length];
  const img = asset.image || asset.thumb;
  const text = asset.symbol.replace(/[-.].*$/, '').slice(0, asset.symbol.length > 4 ? 3 : 4);
  return html`
    <div className="relative shrink-0 overflow-hidden rounded-xl ring-1 ring-black/5 dark:ring-white/10"
      style=${{ width: size, height: size, background: img ? 'transparent' : `linear-gradient(135deg, ${color}, ${color}99)` }}>
      ${img
        ? html`<img src=${img} alt="" className="h-full w-full object-cover" loading="lazy" />`
        : html`<div className="flex h-full w-full items-center justify-center font-bold text-white"
            style=${{ fontSize: size * (text.length > 3 ? 0.26 : 0.32), letterSpacing: '-0.02em' }}>${text}</div>`}
    </div>
  `;
}

export function TypeBadge({ type }) {
  const t = TYPE_META[type];
  return html`<span className=${'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold ' + t.cls}>
    <${Icon} name=${t.icon} size=${11} /> ${t.label}</span>`;
}

/** Kompaktes Kauf-Signal-Badge */
export function SignalBadge({ signal, size = 'sm' }) {
  const [years] = useHorizon();
  const s = signal.by[years];
  const v = VERDICTS[s.verdict];
  return html`
    <span title=${`Bei ${years} ${years === 1 ? 'Jahr' : 'Jahren'} Haltedauer${s.score == null ? '' : `: ${s.score} % Chance auf ein Plus`}`}
      className=${'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border font-semibold ' + v.soft + ' ' + v.border + ' ' + v.text +
      (size === 'sm' ? ' px-2 py-0.5 text-[11px]' : ' px-3 py-1 text-xs')}>
      <span className=${'h-1.5 w-1.5 rounded-full ' + v.bg} />
      ${v.answer}${s.score != null && html`<span className="font-mono opacity-80">${s.score} %</span>`}
    </span>
  `;
}

/** Ring-Diagramm für den Signal-Score (0–100) */
export function ScoreRing({ score, color, size = 120, stroke = 10, children }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return html`
    <div className="relative" style=${{ width: size, height: size }}>
      <svg width=${size} height=${size} className="-rotate-90">
        <circle cx=${size / 2} cy=${size / 2} r=${r} fill="none" strokeWidth=${stroke} className="stroke-slate-200 dark:stroke-white/10" />
        <circle cx=${size / 2} cy=${size / 2} r=${r} fill="none" stroke=${color} strokeWidth=${stroke} strokeLinecap="round"
          strokeDasharray=${c} strokeDashoffset=${c * (1 - score / 100)} className="gauge-arc" style=${{ filter: `drop-shadow(0 0 6px ${color}66)` }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">${children}</div>
    </div>
  `;
}

export function Change({ value, className = '', decimals = 2 }) {
  if (value == null || Number.isNaN(value)) return html`<span className=${className}>–</span>`;
  const txt = Math.abs(value).toFixed(decimals).replace('.', ',');
  const zero = Number(Math.abs(value).toFixed(decimals)) === 0; // rundet auf 0 → neutral statt „−0,0 %“
  const up = value >= 0;
  const cls = zero ? 'text-slate-500 dark:text-slate-400 ' : up ? 'text-emerald-600 dark:text-emerald-400 ' : 'text-rose-600 dark:text-rose-400 ';
  return html`<span className=${'whitespace-nowrap font-mono tabular ' + cls + className}>
    ${zero ? '±' : up ? '+' : '−'}${txt} %</span>`;
}

/** Stern-Button für die Watchlist */
export function WatchButton({ active, onToggle, className = '' }) {
  return html`
    <button type="button" onClick=${(e) => { e.preventDefault(); e.stopPropagation(); onToggle(); }}
      aria-pressed=${active} aria-label=${active ? 'Von Watchlist entfernen' : 'Zur Watchlist hinzufügen'}
      className=${'rounded-lg p-1.5 transition ' + (active ? 'text-amber-400' : 'text-slate-400 hover:text-amber-400') + ' ' + className}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill=${active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
        <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" />
      </svg>
    </button>
  `;
}
