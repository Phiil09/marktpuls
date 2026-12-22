import { Component } from 'react';
import { html } from '../lib/html.js';

const FLAG = 'marktpuls-repair';

/** Lädt alle eigenen Dateien frisch vom Server und startet neu (hilft, wenn nach einem Update alte Dateien im Browser liegen) */
async function repair() {
  const own = performance.getEntriesByType('resource').map((r) => r.name).filter((u) => u.startsWith(location.origin));
  await Promise.allSettled([...new Set(own)].map((u) => fetch(u, { cache: 'reload' })));
  location.reload();
}

/** Fängt Abstürze ab: erst einmal automatisch reparieren, danach eine Meldung statt einer leeren Seite */
export class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { failed: false }; }

  static getDerivedStateFromError() { return { failed: true }; }

  componentDidCatch(error) {
    console.error(error);
    let last = 0;
    try { last = +sessionStorage.getItem(FLAG) || 0; sessionStorage.setItem(FLAG, Date.now()); } catch { last = Date.now(); }
    if (Date.now() - last > 60000) repair();
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return html`
      <div className="mx-auto max-w-md px-6 pt-32 text-center">
        <h1 className="text-xl font-bold">Da ist etwas schiefgelaufen</h1>
        <p className="mt-2 text-slate-500 dark:text-slate-400">Meist hilft es, die Seite neu zu laden.</p>
        <button type="button" onClick=${() => { location.hash = '#/'; repair(); }} className="mt-5 rounded-xl bg-indigo-500 px-4 py-2 font-semibold text-white">Neu laden</button>
      </div>`;
  }
}
