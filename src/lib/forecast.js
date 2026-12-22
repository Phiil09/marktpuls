// =====================================================================
//  Chancen-Modell: Wie wahrscheinlich ist ein Plus nach N Jahren?
// ---------------------------------------------------------------------
//  Grundsatz: nur vorhersagen, was sich nachweislich vorhersagen lässt.
//   • Schwankung (Risiko) ist beständig  → wird aus dem Kursverlauf geschätzt.
//   • Kurzfristige Rendite ist es nicht  → hier stehen vorsichtige, feste
//     Langfrist-Annahmen je Anlageklasse, NICHT der letzte Kurstrend.
//  Modell: ln(Endwert/Startwert) ~ N(g·H, σ²·H) mit g = ln(1+μ) − σ²/2.
//  Derselbe Code läuft in der App und im Test (scripts/backtest/run.js).
// =====================================================================

/**
 * mu   = angenommene durchschnittliche Jahresrendite (arithmetisch, vor Inflation/Kosten)
 * base = typische Schwankung der Klasse; die gemessene wird dorthin gezogen
 * min  = unter dieser Haltedauer (Jahre) lautet die Antwort immer „Nein“
 * buyFrom = ab dieser Haltedauer ist ein „Ja“ möglich
 * core = darf Basis eines Depots sein (nur breit gestreut bzw. Anleihen)
 */
export const KINDS = {
  broad: { label: 'Breit gestreuter Aktien-ETF', mu: 0.08, base: 0.17, min: 3, buyFrom: 5, core: true },
  bond: { label: 'Anleihen-ETF', mu: 0.045, base: 0.07, min: 1, buyFrom: 1, core: true },
  bondlong: { label: 'Langläufer-Anleihen', mu: 0.045, base: 0.14, min: 3, core: false },
  sector: { label: 'Länder-, Branchen- oder Themen-ETF', mu: 0.08, base: 0.24, min: 5 },
  stock: { label: 'Einzelaktie', mu: 0.08, base: 0.35, min: 5 },
  gold: { label: 'Gold', mu: 0.05, base: 0.16, min: 3 },
  silver: { label: 'Silber', mu: 0.05, base: 0.30, min: 5 },
  oil: { label: 'Öl', mu: 0.03, base: 0.38, min: 5 },
  crypto: { label: 'Bitcoin / Ethereum', min: 5, unknown: true },
  altcoin: { label: 'Kleinere Kryptowährung', unknown: true, never: true },
  leveraged: { label: 'Hebel-/Short-Produkt', unknown: true, never: true },
};

export const HORIZONS = [1, 3, 5, 10, 15];
const SHRINK = 0.3; // Gewicht der gemessenen gegenüber der typischen Schwankung

/** Normalverteilung Φ(x) (Abramowitz/Stegun 26.2.17) */
export function phi(x) {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989422804 * Math.exp((-x * x) / 2);
  const p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x > 0 ? 1 - p : p;
}

export function kindOf(a) {
  const n = `${a.name} ${a.sector ?? ''}`.toLowerCase();
  if (a.type === 'crypto') return ['bitcoin', 'ethereum'].includes(a.cg ?? a.id) ? 'crypto' : 'altcoin';
  if (a.type === 'stock') return 'stock';
  // „Ultra Short Bond“ und „Short Duration“ sind ruhige Anleihen-ETFs, keine Short-Wetten
  const m = n.replace(/\b(ultra[- ]?)?short[- ]?(term|duration|maturity|dated|treasury|bond|income|corporate|government|gilt|muni\w*)/g, 'kurzläufer $2');
  if (/\b-?[1-5](\.\d+)?x\b|leverag|gehebelt|\bultra(pro|short)?\b|inverse|\bshort\b|shortdax|levdax|\blev\b|\bbear\b/.test(m)) return 'leveraged';
  if (/bitcoin|ethereum|\bether\b|crypto/.test(n)) return 'crypto';
  if (/miner|mining/.test(n)) return 'sector';
  if (/silver|silber/.test(n)) return 'silver';
  if (/\bgold\b/.test(n)) return 'gold';
  if (/\boil\b|öl\b|crude/.test(n)) return 'oil';
  if (/anleihe|bond|treasury|aggregate|t-bill|\bgilt/.test(n)) {
    if (/high yield|emerging|convertible|\bem\b/.test(n)) return 'sector'; // schwankt und fällt eher wie Aktien
    return /(20|25|30)\+|15-30|10-(20|25)|20-30|long.?(term|dated|duration)|extended duration/.test(n) ? 'bondlong' : 'bond';
  }
  if (/sector|semiconductor|technolog|health|energy|financ|dividend|value|growth|small|dow jones|russell|emerging|schwellen|staples|discretionary|consumer|industrial|utilit|material|communication|real estate|reit|momentum|quality|volatility|equal weight/.test(n)) return 'sector';
  if (/aktien (welt|usa)|world|acwi|s&p ?500|total .*stock|msci usa|developed|eafe|stoxx.*600/.test(n)) return 'broad';
  return 'sector';
}

/** Erwartete Schwankung: gemessener Wert, zur typischen Schwankung der Klasse gezogen */
export const expectedVol = (kind, vol) => Math.sqrt(SHRINK * vol ** 2 + (1 - SHRINK) * KINDS[kind].base ** 2);

/** @returns {{p, low, mid, high, sigma}} p = Chance auf ein Plus; low/mid/high = Faktor auf den Einsatz (5 % / 50 % / 95 %) */
export function forecast(kind, vol, years) {
  const k = KINDS[kind];
  if (k.unknown) return { p: null, sigma: vol };
  const sigma = expectedVol(kind, vol);
  const g = Math.log(1 + k.mu) - sigma ** 2 / 2;
  const s = sigma * Math.sqrt(years);
  return { p: phi((g * years) / s), sigma, low: Math.exp(g * years - 1.645 * s), mid: Math.exp(g * years), high: Math.exp(g * years + 1.645 * s) };
}

/** Größter zwischenzeitlicher Verlust binnen 12 Monaten: normales Jahr / schlechtes Jahr (1 von 10). Faktoren aus 1926–1979. */
export const DD_TYPICAL = 0.78, DD_BAD = 2.05;
export const drawdowns = (sigma) => ({ typical: 1 - Math.exp(-DD_TYPICAL * sigma), bad: 1 - Math.exp(-DD_BAD * sigma) });

/** Antwort: buy = als Basis geeignet, hold = nur kleiner Anteil, avoid = nein */
export function verdictFor(kind, p, years) {
  const k = KINDS[kind];
  if (k.never || years < k.min) return 'avoid';
  if (k.unknown) return 'hold';
  if (k.core && years >= k.buyFrom && p >= 0.75) return 'buy';
  return p >= 0.5 ? 'hold' : 'avoid';
}
