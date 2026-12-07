import { useMemo, useState } from 'react';
import { html } from '../lib/html.js';
import { timeAgo, formatSigned } from '../lib/format.js';
import { Card, SectionTitle } from './Card.js';
import { Icon } from './Icon.js';

export const IMPACTS = {
  positive: { label: 'Positiver Einfluss', icon: 'TrendingUp', cls: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/30 dark:text-emerald-300' },
  negative: { label: 'Negativer Einfluss', icon: 'TrendingDown', cls: 'bg-rose-500/10 text-rose-700 border-rose-500/30 dark:text-rose-300' },
  'longterm-risk': { label: 'Langfristiges Risiko', icon: 'ShieldAlert', cls: 'bg-violet-500/10 text-violet-700 border-violet-500/30 dark:text-violet-300' },
  'longterm-chance': { label: 'Langfristige Chance', icon: 'Sparkles', cls: 'bg-sky-500/10 text-sky-700 border-sky-500/30 dark:text-sky-300' },
  neutral: { label: 'Neutral / Beobachten', icon: 'Minus', cls: 'bg-amber-500/10 text-amber-700 border-amber-500/30 dark:text-amber-300' },
};

const FILTERS = [
  { id: 'all', label: 'Alle' },
  { id: 'positive', label: 'Positiv' },
  { id: 'negative', label: 'Negativ' },
  { id: 'longterm', label: 'Langfristig' },
];

/** „Market Mover“-Feed mit Impact-Tag und Begründung je Nachricht */
export function NewsFeed({ news, isLiveNews }) {
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('impact');

  const items = useMemo(() => {
    let list = news.filter((n) =>
      filter === 'all' ? true : filter === 'longterm' ? n.impact.startsWith('longterm') : n.impact === filter,
    );
    list = [...list].sort((a, b) =>
      sort === 'impact'
        ? Math.abs(b.scoreEffect) - Math.abs(a.scoreEffect)
        : new Date(b.publishedAt) - new Date(a.publishedAt),
    );
    return list;
  }, [news, filter, sort]);

  return html`
    <section>
      <${SectionTitle} icon="Newspaper" title="Market Mover"
        subtitle="Nachrichten, die den Markt gerade bewegen – oder ihn strukturell verändern."
        right=${html`
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-800 dark:bg-slate-900" role="tablist" aria-label="News filtern">
              ${FILTERS.map((f) => html`
                <button key=${f.id} type="button" role="tab" aria-selected=${filter === f.id} onClick=${() => setFilter(f.id)}
                  className=${'rounded-md px-2.5 py-1 text-xs font-medium transition ' + (filter === f.id
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white')}>${f.label}</button>`)}
            </div>
            <select value=${sort} onChange=${(e) => setSort(e.target.value)} aria-label="Sortierung"
              className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
              <option value="impact">Nach Einfluss</option>
              <option value="time">Neueste zuerst</option>
            </select>
          </div>`} />

      <div className="grid gap-3 lg:grid-cols-2">
        ${items.map((n) => html`<${NewsCard} key=${n.id} item=${n} />`)}
        ${!items.length && html`<p className="text-sm text-slate-500">Keine Nachrichten in dieser Kategorie.</p>`}
      </div>
      ${!isLiveNews && html`<p className="mt-3 text-xs text-slate-500 dark:text-slate-500">
        Demo-Nachrichten zur Veranschaulichung. Live-Schlagzeilen lassen sich über NewsAPI o. Ä. anbinden (siehe README).</p>`}
    </section>
  `;
}

function NewsCard({ item }) {
  const [open, setOpen] = useState(false);
  const impact = IMPACTS[item.impact] ?? IMPACTS.neutral;
  const effectCls = item.scoreEffect > 0 ? 'text-emerald-600 dark:text-emerald-400'
    : item.scoreEffect < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500';

  return html`
    <${Card} as="article" className="flex flex-col p-4 transition hover:border-slate-300 dark:hover:border-slate-700">
      <div className="flex flex-wrap items-center gap-2">
        <span className=${'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold ' + impact.cls}>
          <${Icon} name=${impact.icon} size=${12} /> ${impact.label}
        </span>
        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          <${Icon} name=${item.icon || 'Newspaper'} size=${12} /> ${item.category}
        </span>
        <span className="text-xs text-slate-500 dark:text-slate-400">${item.horizon}</span>
        <span className=${'ml-auto font-mono text-xs font-bold ' + effectCls} title="Geschätzter Einfluss auf den Markt-Score">
          ${formatSigned(item.scoreEffect)} Score
        </span>
      </div>

      <h3 className="mt-3 text-[15px] font-semibold leading-snug">
        ${item.url ? html`<a href=${item.url} target="_blank" rel="noopener noreferrer" className="hover:underline">${item.title}</a>` : item.title}
      </h3>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">${item.summary}</p>

      ${item.why && html`
        <div className="mt-3 rounded-lg border-l-2 border-indigo-400 bg-slate-50 px-3 py-2 dark:bg-slate-950/50">
          <button type="button" onClick=${() => setOpen((o) => !o)} aria-expanded=${open}
            className="flex w-full items-center justify-between gap-2 text-left text-xs font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-300">
            <span className="inline-flex items-center gap-1.5"><${Icon} name="Info" size=${13} /> Warum bewegt das den Markt?</span>
            <${Icon} name="ChevronDown" size=${14} className=${'transition-transform ' + (open ? 'rotate-180' : '')} />
          </button>
          <p className=${'text-[13px] leading-relaxed text-slate-700 dark:text-slate-300 ' + (open ? 'mt-1.5' : 'mt-1 line-clamp-2')}>${item.why}</p>
        </div>`}

      <div className="mt-3 flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
        <span className="font-medium">${item.source}</span>
        <span className="inline-flex items-center gap-1"><${Icon} name="Clock" size=${12} /> ${timeAgo(item.publishedAt)}</span>
        ${item.tags && html`<span className="ml-auto hidden gap-1 sm:flex">
          ${item.tags.slice(0, 3).map((t) => html`<span key=${t} className="text-slate-400 dark:text-slate-500">#${t}</span>`)}</span>`}
      </div>
    <//>
  `;
}
