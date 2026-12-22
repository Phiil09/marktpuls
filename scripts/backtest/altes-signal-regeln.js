// Das bis Dezember 2026 genutzte Kaufsignal, unverändert aufbewahrt für den Test in altes-signal.js. Die App nutzt es nicht.
// =====================================================================
//  Analyse-Engine: Statistik + MarktPuls-Signal für einzelne Assets
// ---------------------------------------------------------------------
//  Alles wird aus dem Kursverlauf (und – falls vorhanden – Kennzahlen wie
//  KGV oder Analysten-Rating) berechnet. Transparente Regeln, kein Orakel:
//  Jeder Faktor liefert 0–100 Punkte, gewichtet ergibt sich das Signal.
//  ⚠️ Das Signal ist eine regelbasierte Einschätzung, keine Anlageberatung.
// =====================================================================

const DAY = 86400000;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mean = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1);
const std = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };
/** lineare Abbildung x∈[a,b] → [0,100] (mit Kappung) */
const lerp = (x, a, b) => clamp(((x - a) / (b - a)) * 100, 0, 100);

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
//  MarktPuls-Signal
// ---------------------------------------------------------------------
const fmt = (n, d = 1) => (n > 0 ? '+' : '') + n.toFixed(d).replace('.', ',');

/**
 * @param asset  Asset mit .type, .pe, .fpe, .analyst …
 * @param st     Ergebnis von computeStats
 * @param marketScore  Sentiment-Score (1–10) des zugehörigen Marktes
 */
export function computeSignal(asset, st, marketScore = 5.5) {
  const f = [];

  // 1) Trend
  let trend = 50;
  trend += st.aboveSma200 ? 18 : -18;
  trend += st.aboveSma50 ? 12 : -12;
  trend += st.goldenCross ? 10 : -10;
  trend = clamp(trend, 0, 100);
  f.push({
    id: 'trend', label: 'Trend', icon: 'TrendingUp', weight: 0.25, score: trend,
    text: st.aboveSma200 && st.aboveSma50
      ? 'Kurs liegt über 50- und 200-Tage-Linie – intakter Aufwärtstrend.'
      : !st.aboveSma200 && !st.aboveSma50
        ? 'Kurs liegt unter 50- und 200-Tage-Linie – Abwärtstrend.'
        : st.aboveSma200 ? 'Langfristig aufwärts, kurzfristig schwächer (unter 50-Tage-Linie).'
          : 'Kurzfristige Erholung, langfristiger Trend aber noch negativ.',
  });

  // 2) Momentum
  const momRaw = st.r3m * 0.4 + st.r6m * 0.35 + st.r1m * 0.25;
  const momScale = asset.type === 'crypto' ? 40 : 18;
  const mom = clamp(50 + (momRaw / momScale) * 50, 0, 100);
  f.push({
    id: 'momentum', label: 'Momentum', icon: 'Zap', weight: 0.2, score: mom,
    text: `1 M ${fmt(st.r1m)} %, 3 M ${fmt(st.r3m)} %, 6 M ${fmt(st.r6m)} %. ` +
      (mom >= 60 ? (st.r1m < 0 ? 'Mittelfristig stark, zuletzt aber Gewinnmitnahmen.' : 'Käufer haben klar die Oberhand.')
        : mom <= 40 && st.r1m > 0 ? 'Langfristig schwach, im letzten Monat erste Erholung.' : mom <= 40 ? 'Verkäufer dominieren seit Monaten.' : 'Kein eindeutiger Schwung.'),
  });

  // 3) Einstiegszeitpunkt (RSI)
  const r = st.rsi;
  const entry = r < 25 ? 80 : r < 35 ? 72 : r < 45 ? 62 : r < 60 ? 55 : r < 70 ? 42 : r < 80 ? 28 : 15;
  f.push({
    id: 'entry', label: 'Einstiegszeitpunkt', icon: 'Gauge', weight: 0.15, score: entry,
    text: `RSI(14) = ${r.toFixed(0)}. ` + (r < 30 ? 'Überverkauft – oft Gegenbewegungen, aber auch „fallendes Messer“ möglich.'
      : r > 70 ? 'Überkauft – kurzfristige Rücksetzer wahrscheinlich, Einstieg eher teuer.'
        : 'Neutraler Bereich – weder überhitzt noch ausgebombt.'),
  });

  // 4) Risiko
  const volScore = asset.type === 'crypto' ? lerp(st.vol, 110, 35) : lerp(st.vol, 55, 12);
  const ddScore = lerp(st.maxDrawdown, asset.type === 'crypto' ? -75 : -45, -8);
  const risk = volScore * 0.6 + ddScore * 0.4;
  f.push({
    id: 'risk', label: 'Risiko', icon: 'ShieldAlert', weight: 0.15, score: risk,
    text: `Volatilität ${st.vol.toFixed(0)} % p. a., max. Rückgang ${st.maxDrawdown.toFixed(0)} % in 12 Monaten. ` +
      (risk >= 60 ? 'Für die Anlageklasse eher ruhig.' : risk <= 35 ? 'Starke Schwankungen – nur mit Risikopuffer.' : 'Durchschnittliches Risiko.'),
  });

  // 5) Bewertung bzw. Preisniveau
  if (asset.type === 'stock' && (asset.fpe || asset.pe)) {
    const pe = asset.fpe || asset.pe;
    const val = pe <= 0 ? 25 : lerp(pe, 45, 10);
    f.push({
      id: 'valuation', label: 'Bewertung', icon: 'Scale', weight: 0.15, score: val,
      text: `${asset.fpe ? 'Erwartetes KGV' : 'KGV'} ${pe.toFixed(1).replace('.', ',')}. ` +
        (pe <= 0 ? 'Keine Gewinne – Bewertung beruht auf Zukunftshoffnung.'
          : pe < 15 ? 'Günstig bewertet.' : pe < 25 ? 'Fair bewertet.' : pe < 40 ? 'Ambitioniert bewertet – viel Wachstum eingepreist.'
            : 'Sehr hoch bewertet – wenig Spielraum für Enttäuschungen.'),
    });
  } else {
    // Abstand zum 12-Monats-Hoch: Rücksetzer = günstigeres Niveau, aber nur in Maßen positiv
    const dist = -st.fromHigh; // 0 = am Hoch
    const lvl = dist < 3 ? 45 : dist < 15 ? 65 : dist < 35 ? 60 : 40;
    f.push({
      id: 'valuation', label: 'Preisniveau', icon: 'Scale', weight: 0.15, score: lvl,
      text: `${st.fromHigh.toFixed(0)} % unter dem 12-Monats-Hoch. ` +
        (dist < 3 ? 'Notiert nahe Rekordniveau – Einstieg nach Rücksetzern oft günstiger.'
          : dist < 15 ? 'Moderater Rücksetzer – attraktives Einstiegsniveau, wenn der Trend hält.'
            : dist < 35 ? 'Deutlich korrigiert – Chance, aber der Trend muss erst drehen.'
              : 'Stark eingebrochen – kann günstig sein, aber ein struktureller Schaden ist möglich.'),
    });
  }

  // 6) Analysten bzw. Marktstimmung
  if (asset.analyst) {
    const a = lerp(asset.analyst, 4, 1.3);
    f.push({
      id: 'analysts', label: 'Analysten', icon: 'Building2', weight: 0.1, score: a,
      text: `Konsens ${asset.analyst.toFixed(1).replace('.', ',')} auf einer Skala von 1 (Strong Buy) bis 5 (Sell). ` +
        (asset.analyst <= 2 ? 'Die Mehrheit der Analysten empfiehlt Kaufen.' : asset.analyst <= 2.8 ? 'Überwiegend Halten bis Kaufen.' : 'Analysten sind skeptisch.'),
    });
  } else {
    const ms = clamp(marketScore * 10, 0, 100);
    f.push({
      id: 'sentiment', label: 'Marktstimmung', icon: 'Activity', weight: 0.1, score: ms,
      text: `Sentiment-Barometer des Marktes: ${marketScore.toFixed(1).replace('.', ',')}/10. ` +
        (marketScore < 4 ? 'Angst dominiert – Rückenwind fehlt (Contrarians sehen hier Chancen).' : marketScore >= 7 ? 'Rückenwind durch gute Marktstimmung.' : 'Neutrales Umfeld.'),
    });
  }

  const total = f.reduce((s, x) => s + x.score * x.weight, 0) / f.reduce((s, x) => s + x.weight, 0);
  const score = Math.round(total);
  const verdict = score >= 63 ? 'buy' : score >= 48 ? 'hold' : 'avoid';

  const pros = f.filter((x) => x.score >= 60).sort((a, b) => b.score - a.score).map((x) => x.text);
  const cons = f.filter((x) => x.score < 42).sort((a, b) => a.score - b.score).map((x) => x.text);

  return { score, verdict, factors: f, pros, cons, horizon: horizonHint(asset, st) };
}

function horizonHint(asset, st) {
  if (asset.type === 'etf' && /Welt|Dividenden|USA|Deutschland|EM/.test(asset.sector) && st.vol < 25)
    return 'Breit gestreut – typisch als langfristiger Sparplan-Baustein (10+ Jahre).';
  if (asset.type === 'crypto' || st.vol > 60) return 'Hochspekulativ – nur als kleine Beimischung, Totalverlust möglich.';
  if (asset.type === 'commodity') return 'Rohstoffe dienen eher der Absicherung/Beimischung, nicht als Kerninvestment.';
  if (st.vol > 35) return 'Schwankungsreich – Anlagehorizont von mindestens 5 Jahren sinnvoll.';
  return 'Einzelwert – Klumpenrisiko vermeiden, nur als Teil eines breiten Depots.';
}

export const VERDICTS = {
  buy: {
    answer: 'Ja', title: 'Kaufsignal', sub: 'Die Mehrheit der Faktoren spricht aktuell für einen Einstieg.',
    text: 'text-emerald-500', bg: 'bg-emerald-500', soft: 'bg-emerald-500/10', border: 'border-emerald-500/30', hex: '#10b981', icon: 'TrendingUp',
  },
  hold: {
    answer: 'Abwarten', title: 'Halten / Beobachten', sub: 'Gemischte Signale – auf Bestätigung warten oder gestaffelt einsteigen.',
    text: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-500', soft: 'bg-amber-500/10', border: 'border-amber-500/30', hex: '#f59e0b', icon: 'Minus',
  },
  avoid: {
    answer: 'Nein', title: 'Aktuell kein Kauf', sub: 'Trend, Risiko oder Bewertung sprechen derzeit gegen einen Einstieg.',
    text: 'text-rose-500', bg: 'bg-rose-500', soft: 'bg-rose-500/10', border: 'border-rose-500/30', hex: '#f43f5e', icon: 'TrendingDown',
  },
};
