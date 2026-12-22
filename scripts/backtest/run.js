// Test des Chancen-Modells an echten Kursen. Nutzt denselben Code wie die App.
import { S, CASH } from './data/data.js';
import { forecast, verdictFor, expectedVol, HORIZONS, DD_TYPICAL, DD_BAD } from '../../src/lib/forecast.js';
const SPLIT = 3652; // 1.1.1980
// Zeiträume nach Kalender, nicht nach Handelstagen: Bis 1952 wurde auch samstags gehandelt.
const at = (t, day) => { let lo = 0, hi = t.length; while (lo < hi) { const m = (lo + hi) >> 1; t[m] < day ? lo = m + 1 : hi = m; } return lo; }; // erster Handelstag ab `day`
const num = (x, d = 3) => +x.toFixed(d);
const quant = (a, q) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(q * (s.length - 1))]; };
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const rows = [];
for (const [key, s] of Object.entries(S)) {
  if (s.type === 'crypto') continue;
  const kind = s.g === 'markt' ? 'broad' : 'sector', v = s.v, t = s.t, n = v.length;
  const cs = [0], cs2 = [0];
  for (let i = 1; i < n; i++) { const r = Math.log(v[i] / v[i - 1]); cs.push(cs[i - 1] + r); cs2.push(cs2[i - 1] + r * r); }
  const vol = (a, b) => Math.sqrt(((cs2[b] - cs2[a]) / (b - a) - ((cs[b] - cs[a]) / (b - a)) ** 2) * (b - a) / ((t[b] - t[a]) / 365.25));
  for (let i = at(t, t[0] + 365); i < n - 1; i = at(t, t[i] + 30)) {
    const row = { key, kind, t: t[i], vol: vol(at(t, t[i] - 365), i), out: {} };
    for (const h of HORIZONS) { const j = at(t, t[i] + 365.25 * h); if (j < n) row.out[h] = v[j] / v[i]; }
    const e = at(t, t[i] + 365.25);
    if (e < n) { let pk = v[i], dd = 0; for (let j = i; j <= e; j++) { pk = Math.max(pk, v[j]); dd = Math.min(dd, v[j] / pk - 1); } row.dd = -dd; row.nv = vol(i, e); }
    rows.push(row);
  }
}
const out = { calibration: [], dd: [], risk: [] };
for (const kind of ['broad', 'sector']) for (const [period, sel] of [['1927–1979', (r) => r.t < SPLIT], ['1980–2026', (r) => r.t >= SPLIT]]) {
  const R = rows.filter((r) => r.kind === kind && sel(r));
  for (const h of HORIZONS) {
    const Q = R.filter((r) => r.out[h]); const f = Q.map((r) => forecast(kind, r.vol, h));
    const V = Q.filter((r, i) => verdictFor(kind, f[i].p, h) === 'buy');
    out.calibration.push({ kind, period, h, n: Q.length, said: num(mean(f.map((x) => x.p))), was: num(mean(Q.map((r) => +(r.out[h] > 1)))),
      belowLow: num(mean(Q.map((r, i) => +(r.out[h] < f[i].low)))), above: num(mean(Q.map((r, i) => +(r.out[h] > f[i].high)))),
      buyN: V.length, buyHit: V.length ? num(mean(V.map((r) => +(r.out[h] > 1)))) : null });
  }
  const D = R.filter((r) => r.dd != null), m = D.map((r) => -Math.log(1 - r.dd) / expectedVol(kind, r.vol));
  out.dd.push({ kind, period, q50: num(quant(m, 0.5)), q90: num(quant(m, 0.9)), over50: num(mean(m.map((x) => +(x > DD_TYPICAL)))), over90: num(mean(m.map((x) => +(x > DD_BAD)))) });
}
const D = rows.filter((r) => r.kind === 'sector' && r.t >= SPLIT && r.dd != null).sort((a, b) => a.vol - b.vol);
for (let q = 0; q < 5; q++) { const B = D.slice(Math.floor(q * D.length / 5), Math.floor((q + 1) * D.length / 5)); out.risk.push({ q: q + 1, vol: num(mean(B.map((r) => r.vol))), next: num(mean(B.map((r) => r.nv))), dd: num(mean(B.map((r) => r.dd))) }); }
print('// AUTOMATISCH ERZEUGT von scripts/backtest – Testergebnisse des Chancen-Modells.');
print(`export const EVIDENCE = ${JSON.stringify(out)};`);
