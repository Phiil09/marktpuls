import { useEffect, useState } from 'react';

/**
 * Minimaler Hash-Router (funktioniert auch auf GitHub Pages ohne Server-Konfiguration).
 *   #/                 → Übersicht
 *   #/entdecken        → Screener
 *   #/watchlist        → Watchlist
 *   #/asset/<id>       → Detailansicht
 *   #/asset/<id>?live  → Detailansicht, Daten live laden (Krypto)
 */
function parse() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, query = ''] = raw.split('?');
  const parts = path.split('/').filter(Boolean);
  return { page: parts[0] || 'home', param: parts[1] ? decodeURIComponent(parts[1]) : null, query: new URLSearchParams(query) };
}

export function useRoute() {
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const on = () => { setRoute(parse()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export const navigate = (path) => { location.hash = '#/' + path.replace(/^\//, ''); };
export const assetHref = (asset) => `#/asset/${encodeURIComponent(asset.id)}${asset.live && !asset.series ? '?live' : ''}`;
