import { html } from '../lib/html.js';
import { VERDICTS, explain } from '../lib/analysis.js';
import { KINDS } from '../lib/forecast.js';
import { useHorizon } from '../hooks/useHorizon.js';
import { Icon } from './Icon.js';
import { ScoreRing } from './AssetBits.js';
import { HorizonPicker } from './HorizonPicker.js';

const eur = (v) => (v >= 10000 ? Math.round(v / 100) * 100 : Math.round(v / 10) * 10).toLocaleString('de-DE') + ' €';
const minus = (x) => `−${Math.round(x * 100)} %`;

/** „Kaufen – ja oder nein?“ für die gewählte Haltedauer, mit Chance, Spanne und Risiko */
export function SignalCard({ asset }) {
  const [years] = useHorizon();
  const sig = asset.signal;
  const s = sig.by[years];
  const v = VERDICTS[s.verdict];
  const e = explain(asset, asset.stats, sig, years);
  const dur = years === 1 ? '1 Jahr' : `${years} Jahren`;

  return html`
    <section className="glass rounded-2xl p-5 sm:p-6" data-testid="signal-card">
      <h2 className="text-lg font-bold">Kaufen, ja oder nein?</h2>
      <p className="mb-2 mt-3 text-sm text-slate-500 dark:text-slate-400">Wie lange willst du das Geld liegen lassen?</p>
      <${HorizonPicker} />

      <div className="mt-5 flex items-center gap-5">
        ${s.score != null && html`
          <${ScoreRing} score=${s.score} color=${v.hex} size=${108}>
            <div className="font-mono text-2xl font-bold tabular">${s.score} %</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Chance auf Plus</div>
          <//>`}
        <div className="min-w-0">
          <div className=${'text-3xl font-extrabold tracking-tight sm:text-4xl ' + v.text}>${v.answer}</div>
          <div className="mt-0.5 font-semibold">${v.title}</div>
          <div className="text-sm text-slate-500 dark:text-slate-400">${KINDS[sig.kind].label}</div>
        </div>
      </div>
      <p className="mt-4 text-[15px] leading-relaxed text-slate-700 dark:text-slate-200">${e.why}</p>

      ${s.p != null && html`
        <div className="mt-5">
          <h3 className="text-sm font-semibold">Was aus 1.000 € nach ${dur} werden könnte</h3>
          <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
            ${[['Schlecht', s.low, 'text-rose-600 dark:text-rose-400'], ['Mittel', s.mid, ''], ['Gut', s.high, 'text-emerald-600 dark:text-emerald-400']].map(([l, f, c]) => html`
              <div key=${l} className="rounded-xl bg-slate-100 px-1 py-2.5 dark:bg-white/5">
                <dt className="text-xs text-slate-500 dark:text-slate-400">${l}</dt>
                <dd className=${'font-mono font-bold tabular ' + c}>${eur(1000 * f)}</dd>
              </div>`)}
          </dl>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">Schlecht und Gut: Laut Modell liegt das Ergebnis in 9 von 10 Fällen dazwischen. Der US-Markt lag im Rückblick über lange Zeit öfter darüber. Vor Steuern, Kosten und Inflation.</p>
        </div>
        <div className="mt-4 rounded-xl border border-slate-200 p-3 text-sm dark:border-white/10">
          <span className="font-semibold">Das musst du aushalten:</span> In einem normalen Jahr zwischendurch etwa <b className="font-mono">${minus(sig.dd.typical)}</b>, in einem schlechten etwa <b className="font-mono">${minus(sig.dd.bad)}</b>.
        </div>`}

      <div className="mt-5 grid gap-4">
        <${List} title="Dafür spricht" items=${e.pros} good />
        <${List} title="Dagegen spricht" items=${e.cons} />
      </div>

      <p className="mt-5 rounded-xl bg-slate-100 p-3 text-sm text-slate-700 dark:bg-white/5 dark:text-slate-200">${e.advice}</p>
      <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        Modellrechnung, keine Garantie und keine persönliche Anlageberatung.
        <a href="#/methodik" className="ml-1 font-semibold text-indigo-600 hover:underline dark:text-indigo-400">So gut trifft das Modell</a>
      </p>
    </section>
  `;
}

function List({ title, items, good }) {
  return html`
    <div>
      <h3 className="text-sm font-semibold">${title}</h3>
      <ul className="mt-1.5 space-y-1.5">
        ${items.map((t) => html`<li key=${t} className="flex gap-2 text-sm leading-snug text-slate-600 dark:text-slate-300">
          <${Icon} name=${good ? 'ArrowUpRight' : 'ArrowDownRight'} size=${15} className=${'mt-0.5 shrink-0 ' + (good ? 'text-emerald-500' : 'text-rose-500')} />${t}</li>`)}
      </ul>
    </div>`;
}
