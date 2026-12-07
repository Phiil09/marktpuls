import { useState } from 'react';
import { html } from '../lib/html.js';
import { VERDICTS } from '../lib/analysis.js';
import { Icon } from './Icon.js';
import { ScoreRing } from './AssetBits.js';

const barColor = (s) => (s >= 60 ? 'bg-emerald-500' : s >= 42 ? 'bg-amber-500' : 'bg-rose-500');

/** „Kaufen – ja oder nein?“ – das MarktPuls-Signal mit nachvollziehbarer Begründung */
export function SignalCard({ asset }) {
  const sig = asset.signal;
  const v = VERDICTS[sig.verdict];
  const [open, setOpen] = useState(false);

  return html`
    <div className=${'glass relative overflow-hidden rounded-2xl p-5 sm:p-6 ' }>
      <div className=${'pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full opacity-30 blur-3xl ' + v.bg} />
      <div className="relative">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400">
          <${Icon} name="Sparkles" size=${14} /> MarktPuls-Signal
        </div>
        <div className="mt-1 text-sm text-slate-600 dark:text-slate-300">Ist es gerade eine gute Idee, ${asset.name} zu kaufen?</div>

        <div className="mt-5 flex items-center gap-5">
          <${ScoreRing} score=${sig.score} color=${v.hex} size=${116}>
            <div className="font-mono text-3xl font-bold tabular">${sig.score}</div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">von 100</div>
          <//>
          <div className="min-w-0">
            <div className=${'text-4xl font-extrabold tracking-tight sm:text-5xl ' + v.text}>${v.answer}</div>
            <div className="mt-0.5 text-base font-semibold">${v.title}</div>
            <div className="mt-1 text-[13px] leading-snug text-slate-500 dark:text-slate-400">${v.sub}</div>
          </div>
        </div>

        <!-- Skala -->
        <div className="mt-5">
          <div className="relative h-2 rounded-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-500">
            <div className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-slate-900 shadow-lg transition-all duration-700 dark:border-slate-900 dark:bg-white"
              style=${{ left: `${sig.score}%` }} />
          </div>
          <div className="mt-1.5 flex justify-between text-[11px] font-medium text-slate-400">
            <span>Nein</span><span className="pl-6">Abwarten</span><span>Ja</span>
          </div>
        </div>

        <!-- Faktoren -->
        <div className="mt-6 space-y-3">
          ${sig.factors.map((f) => html`
            <div key=${f.id}>
              <div className="mb-1 flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 font-medium"><${Icon} name=${f.icon} size=${14} className="text-slate-400" /> ${f.label}
                  <span className="text-[11px] font-normal text-slate-400">${Math.round(f.weight * 100)} %</span></span>
                <span className="font-mono text-xs font-bold">${Math.round(f.score)}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                <div className=${'h-full rounded-full transition-all duration-700 ' + barColor(f.score)} style=${{ width: `${f.score}%` }} />
              </div>
              ${open && html`<p className="mt-1.5 text-[13px] leading-relaxed text-slate-500 dark:text-slate-400">${f.text}</p>`}
            </div>`)}
        </div>
        <button type="button" onClick=${() => setOpen((o) => !o)}
          className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-indigo-500 hover:text-indigo-400">
          ${open ? 'Begründungen ausblenden' : 'Begründung je Faktor anzeigen'}
          <${Icon} name="ChevronDown" size=${14} className=${'transition-transform ' + (open ? 'rotate-180' : '')} />
        </button>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <${ProCon} title="Dafür spricht" items=${sig.pros} good />
          <${ProCon} title="Dagegen spricht" items=${sig.cons} />
        </div>

        <div className="mt-4 flex items-start gap-2 rounded-xl bg-slate-100 p-3 text-[13px] text-slate-600 dark:bg-white/5 dark:text-slate-300">
          <${Icon} name="Clock" size=${15} className="mt-0.5 shrink-0 text-slate-400" /> ${sig.horizon}
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
          Regelbasierte Einschätzung aus Trend, Momentum, RSI, Volatilität, Bewertung und Stimmung – keine Anlageberatung und keine Garantie.
          Triff Kaufentscheidungen immer passend zu deinen Zielen, deinem Anlagehorizont und deiner Risikobereitschaft.
        </p>
      </div>
    </div>
  `;
}

function ProCon({ title, items, good }) {
  return html`
    <div className=${'rounded-xl border p-3 ' + (good ? 'border-emerald-500/20 bg-emerald-500/5' : 'border-rose-500/20 bg-rose-500/5')}>
      <div className=${'mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider ' + (good ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400')}>
        <${Icon} name=${good ? 'ArrowUpRight' : 'ArrowDownRight'} size=${14} /> ${title}
      </div>
      ${items.length
        ? html`<ul className="space-y-1.5">${items.slice(0, 3).map((t, i) => html`<li key=${i} className="text-[13px] leading-snug text-slate-600 dark:text-slate-300">${t}</li>`)}</ul>`
        : html`<p className="text-[13px] text-slate-400">Kein klares Argument.</p>`}
    </div>
  `;
}
