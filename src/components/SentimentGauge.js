import { useEffect, useRef, useState } from 'react';
import { html } from '../lib/html.js';
import { TONES, scoreTone, moodLabel } from '../lib/score.js';

// Geometrie des Halbkreises
const CX = 150, CY = 150, R = 118;
const valueToAngle = (v) => 180 - ((v - 1) / 9) * 180; // 1 → links, 10 → rechts
const polar = (v, r = R) => {
  const a = (valueToAngle(v) * Math.PI) / 180;
  return [CX + r * Math.cos(a), CY - r * Math.sin(a)];
};
const arc = (from, to, r = R) => {
  const [x1, y1] = polar(from, r);
  const [x2, y2] = polar(to, r);
  return `M${x1.toFixed(2)},${y1.toFixed(2)} A${r},${r} 0 0 1 ${x2.toFixed(2)},${y2.toFixed(2)}`;
};
const ARC_LEN = Math.PI * R;

/** Zählt eine Zahl weich hoch/runter */
function useAnimatedNumber(target, duration = 900) {
  const [value, setValue] = useState(target);
  const fromRef = useRef(target);
  useEffect(() => {
    const from = fromRef.current;
    if (from === target) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { setValue(target); fromRef.current = target; return; }
    let raf;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const v = from + (target - from) * eased;
      setValue(v);
      fromRef.current = v;
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return value;
}

/**
 * Tacho-Anzeige für den Markt-Score (1–10).
 * size="lg" fürs Barometer, size="sm" für den Simulator.
 */
export function SentimentGauge({ score, size = 'lg', ghostScore = null }) {
  const shown = useAnimatedNumber(score);
  const tone = TONES[scoreTone(score)];
  const progress = (score - 1) / 9;
  const needleDeg = -90 + progress * 180;
  const big = size === 'lg';

  return html`
    <div className=${'relative mx-auto w-full ' + (big ? 'max-w-[360px]' : 'max-w-[230px]')}>
      <svg viewBox="0 0 300 172" className="w-full overflow-visible" role="img"
        aria-label=${`Markt-Score ${score.toFixed(1)} von 10: ${moodLabel(score)}`}>
        <defs>
          <filter id=${'glow-' + size} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="4" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>

        <!-- Hintergrund-Zonen: rot / gelb / grün -->
        <path d=${arc(1, 3.95)} stroke="#f43f5e" strokeOpacity="0.18" strokeWidth="20" fill="none" strokeLinecap="butt" />
        <path d=${arc(4.05, 6.95)} stroke="#f59e0b" strokeOpacity="0.18" strokeWidth="20" fill="none" />
        <path d=${arc(7.05, 10)} stroke="#10b981" strokeOpacity="0.18" strokeWidth="20" fill="none" />

        <!-- Fortschritt -->
        <path d=${arc(1, 10)} stroke=${tone.hex} strokeWidth="20" fill="none" className="gauge-arc"
          strokeDasharray=${ARC_LEN} strokeDashoffset=${ARC_LEN * (1 - progress)}
          filter=${big ? `url(#glow-${size})` : undefined} />

        <!-- Skala 1–10 -->
        ${Array.from({ length: 10 }, (_, i) => {
          const v = i + 1;
          const [x1, y1] = polar(v, R - 16);
          const [x2, y2] = polar(v, R - 22);
          const [tx, ty] = polar(v, R - 36);
          return html`<g key=${v}>
            <line x1=${x1} y1=${y1} x2=${x2} y2=${y2} className="stroke-slate-400 dark:stroke-slate-600" strokeWidth="2" strokeLinecap="round" />
            ${big && html`<text x=${tx} y=${ty + 4} textAnchor="middle"
              className="fill-slate-400 dark:fill-slate-500" style=${{ font: '600 11px Inter, sans-serif' }}>${v}</text>`}
          </g>`;
        })}

        <!-- Szenario-Marker (Simulator: ursprünglicher Wert) -->
        ${ghostScore != null && (() => {
          const [gx, gy] = polar(ghostScore, R + 15);
          const [hx, hy] = polar(ghostScore, R - 12);
          return html`<line x1=${gx} y1=${gy} x2=${hx} y2=${hy} className="stroke-slate-500 dark:stroke-slate-300" strokeWidth="2.5" strokeDasharray="3 3" />`;
        })()}

        <!-- Nadel -->
        <g className="gauge-needle" style=${{ transform: `rotate(${needleDeg}deg)`, transformOrigin: `${CX}px ${CY}px` }}>
          <path d=${`M${CX - 5},${CY} L${CX},${CY - R + 26} L${CX + 5},${CY} Z`} className="fill-slate-800 dark:fill-slate-100" />
        </g>
        <circle cx=${CX} cy=${CY} r="11" className="fill-slate-800 dark:fill-slate-100" />
        <circle cx=${CX} cy=${CY} r="4.5" fill=${tone.hex} />
      </svg>

      <div className=${'text-center ' + (big ? 'mt-3' : 'mt-1')}>
        <div className=${'font-mono font-bold tabular leading-none ' + tone.text + (big ? ' text-5xl sm:text-6xl' : ' text-3xl')}>
          ${shown.toFixed(1).replace('.', ',')}<span className=${'font-sans text-slate-400 ' + (big ? 'text-xl' : 'text-sm')}>/10</span>
        </div>
      </div>
    </div>
  `;
}
