import { html } from '../lib/html.js';
import { TONES, scoreTone, kpiContribution } from '../lib/score.js';
import { formatSigned } from '../lib/format.js';
import { Card, SectionTitle } from './Card.js';
import { Icon } from './Icon.js';
import { Sparkline } from './Sparkline.js';

/** Markt-Treiber: erklären, WARUM der Score so ist, wie er ist */
export function KpiCards({ kpis }) {
  return html`
    <section>
      <${SectionTitle} icon="Activity" title="Markt-Treiber & Kennzahlen"
        subtitle="Jede Kennzahl liefert einen Teil-Score (1–10). Gewichtet ergeben sie das Barometer." />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        ${kpis.map((k) => html`<${KpiCard} key=${k.id} kpi=${k} kpis=${kpis} />`)}
      </div>
    </section>
  `;
}

function KpiCard({ kpi, kpis }) {
  const tone = TONES[scoreTone(kpi.subScore)];
  const contrib = kpiContribution(kpi, kpis);
  const deltaGood = kpi.deltaGoodWhen === 'down' ? kpi.delta < 0 : kpi.delta > 0;

  return html`
    <${Card} className="group flex flex-col p-4 transition hover:border-slate-300 dark:hover:border-slate-700">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className=${'flex h-9 w-9 items-center justify-center rounded-lg ' + tone.bg + ' ' + tone.text}>
            <${Icon} name=${kpi.icon} size=${18} />
          </div>
          <div>
            <div className="text-sm font-semibold leading-tight">${kpi.label}</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">${kpi.source}</div>
          </div>
        </div>
        ${kpi.live && html`<span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Live</span>`}
      </div>

      <div className="mt-4 flex items-end justify-between gap-2">
        <div>
          <div className="font-mono text-2xl font-bold tabular">${kpi.valueText}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            ${kpi.status}
            ${kpi.delta != null && html` · <span className=${deltaGood ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
              ${formatSigned(kpi.delta, kpi.deltaDecimals ?? 1)}${kpi.deltaUnit ?? ''}</span> ${kpi.deltaLabel ?? ''}`}
          </div>
        </div>
        ${kpi.spark && html`<div className="w-24 shrink-0"><${Sparkline} data=${kpi.spark} color=${tone.hex} height=${30} /></div>`}
      </div>

      <p className="mt-3 flex-1 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">${kpi.explanation}</p>

      <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="text-slate-500 dark:text-slate-400">Teil-Score <b className=${'font-mono ' + tone.text}>${kpi.subScore.toFixed(1).replace('.', ',')}</b> · Gewicht ${Math.round(kpi.weight * 100)} %</span>
          <span className=${'font-mono font-semibold ' + (contrib >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400')}
            title="Einfluss auf den Gesamt-Score relativ zur neutralen Mitte (5,5)">${formatSigned(contrib, 2)}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div className=${'h-full rounded-full transition-all duration-700 ' + tone.dot} style=${{ width: `${(kpi.subScore / 10) * 100}%` }} />
        </div>
      </div>
    <//>
  `;
}
