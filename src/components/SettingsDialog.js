import { useEffect, useState } from 'react';
import { html } from '../lib/html.js';
import { getTdKey, setTdKey } from '../data/live.js';
import { Icon } from './Icon.js';

/** Einstellungen: Twelve-Data-Key für Live-Aktienkurse */
export function SettingsDialog({ open, onClose }) {
  const [key, setKey] = useState('');
  const [status, setStatus] = useState(null);

  useEffect(() => { if (open) { setKey(getTdKey()); setStatus(null); } }, [open]);
  useEffect(() => {
    if (!open) return undefined;
    const on = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [open]);

  if (!open) return null;

  const test = async () => {
    setStatus({ kind: 'busy', text: 'Prüfe Key …' });
    try {
      const r = await fetch(`https://api.twelvedata.com/quote?symbol=AAPL&apikey=${encodeURIComponent(key.trim())}`);
      const d = await r.json();
      if (d.status === 'error') throw new Error(d.message);
      setTdKey(key);
      setStatus({ kind: 'ok', text: `Key funktioniert ✓ (Apple: ${Number(d.close).toFixed(2)} $). Gespeichert.` });
    } catch (e) {
      setStatus({ kind: 'err', text: 'Key ungültig oder Limit erreicht: ' + (e.message || '').slice(0, 120) });
    }
  };

  return html`
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="Einstellungen">
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick=${onClose} />
      <div className="pop-in relative w-full max-w-lg rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-2xl dark:bg-slate-900 dark:ring-1 dark:ring-white/10">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold"><${Icon} name="SlidersHorizontal" size=${18} /> Einstellungen</h2>
          <button type="button" onClick=${onClose} className="rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-100 dark:hover:bg-white/5" aria-label="Schließen">✕</button>
        </div>

        <div className="space-y-4 text-sm">
          <div className="rounded-xl bg-emerald-500/10 p-3 text-emerald-700 dark:text-emerald-300">
            <b>Krypto live:</b> funktioniert ohne Einrichtung (Binance-WebSocket, Kerzen M1 bis D1).
          </div>
          <div>
            <label htmlFor="td-key" className="font-semibold">Twelve-Data-API-Key <span className="font-normal text-slate-400">(optional, für Aktien & ETFs live)</span></label>
            <p className="mt-1 text-slate-500 dark:text-slate-400">
              Kostenlos auf <a className="text-indigo-500 underline" href="https://twelvedata.com/pricing" target="_blank" rel="noopener noreferrer">twelvedata.com</a>:
              800 Abrufe pro Tag, US-Aktien & ETFs mit 1-Minuten-Kerzen. Der Key wird nur in diesem Browser gespeichert und nur an Twelve Data geschickt, um Kurse abzurufen.
            </p>
            <div className="mt-2 flex gap-2">
              <input id="td-key" type="password" value=${key} onChange=${(e) => setKey(e.target.value)} placeholder="z. B. 1a2b3c…" autoComplete="off"
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono outline-none focus:border-indigo-400 dark:border-white/10 dark:bg-white/5" />
              <button type="button" onClick=${test} disabled=${!key.trim()}
                className="rounded-xl bg-indigo-500 px-4 py-2 font-semibold text-white hover:bg-indigo-400 disabled:opacity-40">Prüfen & speichern</button>
            </div>
            ${status && html`<p className=${'mt-2 text-xs ' + (status.kind === 'ok' ? 'text-emerald-500' : status.kind === 'err' ? 'text-rose-500' : 'text-slate-500')}>${status.text}</p>`}
            ${getTdKey() && html`<button type="button" onClick=${() => { setTdKey(''); setKey(''); setStatus({ kind: 'ok', text: 'Key entfernt.' }); }}
              className="mt-2 text-xs text-rose-500 hover:underline">Gespeicherten Key löschen</button>`}
          </div>
        </div>
      </div>
    </div>
  `;
}
