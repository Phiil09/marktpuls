import { useMemo, useState } from 'react';
import { html } from '../lib/html.js';
import { TONES, scoreTone } from '../lib/score.js';

const dayLabel = (d) => new Date(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const W = 560, H = 150, PAD_L = 22, PAD_B = 18;

/** Score-Verlauf der letzten 30 Tage mit farbigen Zonen und Hover-Tooltip */
export function ScoreHistory({ history }) {
  const [hover, setHover] = useState(null);
  const n = history.length;
  const x = (i) => PAD_L + (i / (n - 1)) * (W - PAD_L - 4);
  const y = (v) => 6 + ((10 - v) / 9) * (H - PAD_B - 6);

  const path = useMemo(
    () => history.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.score).toFixed(1)}`).join(' '),
    [history],
  );
  const last = history[n - 1];
  const tone = TONES[scoreTone(last.score)];

  const onMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rel = ((e.clientX - rect.left) / rect.width) * W;
    const i = Math.round(((rel - PAD_L) / (W - PAD_L - 4)) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, i)));
  };

  const h = hover != null ? history[hover] : null;

  return html`
    <div className="relative">
      <svg viewBox=${`0 0 ${W} ${H}`} className="w-full" onMouseMove=${onMove} onMouseLeave=${() => setHover(null)}
        role="img" aria-label="Score-Verlauf der letzten 30 Tage">
        <rect x=${PAD_L} y=${y(10)} width=${W - PAD_L - 4} height=${y(7) - y(10)} fill="#10b981" fillOpacity="0.06" />
        <rect x=${PAD_L} y=${y(7)} width=${W - PAD_L - 4} height=${y(4) - y(7)} fill="#f59e0b" fillOpacity="0.06" />
        <rect x=${PAD_L} y=${y(4)} width=${W - PAD_L - 4} height=${y(1) - y(4)} fill="#f43f5e" fillOpacity="0.06" />
        ${[1, 4, 7, 10].map((v) => html`
          <g key=${v}>
            <line x1=${PAD_L} x2=${W - 4} y1=${y(v)} y2=${y(v)} className="stroke-slate-200 dark:stroke-slate-800" strokeDasharray="3 4" />
            <text x="4" y=${y(v) + 4} className="fill-slate-400 dark:fill-slate-500" style=${{ font: '500 10px Inter' }}>${v}</text>
          </g>`)}
        <path d=${path} fill="none" stroke=${tone.hex} strokeWidth="2.25" strokeLinejoin="round" />
        <circle cx=${x(n - 1)} cy=${y(last.score)} r="4" fill=${tone.hex} />
        <circle cx=${x(n - 1)} cy=${y(last.score)} r="9" fill=${tone.hex} fillOpacity="0.2">
          <animate attributeName="r" values="5;11;5" dur="2s" repeatCount="indefinite" />
        </circle>
        <text x=${PAD_L} y=${H - 3} className="fill-slate-400 dark:fill-slate-500" style=${{ font: '500 10px Inter' }}>${dayLabel(history[0].date)}</text>
        <text x=${W - 4} y=${H - 3} textAnchor="end" className="fill-slate-400 dark:fill-slate-500" style=${{ font: '500 10px Inter' }}>${dayLabel(last.date)}</text>
        ${h && html`
          <line x1=${x(hover)} x2=${x(hover)} y1="4" y2=${H - PAD_B} className="stroke-slate-400 dark:stroke-slate-500" />
          <circle cx=${x(hover)} cy=${y(h.score)} r="4" fill=${TONES[scoreTone(h.score)].hex} className="stroke-white dark:stroke-slate-900" strokeWidth="2" />`}
      </svg>
      ${h && html`
        <div className="pointer-events-none absolute top-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-800"
          style=${{ left: `${(x(hover) / W) * 100}%`, transform: `translateX(${hover > n / 2 ? '-110%' : '10%'})` }}>
          <div className="text-slate-500 dark:text-slate-400">${new Date(h.date).toLocaleDateString('de-DE', { day: '2-digit', month: 'short' })}</div>
          <div className=${'font-mono font-bold ' + TONES[scoreTone(h.score)].text}>${h.score.toFixed(1).replace('.', ',')}</div>
        </div>`}
    </div>
  `;
}
