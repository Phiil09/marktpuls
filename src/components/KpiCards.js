import { html } from '../lib/html.js';
import { TONES, scoreTone, kpiContribution } from '../lib/score.js';
import { formatSigned } from '../lib/format.js';
import { Card, SectionTitle } from './Card.js';
import { Icon } from './Icon.js';

/** Markt-Treiber: erklären, WARUM der Score so ist, wie er ist */
export function KpiCards({ kpis }) {
  return html`
    <section>
      <${SectionTitle} icon="Activity" title="Daraus besteht der Wert"
        subtitle="Vier gleich gewichtete Kennzahlen aus echten Kursen, jede von 1 bis 10." />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        ${kpis.map((k) => html`<${KpiCard} key=${k.id} kpi=${k} kpis=${kpis} />`)}
      </div>
    </section>
  `;
}

function KpiCard({ kpi, kpis }) {
  const tone = TONES[scoreTone(kpi.subScore)];
  const contrib = kpiContribution(kpi, kpis);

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
      </div>

      <div className="mt-4 flex items-end justify-between gap-2">
        <div>
          <div className="font-mono text-2xl font-bold tabular">${kpi.valueText}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            ${kpi.status}
          </div>
        </div>
      </div>

      <p className="mt-3 flex-1 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">${kpi.explanation}</p>

      <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="text-slate-500 dark:text-slate-400">Teilwert <b className=${'font-mono ' + tone.text}>${kpi.subScore.toFixed(1).replace('.', ',')}</b></span>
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
