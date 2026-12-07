import { html } from '../lib/html.js';
import { Icon } from './Icon.js';

/** Basis-Karte im Dashboard-Look */
export function Card({ children, className = '', as = 'section' }) {
  return html`<${as}
    className=${'glass rounded-2xl ' + className}
  >${children}<//>`;
}

/** Abschnittsüberschrift mit Icon */
export function SectionTitle({ icon, title, subtitle, right }) {
  return html`
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          <${Icon} name=${icon} size=${16} />
        </div>
        <div>
          <h2 className="text-base font-semibold tracking-tight">${title}</h2>
          ${subtitle && html`<p className="text-sm text-slate-500 dark:text-slate-400">${subtitle}</p>`}
        </div>
      </div>
      ${right}
    </div>
  `;
}
