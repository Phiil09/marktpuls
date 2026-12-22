// Offene Schnittstellen ohne Key (CORS-freundlich). Kurse: assets.js und live.js.
export const API_CONFIG = {
  coingecko: 'https://api.coingecko.com/api/v3',
  fearGreed: 'https://api.alternative.me/fng/',
};

async function getJSON(url, { timeout = 8000 } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status} bei ${new URL(url).hostname}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

/** Crypto Fear & Greed Index von alternative.me (0–100) */
export async function fetchCryptoFearGreed(days = 30) {
  const { data } = await getJSON(`${API_CONFIG.fearGreed}?limit=${days}`);
  return data.map((d) => ({ value: Number(d.value), label: d.value_classification, date: new Date(d.timestamp * 1000) })).reverse();
}

