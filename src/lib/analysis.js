// =====================================================================
//  Analyse: Statistik aus dem Kursverlauf + Einschätzung je Haltedauer
// =====================================================================
import { KINDS, HORIZONS, kindOf, forecast, verdictFor, drawdowns } from './forecast.js';

const DAY = 86400000;
const mean = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1);
const std = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };

/** Wert am (oder vor dem) Datum */
function valueAt(series, date) {
  let lo = 0, hi = series.length - 1, ans = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (series[mid].t <= date) { ans = mid; lo = mid + 1; } else hi = mid - 1;
  }
  return series[ans].v;
}

export function sma(values, n) {
  if (values.length < n) n = values.length;
  return mean(values.slice(-n));
}

export function rsi(values, n = 14) {
  if (values.length < n + 1) return 50;
  let gain = 0, loss = 0;
  for (let i = values.length - n; i < values.length; i++) {
    const d = values[i] - values[i - 1];
    if (d > 0) gain += d; else loss -= d;
  }
  if (loss === 0) return gain === 0 ? 50 : 100;
  const rs = gain / n / (loss / n);
  return 100 - 100 / (1 + rs);
}

/** Gleitender Durchschnitt als Reihe (für die Chart-Linien) */
export function smaSeries(series, n) {
  const out = [];
  let sum = 0;
  for (let i = 0; i < series.length; i++) {
    sum += series[i].v;
    if (i >= n) sum -= series[i - n].v;
    if (i >= n - 1) out.push({ t: series[i].t, v: sum / n });
  }
  return out;
}

/** Monatsrenditen der letzten 12 Monate */
export function monthlyReturns(series) {
  const byMonth = new Map();
  for (const p of series) {
    const d = new Date(p.t);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (!byMonth.has(key)) byMonth.set(key, { first: p.v, last: p.v, key, date: d });
    byMonth.get(key).last = p.v;
  }
  const months = [...byMonth.values()];
  return months.map((m, i) => {
    const base = i > 0 ? months[i - 1].last : m.first;
    return { key: m.key, label: m.date.toLocaleDateString('de-DE', { month: 'short' }), ret: ((m.last - base) / base) * 100 };
  }).slice(-12);
}

// ---------------------------------------------------------------------
//  Statistik
// ---------------------------------------------------------------------
export function computeStats(asset) {
  const s = asset.series;
  const values = s.map((p) => p.v);
  const last = values[values.length - 1];
  const prev = values[values.length - 2] ?? last;
  const lastT = s[s.length - 1].t;
  const ret = (days) => {
    const from = valueAt(s, lastT - days * DAY);
    return ((last - from) / from) * 100;
  };
  const yearStart = new Date(new Date(lastT).getFullYear(), 0, 1).getTime();
  const ytdBase = s[0].t <= yearStart ? valueAt(s, yearStart) : values[0];

  // Volatilität (annualisiert) aus täglichen Log-Renditen
  const rets = [];
  for (let i = 1; i < values.length; i++) rets.push(Math.log(values[i] / values[i - 1]));
  const periodsPerYear = asset.type === 'crypto' ? 365 : 252;
  const vol = std(rets) * Math.sqrt(periodsPerYear) * 100;
  const vol30 = std(rets.slice(-30)) * Math.sqrt(periodsPerYear) * 100;

  // Max. Drawdown
  let peak = values[0], mdd = 0;
  for (const v of values) { peak = Math.max(peak, v); mdd = Math.min(mdd, (v - peak) / peak); }

  const high = Math.max(...values), low = Math.min(...values);
  const sma50 = sma(values, 50), sma200 = sma(values, 200);
  const r1y = ret(365);

  return {
    last, prev,
    change1d: ((last - prev) / prev) * 100,
    r1w: ret(7), r1m: ret(30), r3m: ret(91), r6m: ret(182), r1y,
    ytd: ((last - ytdBase) / ytdBase) * 100,
    high, low,
    fromHigh: ((last - high) / high) * 100,
    fromLow: ((last - low) / low) * 100,
    rangePos: high === low ? 50 : ((last - low) / (high - low)) * 100,
    vol, vol30, maxDrawdown: mdd * 100,
    sharpe: vol > 0 ? (r1y - 3) / vol : 0, // vereinfachte Sharpe-Ratio (3 % risikofreier Zins)
    rsi: rsi(values),
    sma50, sma200,
    aboveSma50: last > sma50, aboveSma200: last > sma200,
    goldenCross: sma50 > sma200,
    upDays: (rets.filter((r) => r > 0).length / (rets.length || 1)) * 100,
    riskClass: vol < 10 ? 1 : vol < 15 ? 2 : vol < 25 ? 3 : vol < 40 ? 4 : vol < 70 ? 5 : 6,
    points: values.length,
  };
}

export const RISK_LABELS = ['', 'Sehr gering', 'Gering', 'Mittel', 'Erhöht', 'Hoch', 'Sehr hoch'];

// ---------------------------------------------------------------------
//  MarktPuls-Einschätzung (Modell: lib/forecast.js)
// ---------------------------------------------------------------------
const pc = (x, d = 0) => (x * 100).toFixed(d).replace('.', ',');

/** Einschätzung für jede Haltedauer: { kind, by: { 1: {...}, 3: {...}, … } } */
export function computeSignal(asset, st) {
  const kind = kindOf(asset);
  const by = {};
  for (const h of HORIZONS) {
    const f = forecast(kind, st.vol / 100, h);
    by[h] = { ...f, score: f.p == null ? null : Math.round(f.p * 100), verdict: verdictFor(kind, f.p, h) };
  }
  return { kind, by, dd: drawdowns(by[10].sigma) };
}

const PRO = {
  broad: ['Hunderte bis Tausende Firmen: Einzelne Pleiten fallen kaum ins Gewicht.', 'US-Aktien seit 1926: Rund 95 % aller 10-Jahres-Zeiträume endeten im Plus.'],
  bond: ['Schwankt deutlich weniger als Aktien.', 'Regelmäßige Zinsen, gut als ruhiger Gegenpol.'],
  bondlong: ['Regelmäßige Zinsen von einem sicheren Schuldner.'],
  sector: ['Mehr Streuung als eine einzelne Aktie.'],
  stock: ['Einzelne Gewinner können den Markt weit schlagen.'],
  gold: ['Läuft oft unabhängig von Aktien und kann ein Depot beruhigen.', 'Seit 1900 im Schnitt 1,3 % pro Jahr über der Inflation.'],
  silver: ['Kann in Boomphasen stärker steigen als Gold.'],
  oil: ['Kann bei Energiekrisen steigen, wenn vieles andere fällt.'],
  crypto: ['Bitcoin ist seit 2010 extrem gestiegen, Ethereum seit 2015.'],
  altcoin: ['Hohe Gewinne sind möglich.'],
  leveraged: ['Verstärkt Gewinne an einzelnen Tagen.'],
};
const CON = {
  broad: ['Fällt in Krisen trotzdem kräftig: Der US-Markt verlor schon über 50 %.', 'Keine Garantie: Japans Nikkei brauchte rund 34 Jahre bis zu seinem alten Hoch.'],
  bond: ['Die Inflation kann den Gewinn auffressen.', 'Steigende Zinsen drücken den Kurs.'],
  bondlong: ['Reagiert stark auf Zinsen und kann schwanken wie Aktien.'],
  sector: ['Klumpenrisiko: Alles hängt an einem Land, einer Branche oder einem Trend.', 'Themen sind oft schon teuer, wenn es den ETF dazu gibt.'],
  stock: ['58 % der US-Aktien schlugen von 1926 bis 2016 nicht einmal sichere Staatspapiere.', 'Ein Totalverlust ist möglich.'],
  gold: ['Zahlt keine Zinsen und keine Dividende.', 'Unzuverlässiger Inflationsschutz: In 13 von 28 Jahren mit hoher Inflation fiel Gold.'],
  silver: ['Schwankt viel stärker als Gold und hängt an der Industrie.', 'Kein verlässlicher sicherer Hafen.'],
  oil: ['Öl-ETFs verlieren oft Geld beim Wechsel der Terminkontrakte.', 'Kein laufender Ertrag.'],
  crypto: ['Bitcoin und Ethereum fielen schon mehrfach um mehr als 75 %.', 'Fiel zuletzt oft gleichzeitig mit Aktien und schützt dann nicht.', 'Laut Schätzung der BIZ haben rund drei Viertel der App-Nutzer mit Bitcoin Geld verloren (Daten bis 2022).', 'Kein Gewinn und kein Zins, an dem sich ein fairer Preis messen lässt.'],
  altcoin: ['Viele Coins verschwinden wieder, ein Totalverlust ist realistisch.', 'Noch riskanter als Bitcoin.'],
  leveraged: ['Verliert durch das tägliche Zurücksetzen auch in Seitwärtsphasen.', 'Nur für Profis und wenige Tage gedacht.'],
};
const ADVICE = {
  buy: 'Am besten regelmäßig per Sparplan und liegen lassen. Nur Geld nehmen, das du so lange nicht brauchst.',
  hold: 'Wenn überhaupt, dann als kleiner Teil neben einer breiten Basis.',
  avoid: 'Für diese Haltedauer passt es nicht. Bei breit gestreuten Anlagen steigen die Chancen mit der Zeit.',
};

/** Texte zur Einschätzung für eine Haltedauer */
export function explain(asset, st, sig, years) {
  const s = sig.by[years], k = KINDS[sig.kind];
  const pros = [...PRO[sig.kind]], cons = [...CON[sig.kind]];
  if (years < k.min) cons.unshift(`${years === 1 ? 'Ein Jahr ist' : years + ' Jahre sind'} zu kurz: Nach einem Rückgang fehlt die Zeit zur Erholung.`);
  let why;
  if (s.p == null) why = k.never ? 'Dafür gibt es keine belastbaren Langzeitdaten. Das Risiko ist sehr hoch.' : 'Die Geschichte ist zu kurz für eine seriöse Wahrscheinlichkeit. Deshalb nennt MarktPuls hier keine Zahl.';
  else if (s.verdict === 'buy') why = `Breit gestreut und lange genug: Das Modell sieht ${pc(s.p)} % Chance auf ein Plus.`;
  else if (years < k.min) why = 'Die Haltedauer ist zu kurz für diese Schwankungen. Ein Rückgang kurz vor dem Verkauf wäre kaum aufzuholen.';
  else if (s.verdict === 'hold') why = k.core ? `${pc(s.p)} % Chance auf ein Plus, aber für ein klares Ja ist die Zeit zu knapp.` : `${pc(s.p)} % Chance auf ein Plus, aber zu wenig gestreut für eine Basis.`;
  else why = `${pc(s.p)} % Chance auf ein Plus: Die Schwankung ist zu hoch.`;
  const longerWorse = s.p != null && sig.by[15].p <= sig.by[1].p;
  if (longerWorse) cons.unshift('Längeres Warten hilft hier laut Modell nicht: Die starken Schwankungen zehren die Rendite auf.');
  return { why, pros, cons, advice: k.never ? 'Als Geldanlage nicht geeignet. Wenn doch, dann nur mit Geld, das du komplett verlieren kannst.' : longerWorse && HORIZONS.every((h) => sig.by[h].verdict === 'avoid') ? 'Laut Modell passt es für keine Haltedauer. Breite Streuung hilft mehr als langes Warten.' : ADVICE[s.verdict] + (s.verdict === 'hold' && sig.kind === 'stock' ? ' Verbreitete Faustregel: höchstens 5 bis 10 % des Depots in eine einzelne Aktie.' : '') };
}

export const VERDICTS = {
  buy: {
    answer: 'Ja', title: 'Als Basis geeignet',
    text: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-500', soft: 'bg-emerald-500/10', border: 'border-emerald-500/30', hex: '#10b981',
  },
  hold: {
    answer: 'Nur wenig', title: 'Höchstens als Beimischung',
    text: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-500', soft: 'bg-amber-500/10', border: 'border-amber-500/30', hex: '#f59e0b',
  },
  avoid: {
    answer: 'Nein', title: 'Dafür nicht geeignet',
    text: 'text-rose-600 dark:text-rose-400', bg: 'bg-rose-500', soft: 'bg-rose-500/10', border: 'border-rose-500/30', hex: '#f43f5e',
  },
};
