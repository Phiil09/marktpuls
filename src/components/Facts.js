import { html } from '../lib/html.js';
import { FACTS, SOURCES } from '../data/facts.js';
import { SectionTitle } from './Card.js';

/** Was Studien über diese Anlageklasse herausgefunden haben */
export function Facts({ marketId }) {
  return html`
    <section>
      <${SectionTitle} icon="Info" title="Was die Forschung zeigt" subtitle="Ergebnisse aus Studien, jeweils mit Quelle zum Nachlesen." />
      <ul className="glass divide-y divide-slate-200 rounded-2xl px-5 dark:divide-white/10">
        ${FACTS[marketId].map(([title, text, src]) => html`
          <li key=${title} className="py-4">
            <h3 className="font-semibold">${title}</h3>
            <p className="mt-1 max-w-3xl text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">${text}</p>
            <a href=${SOURCES[src][1]} target="_blank" rel="noopener noreferrer" className="tap mt-1 inline-block text-sm text-indigo-600 hover:underline dark:text-indigo-400">${SOURCES[src][0]}</a>
          </li>`)}
      </ul>
    </section>`;
}
