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
    label: 'Sehr schlecht / Extreme Angst',
    short: 'Angst',
    hex: '#f43f5e',
    text: 'text-rose-600 dark:text-rose-400',
    bg: 'bg-rose-500/10',
    border: 'border-rose-500/30',
    dot: 'bg-rose-500',
    ring: 'ring-rose-500/30',
  },
  neutral: {
    label: 'Neutral / Abwartend',
    short: 'Neutral',
    hex: '#f59e0b',
    text: 'text-amber-600 dark:text-amber-400',
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/30',
    dot: 'bg-amber-500',
    ring: 'ring-amber-500/30',
  },
  bull: {
    label: 'Sehr gut / Bullisch',
    short: 'Bullisch',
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
  if (score < 2) return 'Kapitulation';
  if (score < 3) return 'Extreme Angst';
  if (score < 4) return 'Angst';
  if (score < 5) return 'Vorsichtig';
  if (score < 6) return 'Abwartend';
  if (score < 7) return 'Leicht optimistisch';
  if (score < 8) return 'Optimistisch';
  if (score < 9) return 'Bullisch';
  return 'Euphorie';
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

/** „KI-Analyse“: regelbasierte Zusammenfassung aus den Kennzahlen (später durch LLM ersetzbar, s. api.js). */
export function buildSummary(market, score) {
  const sorted = [...market.kpis].sort(
    (a, b) => kpiContribution(b, market.kpis) - kpiContribution(a, market.kpis),
  );
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];
  const tone = scoreTone(score);
  const opener = {
    bull: 'Der Markt zeigt klares Momentum',
    neutral: 'Der Markt wirkt unentschlossen',
    bear: 'Am Markt dominiert die Angst',
  }[tone];

  return (
    `Aktueller Score: ${score.toFixed(1).replace('.', ',')}/10 – ${opener}. ` +
    (kpiContribution(best, market.kpis) > 0
      ? `Stärkster Rückenwind: ${best.label} (${best.valueText}). `
      : `Selbst die stabilste Kennzahl – ${best.label} (${best.valueText}) – liefert kein positives Signal. `) +
    (kpiContribution(worst, market.kpis) < 0
      ? `Größte Bremse: ${worst.label} (${worst.valueText}). `
      : `Keine Kennzahl bremst nennenswert. `) +
    market.narrative
  );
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
    txt += ` Die Stimmung kippt in den Bereich „${TONES[scoreTone(score)].short}“.`;
  }
  return txt;
}
