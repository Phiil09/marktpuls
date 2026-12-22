import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { html } from './lib/html.js';
import { App } from './App.js';
import { ErrorBoundary } from './components/ErrorBoundary.js';

createRoot(document.getElementById('root')).render(html`<${StrictMode}><${ErrorBoundary}><${App} /><//><//>`);

// Offline-Fähigkeit / „Zum Home-Bildschirm“ (nur über http(s), nicht file://)
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
