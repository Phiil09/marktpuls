// =====================================================================
//  Vermögensrechner: reine Rechenlogik (ohne UI)
// ---------------------------------------------------------------------
//  Monatliche Verzinsung: i = (1 + r)^(1/12) − 1, Sparrate zu Monatsbeginn.
//  Alle Renditen sind ANNAHMEN – keine Prognose.
// =====================================================================

/** Grobe Langfrist-Annahmen je Anlageklasse (Rendite p. a. vor Kosten) und Schwankungsbreite für Szenarien */
export const ASSUMPTIONS = {
  etf: { rate: 6.5, spread: 2.5, label: 'ETF' },
  stock: { rate: 8, spread: 4, label: 'Aktie' },
  commodity: { rate: 3.5, spread: 3, label: 'Rohstoff' },
  crypto: { rate: 12, spread: 10, label: 'Krypto' },
};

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
    const a = ASSUMPTIONS[h.asset.type] ?? ASSUMPTIONS.etf;
    let r = a.rate;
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
