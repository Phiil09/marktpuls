import { useMemo, useRef, useState } from 'react';
import { html } from '../lib/html.js';
import { getAsset, getAssets, searchAssets } from '../data/assets.js';
import { useStoredState } from '../hooks/useMarketData.js';
import { assumption, portfolioRate, scenarios, realValue, compactEuro, euro, toNum, clampNum, monthlyForTarget, yearsToTarget } from '../lib/wealth.js';
import { Icon } from './Icon.js';
import { AssetAvatar, TypeBadge } from './AssetBits.js';

const PRESETS = [
  { label: 'Welt-ETF', items: [['vt', 100]] },
  { label: 'S&P 500', items: [['voo', 100]] },
  { label: '80 % Welt + 20 % Bitcoin', items: [['vt', 80], ['bitcoin', 20]] },
  { label: 'Tech-Mix', items: [['qqq', 50], ['nvda', 25], ['msft', 25]] },
];
const DEFAULTS = { start: '5000', monthly: '300', years: 20, raise: '0', fee: '0.2', inflation: true, infl: '2', mode: 'typical', custom: '6', target: '500000', holdings: [{ id: 'vt', w: 100 }] };

/** Vermögensrechner: Startkapital + Sparrate + Auswahl + Laufzeit → Endvermögen */
export function WealthCalculator() {
  const [st, setSt] = useStoredState('marktpuls-calc-v1', DEFAULTS);
  const s = { ...DEFAULTS, ...st };
  const set = (patch) => setSt((prev) => ({ ...DEFAULTS, ...prev, ...patch }));

  const holdings = useMemo(() => s.holdings.map((h) => ({ asset: getAsset(h.id), weight: Math.max(0, +h.w || 0) })).filter((h) => h.asset), [s.holdings]);
  const totalW = holdings.reduce((a, h) => a + h.weight, 0);

  const start = clampNum(toNum(s.start), 0, 1e9), monthly = clampNum(toNum(s.monthly), 0, 1e7);
  const years = clampNum(Math.round(+s.years || 1), 1, 60);
  const raise = clampNum(toNum(s.raise), 0, 20), fee = clampNum(toNum(s.fee), 0, 5), infl = clampNum(toNum(s.infl), 0, 15);
  const pr = useMemo(() => portfolioRate(holdings, s.mode, clampNum(toNum(s.custom), -20, 40)), [holdings, s.mode, s.custom]);
  const sc = useMemo(() => scenarios({ start, monthly, years, raisePct: raise }, pr, fee), [start, monthly, years, raise, pr, fee]);

  const mid = sc.mid;
  const gain = mid.value - mid.deposits;
  const real = (v) => (s.inflation ? realValue(v, infl, years) : v);
  const income = (real(mid.value) * 0.04) / 12;
  // Zielrechner: Wunschvermögen (in heutiger Kaufkraft, falls Inflation aktiv) → nötige Sparrate / Dauer
  const target = clampNum(toNum(s.target), 0, 1e10);
  const nominalTarget = s.inflation ? target * Math.pow(1 + infl / 100, years) : target;
  const needed = ['low', 'mid', 'high'].map((k) => monthlyForTarget({ start, years, ratePct: pr.rate + (k === 'low' ? -pr.spread : k === 'high' ? pr.spread : 0) - fee, raisePct: raise, target: nominalTarget }));
  const goalYears = yearsToTarget({ start, monthly, ratePct: pr.rate - fee, raisePct: raise, target, inflationPct: s.inflation ? infl : 0 });
  const netRate = pr.rate - fee;

  return html`
    <div className="fade-in space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Vermögensrechner</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
          Wie viel Vermögen hast du nach ein paar Jahren? Gib Startkapital, Sparrate und Laufzeit ein und wähle deine ETFs oder Aktien.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        <!-- Eingaben -->
        <div className="space-y-4">
          <section className="glass space-y-4 rounded-2xl p-4 sm:p-5">
            <${Field} label="Schon im Portfolio" suffix="€" value=${s.start} onChange=${(v) => set({ start: v })} step="500" id="calc-start" max=${1e9} />
            <${Field} label="Monatliche Sparrate" suffix="€" value=${s.monthly} onChange=${(v) => set({ monthly: v })} step="25" id="calc-monthly" max=${1e7} />
            <div>
              <div className="mb-1 flex items-center justify-between text-sm">
                <label htmlFor="calc-years" className="text-slate-500 dark:text-slate-400">Laufzeit</label>
                <span className="font-mono font-bold">${years} ${years === 1 ? 'Jahr' : 'Jahre'}</span>
              </div>
              <input id="calc-years" type="range" min="1" max="50" value=${Math.min(50, years)} onChange=${(e) => set({ years: +e.target.value })} className="slider w-full" />
              <div className="mt-1 flex justify-between text-[11px] text-slate-400"><span>1</span><span>10</span><span>20</span><span>30</span><span>40</span><span>50</span></div>
            </div>
          </section>

          <section className="glass relative z-20 rounded-2xl p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">Wo investierst du?</h2>
              <span className=${'text-xs font-semibold ' + (Math.round(totalW) === 100 ? 'text-emerald-500' : 'text-amber-500')}>${Math.round(totalW)} %</span>
            </div>
            <div className="mb-3 flex flex-wrap gap-1.5">
              ${PRESETS.map((p) => html`<button key=${p.label} type="button"
                onClick=${() => set({ holdings: p.items.filter(([id]) => getAsset(id)).map(([id, w]) => ({ id, w })) })}
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-indigo-400 hover:text-indigo-500 dark:border-white/10 dark:text-slate-300">${p.label}</button>`)}
            </div>
            <div className="space-y-2">
              ${s.holdings.map((h, i) => html`
                <div key=${i} className="flex items-center gap-2">
                  <div className="min-w-0 flex-1"><${AssetPicker} id=${h.id}
                    onPick=${(id) => set({ holdings: s.holdings.map((x, j) => (j === i ? { ...x, id } : x)) })} /></div>
                  <div className="relative w-20 shrink-0">
                    <input type="number" min="0" max="100" value=${h.w} aria-label="Anteil in Prozent"
                      onChange=${(e) => set({ holdings: s.holdings.map((x, j) => (j === i ? { ...x, w: e.target.value } : x)) })}
                      className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-2 pr-6 text-right font-mono text-sm outline-none focus:border-indigo-400 dark:border-white/10 dark:bg-white/5" />
                    <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-slate-400">%</span>
                  </div>
                  ${s.holdings.length > 1 && html`<button type="button" aria-label="Entfernen" onClick=${() => set({ holdings: s.holdings.filter((_, j) => j !== i) })}
                    className="rounded-lg px-2 py-1 text-lg leading-none text-slate-400 hover:text-rose-500">×</button>`}
                </div>`)}
            </div>
            <button type="button" onClick=${() => set({ holdings: [...s.holdings, { id: s.holdings.some((x) => x.id === 'vt') ? 'bitcoin' : 'vt', w: totalW < 100 ? Math.round(100 - totalW) : 10 }] })}
              className="mt-3 text-sm font-semibold text-indigo-500 hover:text-indigo-400">+ Weiteres hinzufügen</button>
            ${totalW > 0 && Math.round(totalW) !== 100 && html`<p className="mt-2 text-xs text-amber-500">Die Anteile ergeben ${Math.round(totalW)} %. Gerechnet wird mit dem Verhältnis der Anteile.</p>`}
          </section>

          <section className="glass space-y-3 rounded-2xl p-4 sm:p-5">
            <h2 className="font-semibold">Annahmen</h2>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-semibold dark:bg-white/5" role="tablist" aria-label="Renditeannahme">
              ${[['typical', 'Typisch'], ['hist', 'Letztes Jahr'], ['custom', 'Eigene']].map(([id, l]) => html`
                <button key=${id} type="button" role="tab" aria-selected=${s.mode === id} onClick=${() => set({ mode: id })}
                  className=${'rounded-lg py-1.5 transition ' + (s.mode === id ? 'bg-white shadow-sm dark:bg-white/15' : 'text-slate-500')}>${l}</button>`)}
            </div>
            ${s.mode === 'custom' && html`<${Field} label="Rendite pro Jahr" suffix="%" value=${s.custom} onChange=${(v) => set({ custom: v })} step="0.5" id="calc-custom" min=${-20} max=${40} />`}
            <p className="text-xs text-slate-500 dark:text-slate-400">
              ${s.mode === 'typical' ? 'Mittlerer Verlauf aus dem Chancen-Modell, dieselbe Zahl wie auf der Seite des Wertpapiers. Starke Schwankung drückt sie nach unten.'
                : s.mode === 'hist' ? 'Die Rendite der letzten 12 Monate wird für alle Jahre fortgeschrieben – meist unrealistisch, nur zum Vergleichen.'
                : 'Deine eigene Annahme für die Jahresrendite vor Kosten.'}
            </p>
            ${pr.warn && html`<p className="text-xs text-amber-500">${pr.warn}</p>`}
            <div className="grid grid-cols-2 gap-3">
              <${Field} label="Kosten p. a." suffix="%" value=${s.fee} onChange=${(v) => set({ fee: v })} step="0.1" id="calc-fee" max=${5} />
              <${Field} label="Sparrate steigt p. a." suffix="%" value=${s.raise} onChange=${(v) => set({ raise: v })} step="1" id="calc-raise" max=${20} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked=${s.inflation} onChange=${(e) => set({ inflation: e.target.checked })} className="h-4 w-4 accent-indigo-500" />
              Inflation abziehen (Kaufkraft von heute)
            </label>
            ${s.inflation && html`<${Field} label="Inflation p. a." suffix="%" value=${s.infl} onChange=${(v) => set({ infl: v })} step="0.5" id="calc-infl" max=${15} />`}
          </section>
        </div>

        <!-- Ergebnis -->
        <div className="space-y-4">
          <section className="glass relative overflow-hidden rounded-2xl p-5 sm:p-6">
            <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-emerald-500/20 blur-3xl" />
            <div className="relative">
              <div className="text-sm text-slate-500 dark:text-slate-400">Vermögen nach ${years} ${years === 1 ? 'Jahr' : 'Jahren'}${s.inflation ? ' (Kaufkraft von heute)' : ''}</div>
              <div className="gradient-text mt-1 font-mono text-4xl font-extrabold tabular sm:text-5xl" data-testid="calc-result">${euro(real(mid.value))}</div>
              <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Spanne: ${euro(real(sc.low.value))} bis ${euro(real(sc.high.value))}
              </div>
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <${Stat} label="Eingezahlt" value=${euro(mid.deposits)} />
                <${Stat} label=${s.inflation ? 'Gewinn (nominal)' : 'Gewinn'} value=${(gain >= 0 ? '+' : '−') + euro(Math.abs(gain))} tone=${gain >= 0 ? 'up' : 'down'} />
                <${Stat} label="Rendite p. a. (netto)" value=${netRate.toFixed(1).replace('.', ',') + ' %'} />
                <${Stat} label="Entnahme pro Monat" value=${euro(income)} hint="bei 4 % pro Jahr" />
              </div>
              ${s.inflation && html`<p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Nominal (ohne Inflation) wären es ${euro(mid.value)}.</p>`}
            </div>
          </section>

          <section className="glass rounded-2xl p-4 sm:p-5">
            <${GrowthChart} sc=${sc} real=${real} inflation=${s.inflation} years=${years} infl=${infl} />
          </section>

          <section className="glass rounded-2xl p-4 sm:p-5">
            <h2 className="mb-2 font-semibold">Szenarien</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              ${[['Vorsichtig', 'low', pr.rate - pr.spread, 'text-amber-500'], ['Erwartet', 'mid', pr.rate, 'text-emerald-500'], ['Optimistisch', 'high', pr.rate + pr.spread, 'text-sky-500']].map(([l, k, r, c]) => html`
                <div key=${k} className="rounded-xl border border-slate-200 p-3 dark:border-white/10">
                  <div className=${'text-xs font-semibold ' + c}>${l} · ${(r - fee).toFixed(1).replace('.', ',')} % p. a.</div>
                  <div className="mt-1 font-mono text-lg font-bold tabular">${euro(real(sc[k].value))}</div>
                </div>`)}
            </div>
          </section>

          <section className="glass rounded-2xl p-4 sm:p-5">
            <h2 className="mb-3 font-semibold">Wunschvermögen: wie viel muss ich sparen?</h2>
            <div className="grid items-end gap-4 sm:grid-cols-[minmax(0,220px)_minmax(0,1fr)]">
              <${Field} label=${'Ziel' + (s.inflation ? ' (Kaufkraft von heute)' : '')} suffix="€" value=${s.target} onChange=${(v) => set({ target: v })} step="10000" id="calc-target" max=${1e10} />
              <div className="text-sm">
                ${target <= 0 ? html`<span className="text-slate-500">Gib ein Ziel ein.</span>` : html`
                  <div>Für <b>${euro(target)}</b> in ${years} ${years === 1 ? 'Jahr' : 'Jahren'} brauchst du etwa
                    <b className="font-mono text-emerald-500"> ${euro(needed[1])}</b> pro Monat.</div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Vorsichtig ${euro(needed[0])} · optimistisch ${euro(needed[2])} pro Monat.</div>`}
              </div>
            </div>
            ${target > 0 && html`<p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              Mit deinen ${euro(monthly)} pro Monat ${goalYears == null ? 'wird das Ziel in 60 Jahren nicht erreicht (erwartetes Szenario).' : goalYears === 0 ? 'ist das Ziel schon mit dem Startkapital erreicht.' : `ist das Ziel im erwarteten Szenario nach etwa ${goalYears} ${goalYears === 1 ? 'Jahr' : 'Jahren'} erreicht.`}</p>`}
          </section>

          <section className="glass rounded-2xl p-4 sm:p-5">
            <h2 className="mb-2 font-semibold">Dein Portfolio</h2>
            ${holdings.length === 0 ? html`<p className="text-sm text-slate-500">Wähle links mindestens einen ETF oder eine Aktie.</p>` : html`
              <div className="space-y-2">
                ${holdings.map((h) => {
                  const a = assumption(h.asset);
                  const share = totalW ? (h.weight / totalW) * 100 : 0;
                  return html`<a key=${h.asset.id} href=${'#/asset/' + encodeURIComponent(h.asset.id)} className="flex items-center gap-3 rounded-xl px-1 py-1.5 hover:bg-slate-100 dark:hover:bg-white/5">
                    <${AssetAvatar} asset=${h.asset} size=${32} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">${h.asset.name}</div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"><div className="h-full rounded-full bg-indigo-500" style=${{ width: share + '%' }} /></div>
                    </div>
                    <div className="w-28 text-right text-xs text-slate-500">
                      <div className="font-mono font-semibold text-slate-800 dark:text-slate-200">${share.toFixed(0)} % · ${euro(mid.deposits * share / 100)}</div>
                      <div>${s.mode === 'typical' ? (a.rate ?? 0).toFixed(1).replace('.', ',') + ' % angenommen' : s.mode === 'hist' ? h.asset.stats.r1y.toFixed(0) + ' % letztes Jahr' : 'eigene Annahme'}</div>
                    </div>
                  </a>`;
                })}
              </div>`}
          </section>
        </div>
      </div>

      <p className="flex items-start gap-1.5 text-xs text-slate-400">
        <${Icon} name="Info" size=${13} className="mt-0.5 shrink-0" />
        Modellrechnung mit gleichbleibender Rendite, monatlicher Verzinsung und Sparrate zu Monatsbeginn. Echte Kurse schwanken, Steuern und Wechselkurse sind nicht enthalten. Vergangene Wertentwicklung ist kein Indikator für die Zukunft. Keine Anlageberatung.
      </p>
    </div>
  `;
}

/** Zahlenfeld. Beim Verlassen springt ein Wert außerhalb von min–max sichtbar auf die Grenze, mit der gerechnet wird. */
function Field({ label, suffix, value, onChange, step = '1', id, min = 0, max }) {
  const fix = () => { const n = clampNum(toNum(value), min, max); if (value !== '' && n !== toNum(value)) onChange(String(n)); };
  return html`
    <div>
      <label htmlFor=${id} className="mb-1 block text-sm text-slate-500 dark:text-slate-400">${label}</label>
      <div className="relative">
        <input id=${id} type="number" inputMode="decimal" min=${min} max=${max} step=${step} value=${value} onBlur=${fix} onChange=${(e) => onChange(e.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-3 pr-10 font-mono text-base font-semibold outline-none focus:border-indigo-400 dark:border-white/10 dark:bg-white/5" />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">${suffix}</span>
      </div>
    </div>`;
}

function Stat({ label, value, tone, hint }) {
  return html`
    <div className="rounded-xl bg-slate-100/70 p-3 dark:bg-white/5">
      <div className="text-[11px] text-slate-500 dark:text-slate-400">${label}</div>
      <div className=${'mt-0.5 font-mono text-sm font-bold tabular sm:text-base ' + (tone === 'up' ? 'text-emerald-500' : tone === 'down' ? 'text-rose-500' : '')}>${value}</div>
      ${hint && html`<div className="text-[10px] text-slate-400">${hint}</div>`}
    </div>`;
}

/** Auswahl eines ETFs/einer Aktie mit Suchfeld */
function AssetPicker({ id, onPick }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const inputRef = useRef(null);
  const asset = getAsset(id);
  const list = useMemo(() => {
    const all = q.trim() ? searchAssets(q) : [...getAssets()].filter((a) => a.type === 'etf' || a.type === 'stock' || a.type === 'crypto').sort((a, b) => (b.mcap ?? 0) - (a.mcap ?? 0));
    return all.slice(0, 8);
  }, [q]);
  const close = () => { setOpen(false); setQ(''); };

  return html`
    <div className="relative">
      <button type="button" onClick=${() => { setOpen(true); setTimeout(() => inputRef.current?.focus(), 30); }} aria-haspopup="listbox"
        className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-left hover:border-indigo-400 dark:border-white/10 dark:bg-white/5">
        ${asset ? html`<${AssetAvatar} asset=${asset} size=${28} />` : html`<span className="h-7 w-7 rounded-lg bg-slate-200 dark:bg-white/10" />`}
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">${asset ? asset.name : 'Auswählen …'}</span>
        <${Icon} name="ChevronDown" size=${14} className="shrink-0 text-slate-400" />
      </button>
      ${open && html`
        <div className="fixed inset-0 z-40" onClick=${close} />
        <div className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-slate-900" role="listbox">
          <input ref=${inputRef} value=${q} onChange=${(e) => setQ(e.target.value)} placeholder="Suchen, z. B. MSCI, Apple, Bitcoin" aria-label="Wertpapier suchen"
            onKeyDown=${(e) => { if (e.key === 'Escape') close(); if (e.key === 'Enter' && list[0]) { onPick(list[0].id); close(); } }}
            className="w-full border-b border-slate-200 bg-transparent px-3 py-2 text-sm outline-none dark:border-white/10" />
          <div className="max-h-64 overflow-y-auto p-1">
            ${list.length === 0 && html`<div className="px-3 py-4 text-center text-sm text-slate-500">Nichts gefunden</div>`}
            ${list.map((a) => html`<button key=${a.id} type="button" role="option" aria-selected=${a.id === id} onClick=${() => { onPick(a.id); close(); }}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-white/5">
              <${AssetAvatar} asset=${a} size=${26} />
              <span className="min-w-0 flex-1 truncate text-sm">${a.name}</span>
              <${TypeBadge} type=${a.type} />
            </button>`)}
          </div>
        </div>`}
    </div>`;
}

/** Verlaufs-Chart: eingezahlt vs. Vermögen (3 Szenarien) */
function GrowthChart({ sc, real, inflation, years, infl }) {
  const [hover, setHover] = useState(null);
  const svgRef = useRef(null);
  const W = 760, H = 300, PT = 14, PB = 28;
  const adj = (p) => (inflation ? realValue(p.value, infl, p.year) : p.value);
  const high = sc.high.points.map(adj), mid = sc.mid.points.map(adj), low = sc.low.points.map(adj);
  const dep = sc.mid.points.map((p) => p.deposits);
  const max = Math.max(...high, ...dep, 1) * 1.05;
  const tickVals = Array.from({ length: 5 }, (_, i) => (max * (i + 0.5)) / 5);
  const PR = Math.max(56, Math.max(...tickVals.map((v) => compactEuro(v).length)) * 7 + 12);
  const x = (yr) => (yr / years) * (W - PR);
  const y = (v) => PT + (1 - v / max) * (H - PT - PB);
  const path = (arr) => arr.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const area = (arr) => path(arr) + `L${x(arr.length - 1)},${y(0)}L0,${y(0)}Z`;
  const step = years <= 10 ? 1 : years <= 20 ? 2 : years <= 40 ? 5 : 10;

  const onMove = (e) => {
    const rect = svgRef.current.getBoundingClientRect();
    const px = (((e.touches?.[0]?.clientX ?? e.clientX) - rect.left) / rect.width) * W;
    setHover(clampNum(Math.round((px / (W - PR)) * years), 0, years));
  };
  const h = hover;

  return html`
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Entwicklung</h2>
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5"><span className="h-2 w-3 rounded-sm bg-slate-400/60" /> Eingezahlt</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-emerald-500" /> Erwartet</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 rounded border-t border-dashed border-slate-400" /> Spanne</span>
        </div>
      </div>
      <div className="mb-1 min-h-[20px] font-mono text-xs text-slate-500">
        ${h != null ? html`<span>Jahr ${h}: <b className="text-emerald-500">${euro(mid[h])}</b> · eingezahlt ${euro(dep[h])} · Spanne ${euro(low[h])}–${euro(high[h])}</span>` : html`<span className="text-slate-400">Fahre über den Chart für einzelne Jahre</span>`}
      </div>
      <svg ref=${svgRef} viewBox=${`0 0 ${W} ${H}`} className="w-full touch-pan-y select-none" role="img" aria-label="Vermögensentwicklung über die Laufzeit"
        onMouseMove=${onMove} onTouchMove=${onMove} onMouseLeave=${() => setHover(null)} onTouchEnd=${() => setHover(null)}>
        <defs>
          <linearGradient id="wc-mid" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#10b981" stopOpacity="0.35" /><stop offset="100%" stopColor="#10b981" stopOpacity="0" /></linearGradient>
        </defs>
        ${tickVals.map((v, i) => html`<g key=${i}>
          <line x1="0" x2=${W - PR} y1=${y(v)} y2=${y(v)} className="stroke-slate-200 dark:stroke-white/5" />
          <text x=${W - PR + 8} y=${y(v) + 4} className="fill-slate-400" style=${{ font: '500 11px Geist Mono, monospace' }}>${compactEuro(v)}</text>
        </g>`)}
        ${Array.from({ length: Math.floor(years / step) + 1 }, (_, i) => i * step).map((yr) => html`
          <text key=${yr} x=${x(yr)} y=${H - 8} textAnchor=${yr === 0 ? 'start' : 'middle'} className="fill-slate-400" style=${{ font: '500 11px Geist, sans-serif' }}>${yr === 0 ? 'Heute' : yr + ' J'}</text>`)}
        <path d=${area(dep)} className="fill-slate-400/20" />
        <path d=${path(dep)} fill="none" className="stroke-slate-400" strokeWidth="1.5" />
        <path d=${area(mid)} fill="url(#wc-mid)" />
        <path d=${path(high)} fill="none" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="5 4" />
        <path d=${path(low)} fill="none" stroke="#f59e0b" strokeWidth="1.5" strokeDasharray="5 4" />
        <path d=${path(mid)} fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinejoin="round" />
        ${h != null && html`<g>
          <line x1=${x(h)} x2=${x(h)} y1=${PT} y2=${H - PB} className="stroke-slate-400 dark:stroke-white/30" strokeDasharray="3 3" />
          <circle cx=${x(h)} cy=${y(mid[h])} r="5" fill="#10b981" className="stroke-white dark:stroke-slate-950" strokeWidth="2.5" />
        </g>`}
      </svg>
    </div>`;
}
