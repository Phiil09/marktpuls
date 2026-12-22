import { useEffect, useMemo, useState } from 'react';
import { html } from '../lib/html.js';
import { simulateScore, simulationText, TONES, scoreTone, moodLabel } from '../lib/score.js';
import { formatSigned } from '../lib/format.js';
import { SIMULATOR_PRESETS } from '../data/marketData.js';
import { Card, SectionTitle } from './Card.js';
import { Icon } from './Icon.js';
import { SentimentGauge } from './SentimentGauge.js';

const zero = (drivers) => Object.fromEntries(drivers.map((d) => [d.id, 0]));

/** Was-wäre-wenn-Simulator: Szenarien durchspielen und Score-Veränderung sehen */
export function Simulator({ market, baseScore }) {
  const [values, setValues] = useState(() => zero(market.drivers));
  const [activePreset, setActivePreset] = useState(null);

  // Beim Marktwechsel zurücksetzen
  useEffect(() => { setValues(zero(market.drivers)); setActivePreset(null); }, [market.id]);

  const result = useMemo(() => simulateScore(baseScore, market.drivers, values), [baseScore, market.drivers, values]);
  const tone = TONES[scoreTone(result.score)];
  const touched = Object.values(values).some((v) => v !== 0);

  const set = (id, v) => { setValues((s) => ({ ...s, [id]: v })); setActivePreset(null); };
  const applyPreset = (p) => { setValues({ ...zero(market.drivers), ...p.values }); setActivePreset(p.id); };
  const reset = () => { setValues(zero(market.drivers)); setActivePreset(null); };

  return html`
    <section>
      <${SectionTitle} icon="SlidersHorizontal" title="Was wäre, wenn? Ein Gedankenspiel"
        subtitle=${`In welche Richtung könnten Zinsen, Inflation und Co. den Markt ${market.label} drücken?`}
        right=${touched && html`
          <button type="button" onClick=${reset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800">
            <${Icon} name="RotateCcw" size=${13} /> Zurücksetzen
          </button>`} />

      <${Card} className="p-4 sm:p-6">
        <div className="mb-5 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          <span className="shrink-0 self-center text-xs font-semibold uppercase tracking-wider text-slate-500">Szenarien:</span>
          ${SIMULATOR_PRESETS.map((p) => html`
            <button key=${p.id} type="button" onClick=${() => applyPreset(p)}
              className=${'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ' +
                (activePreset === p.id
                  ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-200'
                  : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800')}>
              <${Icon} name=${p.icon} size=${13} /> ${p.label}
            </button>`)}
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_300px] lg:gap-8">
          <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
            ${market.drivers.map((d) => {
              const c = result.contributions.find((x) => x.id === d.id);
              return html`<${DriverSlider} key=${d.id} driver=${d} value=${values[d.id] ?? 0} effect=${c?.effect ?? 0}
                onChange=${(v) => set(d.id, v)} />`;
            })}
          </div>

          <div className=${'flex flex-col items-center rounded-xl border p-4 transition-colors ' + tone.border + ' ' + tone.bg}>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Gedankenspiel</div>
            <div className="mt-2 w-full"><${SentimentGauge} score=${result.score} size="sm" ghostScore=${touched ? baseScore : null} /></div>
            <div className="mt-2 flex items-center gap-2 text-sm">
              <span className="text-slate-500 dark:text-slate-400">Aktuell ${baseScore.toFixed(1).replace('.', ',')}</span>
              <${Icon} name=${result.delta > 0 ? 'ArrowUpRight' : result.delta < 0 ? 'ArrowDownRight' : 'Minus'} size=${16}
                className=${result.delta > 0 ? 'text-emerald-500' : result.delta < 0 ? 'text-rose-500' : 'text-slate-400'} />
              <span className=${'font-mono font-bold ' + (result.delta > 0 ? 'text-emerald-600 dark:text-emerald-400' : result.delta < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500')}>
                ${formatSigned(result.delta)}
              </span>
            </div>
            <div className=${'mt-1 text-sm font-semibold ' + tone.text}>${moodLabel(result.score)}</div>
            <p className="mt-3 text-center text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">${simulationText(result, baseScore)}</p>
          </div>
        </div>

        <p className="mt-5 flex items-start gap-1.5 text-xs text-slate-500 dark:text-slate-500">
          <${Icon} name="Info" size=${13} className="mt-0.5 shrink-0" />
          Nur zum Ausprobieren: Wie stark jeder Regler wirkt, ist frei gewählt und nicht an Kursen getestet. Das Ergebnis fließt nirgends in die Einschätzung ein.
        </p>
      <//>
    </section>
  `;
}

function DriverSlider({ driver, value, effect, onChange }) {
  const id = 'drv-' + driver.id;
  const effCls = effect > 0.04 ? 'text-emerald-600 dark:text-emerald-400' : effect < -0.04 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400';
  return html`
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <label htmlFor=${id} className="flex items-center gap-2 text-sm font-medium">
          <${Icon} name=${driver.icon} size=${15} className="text-slate-500 dark:text-slate-400" /> ${driver.label}
        </label>
        <span className=${'font-mono text-xs font-bold ' + effCls}>${formatSigned(effect, 2)}</span>
      </div>
      <input id=${id} type="range" min="-100" max="100" step="5" value=${value}
        onChange=${(e) => onChange(Number(e.target.value))}
        onDoubleClick=${() => onChange(0)}
        className=${'slider ' + (driver.invert ? 'slider-inv' : '')}
        aria-valuetext=${`${value > 0 ? driver.right : value < 0 ? driver.left : 'unverändert'} (${value})`}
        title=${driver.description + ' (Doppelklick = zurücksetzen)'} />
      <div className="mt-1 flex justify-between text-[11px] text-slate-500 dark:text-slate-500">
        <span>${driver.left}</span>
        <span className="font-mono">${value === 0 ? '0' : (value > 0 ? '+' : '') + value}</span>
        <span>${driver.right}</span>
      </div>
    </div>
  `;
}
