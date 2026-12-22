// =====================================================================
//  Vermögensrechner: reine Rechenlogik (ohne UI)
// ---------------------------------------------------------------------
//  Monatliche Verzinsung: i = (1 + r)^(1/12) − 1, Sparrate zu Monatsbeginn.
//  Alle Renditen sind ANNAHMEN – keine Prognose.
// =====================================================================

/** Breite der Szenarien (± Prozentpunkte pro Jahr) je Anlageklasse, frei gewählt */
const SPREAD = { bond: 1, bondlong: 2, broad: 2.5, gold: 2.5, sector: 3.5, stock: 5, silver: 5, oil: 5 };

/**
 * Annahme für ein Wertpapier: der mittlere Verlauf des Chancen-Modells (lib/forecast.js) über 10 Jahre,
 * also dieselbe Zahl wie „Mittel“ auf der Detailseite. rate = null, wenn es keine seriöse Annahme gibt (Krypto, Hebel).
 */
export function assumption(asset) {
  const { kind, by } = asset.signal;
  const mid = by[10].mid;
  return mid == null ? { rate: null, spread: 10 } : { rate: (Math.pow(mid, 1 / 10) - 1) * 100, spread: SPREAD[kind] };
}

export const clampNum = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
/** Zahlenfeld (type=number liefert Punkt als Dezimaltrenner) → Zahl, leer/ungültig = 0 */
export const toNum = (s) => {
  const n = parseFloat(String(s).replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

/**
 * Gewichtete Rendite & Spanne eines Portfolios.
 * holdings: [{ asset, weight }]; mode: 'typical' | 'hist' | 'custom'
 */
export function portfolioRate(holdings, mode, customRate) {
  const total = holdings.reduce((s, h) => s + h.weight, 0);
  if (!holdings.length || total <= 0) return { rate: mode === 'custom' ? customRate : 0, spread: 3, warn: null };
  let rate = 0, spread = 0, warn = null;
  for (const h of holdings) {
    const w = h.weight / total;
    const a = assumption(h.asset);
    let r = a.rate ?? 0;
    if (mode === 'typical' && a.rate == null) warn = 'Für Krypto gibt es keine seriöse Annahme. Dieser Teil wird mit 0 % Rendite gerechnet. Unter „Eigene“ kannst du selbst eine Zahl eintragen.';
    if (mode === 'hist') {
      const raw = h.asset.stats.r1y;
      r = clampNum(raw, -30, 60);
      if (raw !== r) warn = 'Die Rendite der letzten 12 Monate war so extrem, dass sie für die Rechnung begrenzt wurde (−30 % bis +60 %).';
    }
    rate += w * r;
    spread += w * a.spread;
  }
  if (mode === 'custom') rate = customRate;
  return { rate, spread, warn };
}

/**
 * Simulation Monat für Monat.
 * @returns {{ points: {year, deposits, value}[], value, deposits }}
 */
export function simulate({ start, monthly, years, ratePct, raisePct = 0 }) {
  const i = Math.pow(1 + ratePct / 100, 1 / 12) - 1;
  let value = start, deposits = start, m = monthly;
  const points = [{ year: 0, deposits, value }];
  for (let month = 1; month <= years * 12; month++) {
    if (month > 1 && (month - 1) % 12 === 0) m *= 1 + raisePct / 100; // Sparrate steigt zu Jahresbeginn
    deposits += m;
    value = (value + m) * (1 + i);
    if (month % 12 === 0) points.push({ year: month / 12, deposits, value });
  }
  return { points, value, deposits };
}

/** Drei Szenarien (vorsichtig / erwartet / optimistisch) nach Kosten */
export function scenarios(params, { rate, spread }, feePct) {
  const net = (r) => r - feePct;
  return {
    low: simulate({ ...params, ratePct: net(rate - spread) }),
    mid: simulate({ ...params, ratePct: net(rate) }),
    high: simulate({ ...params, ratePct: net(rate + spread) }),
  };
}

/** Kaufkraft: Betrag in heutigen Euro bei Inflation p. a. */
export const realValue = (v, inflationPct, years) => v / Math.pow(1 + inflationPct / 100, years);

/** Kompakte Euro-Darstellung für Achsen */
export function compactEuro(v) {
  const a = Math.abs(v);
  if (a >= 1e6) return (v / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace('.', ',') + ' Mio €';
  if (a >= 1e3) return Math.round(v / 1e3) + ' Tsd €';
  return Math.round(v) + ' €';
}
export const euro = (v) => Math.round(v).toLocaleString('de-DE') + ' €';

/** Nötige monatliche Sparrate, um `target` (nominal) nach `years` zu erreichen. 0, wenn Startkapital allein reicht. */
export function monthlyForTarget({ start, years, ratePct, raisePct = 0, target }) {
  const base = simulate({ start, monthly: 0, years, ratePct, raisePct }).value;
  const perEuro = simulate({ start: 0, monthly: 1, years, ratePct, raisePct }).value;
  return Math.max(0, (target - base) / perEuro);
}

/** Erstes Jahr (bis 60), in dem der Zielbetrag (bei Inflation in Kaufkraft von heute) erreicht ist, sonst null */
export function yearsToTarget({ start, monthly, ratePct, raisePct = 0, target, inflationPct = 0 }) {
  const pts = simulate({ start, monthly, years: 60, ratePct, raisePct }).points;
  const hit = pts.find((p) => p.value / Math.pow(1 + inflationPct / 100, p.year) >= target);
  return hit ? hit.year : null;
}
