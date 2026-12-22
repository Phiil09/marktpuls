import { html } from '../lib/html.js';
import { EVIDENCE } from '../data/evidence.js';
import { SOURCES } from '../data/facts.js';
import { KINDS } from '../lib/forecast.js';

const pc = (x) => (x == null ? '–' : `${(x * 100).toFixed(0)} %`);
const H2 = ({ children }) => html`<h2 className="text-xl font-bold tracking-tight">${children}</h2>`;
const P = ({ children }) => html`<p className="mt-2 max-w-2xl leading-relaxed text-slate-600 dark:text-slate-300">${children}</p>`;
const TH = 'px-3 py-2.5 text-right font-semibold first:text-left';
const TD = 'px-3 py-2.5 text-right font-mono tabular first:text-left first:font-sans';
const Table = ({ head, rows }) => html`
  <div className="glass mt-4 max-w-3xl overflow-x-auto rounded-2xl"><table className="w-full text-sm">
    <thead><tr className="border-b border-slate-200 text-slate-500 dark:border-white/10 dark:text-slate-400">${head.map((h) => html`<th key=${h} className=${TH}>${h}</th>`)}</tr></thead>
    <tbody>${rows.map((r, i) => html`<tr key=${i} className="border-b border-slate-100 last:border-0 dark:border-white/5">${r.map((c, j) => html`<td key=${j} className=${TD}>${c}</td>`)}</tr>`)}</tbody>
  </table></div>`;

const years = (h) => (h === 1 ? '1 Jahr' : `${h} Jahre`);
const cal = (kind, period) => EVIDENCE.calibration.filter((x) => x.kind === kind && x.period === period);

/** Balken: vorhergesagte gegen tatsächliche Chance */
function CalibrationBars({ rows }) {
  return html`
    <div className="glass mt-4 max-w-3xl space-y-4 rounded-2xl p-5" data-testid="calibration">
      ${rows.map((r) => html`
        <div key=${r.h} className="grid grid-cols-[4.5rem_1fr] items-center gap-3">
          <div className="text-sm font-semibold">${years(r.h)}</div>
          <div className="space-y-1">
            ${[['Modell sagte', r.said, 'bg-slate-400 dark:bg-slate-500'], ['Tatsächlich', r.was, 'bg-indigo-500']].map(([l, v, c]) => html`
              <div key=${l} className="flex items-center gap-2">
                <div className="h-3 flex-1 rounded-sm bg-slate-200 dark:bg-white/10"><div className=${'h-full rounded-sm ' + c} style=${{ width: `${v * 100}%` }} /></div>
                <span className="w-32 shrink-0 text-xs text-slate-600 dark:text-slate-300">${l} <b className="font-mono">${pc(v)}</b></span>
              </div>`)}
          </div>
        </div>`)}
    </div>`;
}

export function Methodik() {
  const dd = EVIDENCE.dd.find((x) => x.kind === 'sector' && x.period === '1980–2026');
  return html`
    <article className="fade-in space-y-12">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Wie gut trifft MarktPuls?</h1>
        <${P}>Niemand kann Kurse sicher vorhersagen, auch diese App nicht. Prüfen lässt sich aber, ob ihre Prozentzahlen stimmen. Hier steht das Ergebnis.<//>
      </header>

      <section>
        <${H2}>Der Test: breiter Aktienmarkt, 1980 bis 2026<//>
        <${P}>Für jeden Monat haben wir gefragt, was das Modell gesagt hätte, und dann nachgesehen, was wirklich passiert ist. Es kannte dabei nur Kurse bis zu diesem Tag.<//>
        <${CalibrationBars} rows=${cal('broad', '1980–2026')} />
        <${P}>Das Modell war durchgehend zu vorsichtig. Das ist Absicht: Der US-Markt lief in dieser Zeit ungewöhnlich gut, und darauf soll sich niemand verlassen.<//>
      </section>

      <section>
        <${H2}>Wie oft war ein „Ja“ richtig?<//>
        <${P}>Richtig heißt: Nach der gewählten Zeit stand ein Plus, vor Inflation und Kosten. Ein „Ja“ gibt es nur für breit gestreute ETFs und Anleihen. Anleihen konnten wir nicht über so lange Zeit testen.<//>
        <${Table} head=${['Haltedauer', '1927 bis 1979', '1980 bis 2026']}
          rows=${[5, 10, 15].map((h) => [years(h), ...['1927–1979', '1980–2026'].map((p) => pc(cal('broad', p).find((x) => x.h === h).buyHit))])} />
        <${P}>Die Zeiträume überlappen sich. Es sind also viel weniger unabhängige Fälle, als es klingt: In 100 Jahren gibt es nur zehn getrennte Jahrzehnte.<//>
      </section>

      <section>
        <${H2}>Warum wir das alte Kaufsignal abgeschafft haben<//>
        <${P}>Bis Dezember 2026 beruhte die Antwort auf Trend, Schwung und RSI. Im Test an 49 Branchen und dem US-Markt war das wertlos. Seit 2000 liefen Werte mit „Nein“ danach sogar besser.<//>
        <${Table} head=${['Altes Signal', 'Rendite in den 12 Monaten danach']} rows=${[['Ja', '+8,3 %'], ['Abwarten', '+10,2 %'], ['Nein', '+15,4 %']]} />
        <${P}>Durchschnitt seit 2000, abzüglich des sicheren Zinses. Das passt zur Forschung: Viele Handelsregeln bringen deutlich weniger, wenn man sie an neuen Daten prüft oder sobald sie bekannt sind.<//>
      </section>

      <section>
        <${H2}>Risiko lässt sich vorhersagen<//>
        <${P}>Was ruhig war, bleibt meist ruhig. Was wild war, bleibt meist wild. Die Tabelle teilt die Branchen seit 1980 nach ihrer Schwankung in fünf Gruppen.<//>
        <${Table} head=${['Gruppe', 'Schwankung vorher', 'Schwankung danach', 'Größtes Minus danach']}
          rows=${EVIDENCE.risk.map((r) => [['Sehr ruhig', 'Ruhig', 'Mittel', 'Unruhig', 'Sehr unruhig'][r.q - 1], pc(r.vol), pc(r.next), '−' + pc(r.dd)])} />
        <${P}>Schlimmer als das angezeigte „schlechte Jahr“ kam es im Test in ${pc(dd.over90)} der Fälle.<//>
      </section>

      <section>
        <${H2}>So rechnet das Modell<//>
        <${P}>Jede Anlageklasse bekommt eine feste, vorsichtige Annahme für die Rendite. Der letzte Kurstrend spielt keine Rolle. Die Schwankung kommt aus den echten Kursen und wird zum typischen Wert der Klasse gezogen. Daraus folgt die Chance auf ein Plus.<//>
        <${Table} head=${['Anlageklasse', 'Rendite pro Jahr', 'Typische Schwankung']}
          rows=${Object.values(KINDS).map((k) => [k.label, k.unknown ? 'keine Annahme' : `${(k.mu * 100).toFixed(1).replace('.', ',')} %`, k.unknown ? '–' : pc(k.base)])} />
      </section>

      <section>
        <${H2}>Wo die Grenzen liegen<//>
        <ul className="mt-2 max-w-2xl list-disc space-y-2 pl-5 leading-relaxed text-slate-600 dark:text-slate-300">
          <li>Getestet sind der US-Markt und seine Branchen. In anderen Ländern lief es teils viel schlechter, etwa in Japan nach 1989.</li>
          <li>Einzelaktien, Gold, Silber, Öl und Anleihen beruhen auf Annahmen aus Studien. Für sie gibt es hier keinen eigenen Langzeittest.</li>
          <li>Bei Krypto nennen wir keine Chance, weil die Geschichte zu kurz ist.</li>
          <li>Wir haben mehrere Renditeannahmen verglichen (6,5, 8 und 10 %) und 8 % genommen. 10 % hätte besser zur Vergangenheit gepasst.</li>
          <li>Steuern, Gebühren, Inflation und der Dollarkurs sind nicht enthalten.</li>
          <li>Kurse und Charts zeigen nur den Preis. Ausgezahlte Dividenden und Zinsen fehlen, deshalb sehen Anleihen-ETFs dort schwächer aus, als sie waren.</li>
          <li>MarktPuls kennt deine Lage nicht. Zuerst zählen Notgroschen und Schulden, dann das Anlegen.</li>
        </ul>
      </section>

      <section>
        <${H2}>Quellen<//>
        <ul className="mt-3 max-w-3xl space-y-2 text-sm">
          ${Object.values(SOURCES).map(([t, u]) => html`<li key=${u}><a href=${u} target="_blank" rel="noopener noreferrer" className="tap text-indigo-600 hover:underline dark:text-indigo-400">${t}</a></li>`)}
        </ul>
        <${P}>Beide Tests, vom neuen Modell und vom alten Signal, lassen sich nachrechnen. Der Code liegt auf <a className="text-indigo-600 hover:underline dark:text-indigo-400" href="https://github.com/Phiil09/marktpuls/tree/main/scripts/backtest" target="_blank" rel="noopener noreferrer">GitHub</a>.<//>
      </section>
    </article>`;
}
