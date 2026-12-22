// Test des früheren Kaufsignals: Rendite in den 12 Monaten danach, abzüglich des sicheren Zinses.
import { S, CASH } from './data/data.js';
import { computeStats, computeSignal } from './altes-signal-regeln.js';
const DAY = 86400000, W = 253, STEP = 21, Y2000 = 10957;
const cash = (day) => { let lo = 0, hi = CASH.t.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; CASH.t[m] <= day ? lo = m : hi = m - 1; } return CASH.v[lo]; };
const out = { buy: [], hold: [], avoid: [] };
for (const s of Object.values(S)) {
  if (s.type === 'crypto') continue;
  for (let i = W; i + 12 * STEP < s.t.length; i += STEP) {
    if (s.t[i] <= Y2000) continue;
    const series = [];
    for (let j = i - W + 1; j <= i; j++) series.push({ t: s.t[j] * DAY, v: s.v[j] });
    const a = { type: s.type, series }, e = i + 12 * STEP;
    out[computeSignal(a, computeStats(a), 5.5).verdict].push(s.v[e] / s.v[i] - cash(s.t[e]) / cash(s.t[i]));
  }
}
for (const [k, label] of [['buy', 'Ja'], ['hold', 'Abwarten'], ['avoid', 'Nein']]) print(label.padEnd(9), (100 * out[k].reduce((x, y) => x + y, 0) / out[k].length).toFixed(1) + ' %', `(${out[k].length} Fälle)`);
