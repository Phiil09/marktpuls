import { useState } from 'react';
import { html } from '../lib/html.js';
import { TONES, scoreTone, moodLabel, buildSummary } from '../lib/score.js';
import { formatSigned } from '../lib/format.js';
import { Card } from './Card.js';
import { Icon } from './Icon.js';
import { SentimentGauge } from './SentimentGauge.js';
import { ScoreHistory } from './ScoreHistory.js';

/** Das Herzstück: Sentiment-Barometer + KI-Analyse + Verlauf */
export function Barometer({ market, score }) {
  const [showHistory, setShowHistory] = useState(false);
  const toneKey = scoreTone(score);
  const tone = TONES[toneKey];
  const prev = market.history[market.history.length - 2]?.score ?? score;
  const weekAgo = market.history[market.history.length - 8]?.score ?? score;
  const change1d = score - prev;
  const change7d = score - weekAgo;

  return html`
    <${Card} className="relative overflow-hidden p-5 sm:p-7">
      <div className=${'pointer-events-none absolute -top-24 left-1/2 h-64 w-[36rem] -translate-x-1/2 rounded-full opacity-25 blur-3xl ' + tone.dot} />

      <div className="relative grid gap-6 lg:grid-cols-[minmax(0,380px)_1fr] lg:items-center lg:gap-10">
        <!-- Tacho -->
        <div>
          <div className="mb-2 flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400">
            <${Icon} name="Gauge" size=${14} /> Markt-Sentiment · ${market.label}
          </div>
          <${SentimentGauge} score=${score} />
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <span className=${'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold ' + tone.bg + ' ' + tone.border + ' ' + tone.text}>
              <span className=${'h-2 w-2 rounded-full ' + tone.dot} /> ${moodLabel(score)}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">${tone.label}</span>
          </div>
        </div>

        <!-- Analyse -->
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <${Stat} label="Heute" value=${formatSigned(change1d)} positive=${change1d >= 0} />
            <${Stat} label="7 Tage" value=${formatSigned(change7d)} positive=${change7d >= 0} />
            <${Stat} label="Spanne 30 T" value=${range(market.history)} />
          </div>

          <div className="rounded-xl border border-indigo-500/20 bg-gradient-to-br from-indigo-500/10 via-violet-500/5 to-transparent p-4">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
              <${Icon} name="Sparkles" size=${14} /> KI-Analyse
              <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 text-[10px] normal-case tracking-normal">automatisch generiert</span>
            </div>
            <p className="text-[15px] leading-relaxed text-slate-700 dark:text-slate-200">${buildSummary(market, score)}</p>
          </div>

          <div>
            <button type="button" onClick=${() => setShowHistory((s) => !s)}
              className="flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              aria-expanded=${showHistory}>
              <${Icon} name="LineChart" size=${15} /> Score-Verlauf (30 Tage)
              <${Icon} name="ChevronDown" size=${15} className=${'transition-transform ' + (showHistory ? 'rotate-180' : '')} />
            </button>
            ${showHistory && html`<div className="mt-3 fade-in"><${ScoreHistory} history=${market.history} /></div>`}
          </div>
        </div>
      </div>
    <//>
  `;
}

function range(history) {
  const s = history.map((h) => h.score);
  return `${Math.min(...s).toFixed(1)}–${Math.max(...s).toFixed(1)}`.replaceAll('.', ',');
}

function Stat({ label, value, positive }) {
  const color = positive == null ? 'text-slate-800 dark:text-slate-100'
    : positive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400';
  return html`
    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-950/40">
      <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">${label}</div>
      <div className=${'font-mono text-base font-bold tabular sm:text-lg ' + color}>${value}</div>
    </div>
  `;
}
