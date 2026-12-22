// =====================================================================
//  Marktlage je Anlageklasse – komplett aus echten Kursen berechnet.
//  Beschreibt, wo der Markt gerade steht. Sagt NICHT voraus, wohin er geht.
// =====================================================================
import { getAssets, getAsset } from './assets.js';
import { computeStats } from '../lib/analysis.js';
import { computeScore, clamp } from '../lib/score.js';

// ---------------------------------------------------------------------
//  Treiber für das Was-wäre-wenn-Gedankenspiel (frei gewählte Annahmen)
// ---------------------------------------------------------------------
const DRIVERS = {
  inflation: { id: 'inflation', label: 'Inflation', icon: 'Flame', left: 'fällt', right: 'steigt', invert: true,
    description: 'Höhere Teuerung zwingt Notenbanken zu straffer Politik und drückt Bewertungen.' },
  rates: { id: 'rates', label: 'Leitzinsen', icon: 'Landmark', left: 'Senkung', right: 'Erhöhung', invert: true,
    description: 'Teureres Geld verringert die Liquidität und macht sichere Anleihen attraktiver.' },
  tech: { id: 'tech', label: 'Tech-Durchbruch (KI)', icon: 'Cpu', left: 'Rückschlag', right: 'Durchbruch',
    description: 'Neue Produktivitätssprünge treiben Gewinnerwartungen – Rückschläge lösen Bewertungsschock aus.' },
  regulation: { id: 'regulation', label: 'Regulierung', icon: 'Scale', left: 'lockerer', right: 'strenger', invert: true,
    description: 'Strengere Regeln erhöhen Kosten und Unsicherheit, klare Regeln können aber Vertrauen schaffen.' },
  quantum: { id: 'quantum', label: 'Quanten-Bedrohung', icon: 'Atom', left: 'entschärft', right: 'akut', invert: true,
    description: 'Je näher leistungsfähige Quantencomputer rücken, desto größer das Risiko für heutige Kryptografie.' },
  geopolitics: { id: 'geopolitics', label: 'Geopolitische Spannung', icon: 'Globe', left: 'Entspannung', right: 'Eskalation', invert: true,
    description: 'Konflikte treiben Energiepreise, Unsicherheit und die Flucht in sichere Häfen.' },
};

const PRESETS = [
  { id: 'softlanding', label: 'Soft Landing', icon: 'Sparkles', values: { inflation: -45, rates: -55, geopolitics: -25 } },
  { id: 'stagflation', label: 'Stagflation', icon: 'Flame', values: { inflation: 85, rates: 50, tech: -25, geopolitics: 30 } },
  { id: 'aiboom', label: 'KI-Superzyklus', icon: 'Cpu', values: { tech: 90, regulation: -25, inflation: 10 } },
  { id: 'qday', label: 'Q-Day rückt näher', icon: 'Atom', values: { quantum: 90, regulation: 35 } },
  { id: 'pqc', label: 'Post-Quanten-Upgrade', icon: 'Lock', values: { quantum: -80, regulation: -15, tech: 30 } },
];

const withSens = (map) =>
  Object.entries(map).map(([id, sensitivity]) => ({ ...DRIVERS[id], sensitivity }));

const isEquityEtf = (a) => a.type === 'etf' && ['broad', 'sector'].includes(a.signal.kind);
const MARKETS = {
  stocks: { label: 'Aktien', icon: 'CandlestickChart', tagline: 'Einzelaktien und Aktien-ETFs', tiles: ['voo', 'urth', 'qqq', 'ewg'],
    pick: (a) => a.type === 'stock' || isEquityEtf(a),
    drivers: withSens({ inflation: -1.6, rates: -2.0, tech: 1.9, regulation: -0.8, quantum: -0.5, geopolitics: -1.5 }) },
  crypto: { label: 'Krypto', icon: 'Bitcoin', tagline: 'Bitcoin, Ethereum und weitere Coins', tiles: ['bitcoin', 'ethereum', 'solana', 'ripple'],
    pick: (a) => a.type === 'crypto',
    drivers: withSens({ inflation: -0.9, rates: -2.2, tech: 1.1, regulation: -1.8, quantum: -3.2, geopolitics: -0.7 }) },
  etfs: { label: 'ETFs & Rohstoffe', icon: 'Layers', tagline: 'Alle ETFs, Anleihen, Gold, Silber und Öl', tiles: ['vt', 'agg', 'gcf', 'slv'],
    pick: (a) => a.type === 'etf' || a.type === 'commodity',
    drivers: withSens({ inflation: -0.6, rates: -1.6, tech: 1.4, regulation: -0.5, quantum: -0.4, geopolitics: -0.6 }) },
};

const median = (v) => { const s = [...v].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const de = (n, d = 1) => Math.abs(n).toFixed(d).replace('.', ',');
const signed = (n, d = 1) => (n > 0 ? '+' : n < 0 ? '−' : '') + de(n, d);
const sub = (x, bad, good) => clamp(1 + (9 * (x - bad)) / (good - bad), 1, 10);

/** Vier Kennzahlen aus den Kursen aller Werte eines Marktes */
function kpisFrom(stats, id) {
  const wide = id === 'crypto' ? 2.5 : 1; // Krypto schwankt stärker → größere Skala
  const above = (stats.filter((s) => s.aboveSma200).length / stats.length) * 100;
  const r3 = median(stats.map((s) => s.r3m));
  const calm = median(stats.map((s) => s.vol30 / s.vol));
  const high = median(stats.map((s) => s.fromHigh));
  const n = stats.length;
  const k = (o) => ({ weight: 0.25, source: `aus ${n} Werten berechnet`, ...o });
  return [
    k({ id: 'breadth', label: 'Marktbreite', icon: 'BarChart3', valueText: `${above.toFixed(0)} %`, status: 'über dem 200-Tage-Schnitt', subScore: sub(above, 10, 90),
      explanation: 'Anteil der Werte, die über ihrem Durchschnitt der letzten 200 Tage stehen. Viele Werte darüber heißt: Der Anstieg ist breit getragen.' }),
    k({ id: 'mom', label: 'Entwicklung 3 Monate', icon: 'TrendingUp', valueText: `${signed(r3)} %`, status: 'mittlerer Wert', subScore: sub(r3, -15 * wide, 15 * wide),
      explanation: 'So hat sich der mittlere Wert in drei Monaten entwickelt. Das beschreibt die Vergangenheit und ist kein Hinweis auf die nächsten Monate.' }),
    k({ id: 'calm', label: 'Unruhe', icon: 'Waves', valueText: `${de(calm, 2)} ×`, status: calm > 1.1 ? 'unruhiger als im Jahresschnitt' : calm < 0.9 ? 'ruhiger als im Jahresschnitt' : 'normal', subScore: sub(calm, 1.7, 0.5),
      explanation: 'Schwankung der letzten 30 Handelstage im Vergleich zum ganzen Jahr. Über 1 heißt: Es geht gerade hektischer zu als sonst.' }),
    k({ id: 'high', label: 'Abstand zum Hoch', icon: 'ArrowDownRight', valueText: `${signed(high)} %`, status: 'mittlerer Wert', subScore: sub(high, -35 * wide, 0),
      explanation: 'So weit liegt der mittlere Wert unter seinem höchsten Stand der letzten 12 Monate.' }),
  ];
}

const cache = new Map();
/** Marktlage eines Marktes inkl. Verlauf der letzten 30 Tage (jeder Tag neu aus den Kursen berechnet) */
export function getMarket(id) {
  if (cache.has(id)) return cache.get(id);
  const def = MARKETS[id];
  const list = getAssets().filter(def.pick);
  const kpis = kpisFrom(list.map((a) => a.stats), id);
  const asOf = Math.max(...list.map((a) => a.asOf));
  const history = [];
  for (let d = 30; d >= 0; d--) {
    const t = asOf - d * 86400000;
    if (id !== 'crypto' && [0, 6].includes(new Date(t).getUTCDay())) continue;
    const stats = d === 0 ? list.map((a) => a.stats)
      : list.map((a) => ({ type: a.type, series: a.series.filter((p) => p.t <= t) })).filter((a) => a.series.length > 60).map(computeStats);
    history.push({ date: new Date(t).toISOString().slice(0, 10), score: computeScore(kpisFrom(stats, id)) });
  }
  const indices = def.tiles.map(getAsset).filter(Boolean).map((a) => ({
    id: a.id, name: a.name, symbol: a.symbol, currency: a.currency, value: a.stats.last, change: a.stats.change1d, spark: a.series.slice(-30).map((p) => p.v),
  }));
  const m = { id, label: def.label, icon: def.icon, tagline: def.tagline, drivers: def.drivers, kpis, history, indices, asOf, score: computeScore(kpis) };
  cache.set(id, m);
  return m;
}

export const MARKET_ORDER = ['stocks', 'crypto', 'etfs'];
export const SIMULATOR_PRESETS = PRESETS;
