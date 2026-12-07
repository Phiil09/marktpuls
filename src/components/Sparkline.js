import { useMemo } from 'react';
import { html } from '../lib/html.js';

/** Mini-Kursverlauf als SVG */
export function Sparkline({ data, color = '#10b981', width = 120, height = 36, fill = true }) {
  const { line, area } = useMemo(() => {
    if (!data || data.length < 2) return { line: '', area: '' };
    const min = Math.min(...data);
    const max = Math.max(...data);
    const span = max - min || 1;
    const pts = data.map((v, i) => [
      (i / (data.length - 1)) * width,
      height - 2 - ((v - min) / span) * (height - 4),
    ]);
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
    return { line, area: `${line} L${width},${height} L0,${height} Z` };
  }, [data, width, height]);

  const id = useMemo(() => 'sg' + Math.random().toString(36).slice(2, 8), []);

  return html`
    <svg viewBox=${`0 0 ${width} ${height}`} width="100%" height=${height} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id=${id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor=${color} stopOpacity="0.28" />
          <stop offset="100%" stopColor=${color} stopOpacity="0" />
        </linearGradient>
      </defs>
      ${fill && html`<path d=${area} fill=${`url(#${id})`} />`}
      <path d=${line} fill="none" stroke=${color} strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  `;
}
