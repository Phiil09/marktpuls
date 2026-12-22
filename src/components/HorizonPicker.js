import { html } from '../lib/html.js';
import { HORIZONS } from '../lib/forecast.js';
import { useHorizon } from '../hooks/useHorizon.js';

/** Auswahl der Haltedauer – ändert die Einschätzung überall */
export function HorizonPicker({ className = '' }) {
  const [years, setYears] = useHorizon();
  return html`
    <div className=${className} role="group" aria-label="Haltedauer">
      <div className="grid grid-cols-5 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-white/5">
        ${HORIZONS.map((h) => html`
          <button key=${h} type="button" aria-pressed=${years === h} onClick=${() => setYears(h)}
            className=${'whitespace-nowrap rounded-lg px-2 py-1.5 text-sm font-semibold transition ' + (years === h
              ? 'bg-white text-slate-900 shadow-sm dark:bg-white/15 dark:text-white' : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white')}>${h} J.</button>`)}
      </div>
    </div>`;
}
