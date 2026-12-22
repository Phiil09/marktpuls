// Score-Logik: Berechnung, Einfärbung, Simulation und Text-Zusammenfassung.

export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
export const round1 = (v) => Math.round(v * 10) / 10;

/**
 * Markt-Score (1–10) = gewichteter Durchschnitt der Teil-Scores aller Kennzahlen.
 * So ist jederzeit nachvollziehbar, WARUM der Score so ist, wie er ist.
 */
export function computeScore(kpis) {
  const totalWeight = kpis.reduce((s, k) => s + k.weight, 0) || 1;
  const raw = kpis.reduce((s, k) => s + k.subScore * k.weight, 0) / totalWeight;
  return round1(clamp(raw, 1, 10));
}

/** Beitrag einer Kennzahl relativ zur neutralen Mitte (5,5) – in Score-Punkten. */
export function kpiContribution(kpi, kpis) {
  const totalWeight = kpis.reduce((s, k) => s + k.weight, 0) || 1;
  return ((kpi.subScore - 5.5) * kpi.weight) / totalWeight;
}

/** 1–3 rot · 4–6 gelb/orange · 7–10 grün */
export function scoreTone(score) {
  if (score < 4) return 'bear';
  if (score < 7) return 'neutral';
  return 'bull';
}

export const TONES = {
  bear: {
    label: 'Schwache Marktlage',
    short: 'Schwach',
    hex: '#f43f5e',
    text: 'text-rose-600 dark:text-rose-400',
    bg: 'bg-rose-500/10',
    border: 'border-rose-500/30',
    dot: 'bg-rose-500',
    ring: 'ring-rose-500/30',
  },
  neutral: {
    label: 'Gemischte Marktlage',
    short: 'Gemischt',
    hex: '#f59e0b',
    text: 'text-amber-600 dark:text-amber-400',
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/30',
    dot: 'bg-amber-500',
    ring: 'ring-amber-500/30',
  },
  bull: {
    label: 'Starke Marktlage',
    short: 'Stark',
    hex: '#10b981',
    text: 'text-emerald-600 dark:text-emerald-400',
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/30',
    dot: 'bg-emerald-500',
    ring: 'ring-emerald-500/30',
  },
};

/** Feinere Stimmungsbeschreibung je Score-Bereich */
export function moodLabel(score) {
  return score < 2.5 ? 'Sehr schwach' : score < 4 ? 'Schwach' : score < 7 ? 'Gemischt' : score < 8.5 ? 'Stark' : 'Sehr stark';
}

/**
 * Was-wäre-wenn-Simulation.
 * Jeder Treiber hat eine Sensitivität = Score-Veränderung bei Reglerstellung +100.
 * Extreme Einzelschocks wirken leicht überproportional (Faktor 1 + |x|·0,25),
 * damit sich „Crash-Szenarien“ realistischer anfühlen.
 */
export function simulateScore(baseScore, drivers, values) {
  const contributions = drivers.map((d) => {
    const x = (values[d.id] ?? 0) / 100;
    const effect = x * d.sensitivity * (1 + Math.abs(x) * 0.25);
    return { ...d, value: values[d.id] ?? 0, effect };
  });
  const totalEffect = contributions.reduce((s, c) => s + c.effect, 0);
  // Sättigung: Je näher der Score an 1 bzw. 10 rückt, desto weniger wirkt jeder weitere Schock
  // (tanh-Dämpfung statt hartem Abschneiden).
  const room = totalEffect < 0 ? baseScore - 1 : 10 - baseScore;
  const applied = room > 0 ? room * Math.tanh(totalEffect / room) : 0;
  const score = round1(clamp(baseScore + applied, 1, 10));
  return { score, delta: round1(score - baseScore), contributions };
}

/** Zusammenfassung der Marktlage in Worten */
export function buildSummary(market, score) {
  const by = [...market.kpis].sort((a, b) => b.subScore - a.subScore);
  const best = by[0], worst = by.at(-1);
  const opener = { bull: 'Der Markt steht gerade gut da.', neutral: 'Der Markt zeigt ein gemischtes Bild.', bear: 'Der Markt steht gerade unter Druck.' }[scoreTone(score)];
  return `${opener} Am besten sieht es bei „${best.label}“ aus (${best.valueText}, ${best.status}), am schwächsten bei „${worst.label}“ (${worst.valueText}, ${worst.status}).`;
}

/** Text für das Simulator-Ergebnis */
export function simulationText(result, baseScore) {
  const { delta, contributions, score } = result;
  const active = contributions.filter((c) => Math.abs(c.effect) >= 0.05);
  if (!active.length) return 'Bewege die Regler, um ein Szenario durchzuspielen.';
  const top = [...active].sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect))[0];
  const fmt = (n) => n.toFixed(1).replace('.', ',');
  let txt =
    delta === 0
      ? `In diesem Szenario heben sich die Effekte auf – der Score bliebe bei ${fmt(score)}. `
      : `In diesem Szenario würde der Score von ${fmt(baseScore)} auf ${fmt(score)} ${delta > 0 ? 'steigen' : 'fallen'}. `;
  txt += `Haupttreiber: „${top.label}“ (${top.effect > 0 ? '+' : ''}${fmt(top.effect)} Punkte).`;
  if (scoreTone(score) !== scoreTone(baseScore)) {
    txt += ` Die Marktlage kippt in den Bereich „${TONES[scoreTone(score)].short}“.`;
  }
  return txt;
}
