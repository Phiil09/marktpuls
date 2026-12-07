import { html } from '../lib/html.js';
import { formatPrice, formatPercent } from '../lib/format.js';
import { Card } from './Card.js';
import { Sparkline } from './Sparkline.js';

/** Kurs-Kacheln der wichtigsten Indizes/Assets des gewählten Marktes */
export function IndexStrip({ indices }) {
  return html`
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      ${indices.map((i) => {
        const up = (i.change ?? 0) >= 0;
        const color = up ? '#10b981' : '#f43f5e';
        return html`
          <${Card} key=${i.id} className="p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold">${i.name}</div>
                <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">${i.symbol} · ${i.currency}</div>
              </div>
              ${i.live && html`<span className="relative mt-1 flex h-2 w-2" title="Live-Kurs">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500"></span></span>`}
            </div>
            <div className="mt-2 flex items-end justify-between gap-2">
              <div>
                <div className="font-mono text-lg font-bold tabular sm:text-xl">${formatPrice(i.value)}</div>
                <div className=${'font-mono text-xs font-semibold ' + (up ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400')}>
                  ${formatPercent(i.change)}
                </div>
              </div>
              <div className="w-16 sm:w-24"><${Sparkline} data=${i.spark} color=${color} height=${34} /></div>
            </div>
          <//>`;
      })}
    </div>
  `;
}
