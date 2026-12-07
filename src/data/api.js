// =====================================================================
//  API-Schicht
// ---------------------------------------------------------------------
//  Alle Komponenten bekommen ihre Daten über loadMarket(). Hier – und
//  NUR hier – wird entschieden, ob Demo-Daten oder Live-Daten genutzt werden.
//
//  ✅ Bereits funktionsfähig (CORS-freundlich, kein API-Key nötig):
//     • CoinGecko  – Krypto-Kurse, 24h-Veränderung, 7-Tage-Sparkline
//     • alternative.me – Crypto Fear & Greed Index
//
//  🔌 Vorbereitet (Platzhalter, benötigen API-Key und/oder Proxy):
//     • Alpha Vantage / Twelve Data – Aktien & ETFs
//     • Yahoo Finance – Indizes (nur über eigenen Proxy, CORS-blockiert)
//     • NewsAPI – Schlagzeilen (Free-Plan nur über Server, CORS-blockiert)
//     • LLM (z. B. Claude) – echte KI-Zusammenfassung
//  Siehe README.md → „Live-Daten anbinden“.
// =====================================================================

import { marketData } from './marketData.js';
import { computeScore } from '../lib/score.js';

export const API_CONFIG = {
  coingecko: 'https://api.coingecko.com/api/v3',
  fearGreed: 'https://api.alternative.me/fng/',
  // Eigener Proxy (z. B. Cloudflare Worker), um CORS zu umgehen und API-Keys zu verstecken:
  proxy: '', // z. B. 'https://marktpuls-proxy.<dein-name>.workers.dev'
  // ⚠️ API-Keys NIE im Frontend-Code auf GitHub committen – nur im Proxy hinterlegen!
  alphaVantageKey: '',
  newsApiKey: '',
};

const deepClone = (o) => (typeof structuredClone === 'function' ? structuredClone(o) : JSON.parse(JSON.stringify(o)));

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

/** Lange Kursreihe auf n Punkte verdichten (für Sparklines) */
const downsample = (arr, n = 30) =>
  arr.length <= n ? arr : Array.from({ length: n }, (_, i) => arr[Math.round((i / (n - 1)) * (arr.length - 1))]);

// ---------------------------------------------------------------------
//  ✅ KRYPTO – CoinGecko (live)
// ---------------------------------------------------------------------
export async function fetchCryptoMarkets(ids = ['bitcoin', 'ethereum', 'solana']) {
  const url = `${API_CONFIG.coingecko}/coins/markets?vs_currency=usd&ids=${ids.join(',')}` +
    '&sparkline=true&price_change_percentage=24h';
  const rows = await getJSON(url);
  return rows.map((r) => ({
    id: r.id,
    value: r.current_price,
    change: r.price_change_percentage_24h,
    spark: downsample(r.sparkline_in_7d?.price ?? []),
  }));
}

/** BTC-Dominanz aus den globalen Marktdaten */
export async function fetchCryptoGlobal() {
  const { data } = await getJSON(`${API_CONFIG.coingecko}/global`);
  return { btcDominance: data.market_cap_percentage.btc, totalMarketCap: data.total_market_cap.usd };
}

// ---------------------------------------------------------------------
//  ✅ KRYPTO – Fear & Greed Index (live)
// ---------------------------------------------------------------------
export async function fetchCryptoFearGreed(days = 30) {
  const { data } = await getJSON(`${API_CONFIG.fearGreed}?limit=${days}`);
  return data.map((d) => ({ value: Number(d.value), label: d.value_classification, date: new Date(d.timestamp * 1000) })).reverse();
}

const FNG_DE = {
  'Extreme Fear': 'Extreme Angst', Fear: 'Angst', Neutral: 'Neutral', Greed: 'Gier', 'Extreme Greed': 'Extreme Gier',
};

// ---------------------------------------------------------------------
//  🔌 AKTIEN / ETFs – Platzhalter
// ---------------------------------------------------------------------
/**
 * Alpha Vantage: https://www.alphavantage.co/support/#api-key (kostenloser Key, 25 Abfragen/Tag)
 * Beispiel-Antwort: { "Global Quote": { "05. price": "672.40", "10. change percent": "-2.35%" } }
 * Indizes direkt gibt es dort nicht – nutze ETFs als Stellvertreter: SPY (S&P 500), QQQ (Nasdaq 100), URTH (MSCI World), EXS1.DE (DAX).
 */
export async function fetchStockQuote(symbol) {
  // if (!API_CONFIG.alphaVantageKey) throw new Error('Alpha-Vantage-Key fehlt');
  // const url = `https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=${symbol}&apikey=${API_CONFIG.alphaVantageKey}`;
  // const q = (await getJSON(url))['Global Quote'];
  // return { value: parseFloat(q['05. price']), change: parseFloat(q['10. change percent']) };
  throw new Error(`fetchStockQuote(${symbol}): noch nicht verbunden – siehe README`);
}

/**
 * Yahoo Finance hat keine offizielle API und blockiert Browser-Anfragen (CORS).
 * Lösung: kleiner Proxy, der https://query1.finance.yahoo.com/v8/finance/chart/%5EGSPC?range=1mo&interval=1d abruft.
 */
export async function fetchIndexViaProxy(yahooSymbol /* z. B. '^GSPC', '^GDAXI', '^VIX', 'GC=F' */) {
  // if (!API_CONFIG.proxy) throw new Error('Kein Proxy konfiguriert');
  // const json = await getJSON(`${API_CONFIG.proxy}/yahoo/${encodeURIComponent(yahooSymbol)}`);
  // const r = json.chart.result[0];
  // const closes = r.indicators.quote[0].close.filter(Boolean);
  // const last = closes.at(-1), prev = closes.at(-2);
  // return { value: last, change: ((last - prev) / prev) * 100, spark: downsample(closes) };
  throw new Error(`fetchIndexViaProxy(${yahooSymbol}): noch nicht verbunden – siehe README`);
}

// ---------------------------------------------------------------------
//  🔌 NEWS – Platzhalter
// ---------------------------------------------------------------------
/**
 * NewsAPI (https://newsapi.org) erlaubt Browser-Anfragen im Free-Plan nur von localhost.
 * Für den Live-Betrieb über den Proxy abrufen. Alternativen: Finnhub, Marketaux, GNews.
 * Impact-Tag & Begründung kommen NICHT von der News-API – die müssen klassifiziert werden
 * (Regeln/Schlagwörter oder ein LLM, siehe classifyNewsWithLLM).
 */
export async function fetchNews(marketId) {
  // const q = { stocks: 'stock market OR Fed OR earnings', crypto: 'bitcoin OR crypto OR quantum', etfs: 'ETF OR gold OR oil' }[marketId];
  // const json = await getJSON(`${API_CONFIG.proxy}/news?q=${encodeURIComponent(q)}&language=de`);
  // return json.articles.map((a, i) => ({ id: a.url, title: a.title, summary: a.description, source: a.source.name,
  //   publishedAt: a.publishedAt, url: a.url, impact: 'neutral', scoreEffect: 0, category: 'News', horizon: '–' }));
  throw new Error(`fetchNews(${marketId}): noch nicht verbunden – siehe README`);
}

/**
 * Echte KI-Analyse: Kennzahlen + Schlagzeilen an ein LLM schicken (immer über den Proxy,
 * damit der API-Key geheim bleibt) und Zusammenfassung bzw. Impact-Klassifizierung zurückbekommen.
 */
export async function classifyNewsWithLLM(/* articles, marketId */) {
  // POST `${API_CONFIG.proxy}/analyze`  → { summary, news: [{ id, impact, why, scoreEffect }] }
  throw new Error('classifyNewsWithLLM: noch nicht verbunden – siehe README');
}

// ---------------------------------------------------------------------
//  Zentraler Einstiegspunkt
// ---------------------------------------------------------------------
/**
 * Liefert die Daten eines Marktes. Mit { live: true } werden – wo möglich –
 * Live-Daten über die Demo-Daten gelegt. Schlägt eine Quelle fehl, bleibt der
 * Demo-Wert stehen (graceful fallback) und der Fehler wird gemeldet.
 */
export async function loadMarket(marketId, { live = false } = {}) {
  const market = deepClone(marketData[marketId]);
  const errors = [];
  const liveSources = [];

  if (live && marketId === 'crypto') {
    const [prices, fng, global] = await Promise.allSettled([
      fetchCryptoMarkets(), fetchCryptoFearGreed(30), fetchCryptoGlobal(),
    ]);

    if (prices.status === 'fulfilled') {
      for (const p of prices.value) {
        const idx = market.indices.find((i) => i.id === p.id);
        if (idx && p.value) Object.assign(idx, { value: p.value, change: p.change, spark: p.spark.length ? p.spark : idx.spark, live: true });
      }
      liveSources.push('CoinGecko');
    } else errors.push(prices.reason?.message);

    if (fng.status === 'fulfilled' && fng.value.length) {
      const list = fng.value;
      const now = list[list.length - 1];
      const prev = list[list.length - 2] ?? now;
      const k = market.kpis.find((x) => x.id === 'feargreed');
      Object.assign(k, {
        value: now.value, valueText: `${now.value} / 100`, status: FNG_DE[now.label] ?? now.label,
        delta: now.value - prev.value, subScore: Math.max(1, Math.min(10, now.value / 10)),
        spark: list.map((d) => d.value), live: true,
      });
      liveSources.push('alternative.me');
    } else if (fng.status === 'rejected') errors.push(fng.reason?.message);

    if (global.status === 'fulfilled') {
      const k = market.kpis.find((x) => x.id === 'dominance');
      const d = global.value.btcDominance;
      Object.assign(k, { value: d, valueText: `${d.toFixed(1).replace('.', ',')} %`, live: true });
    } else errors.push(global.reason?.message);
  }

  if (live && marketId !== 'crypto') {
    // Hier später: fetchIndexViaProxy / fetchStockQuote / fetchNews aufrufen und mergen.
    errors.push('Für Aktien & ETFs ist noch keine Live-Quelle verbunden (API-Key/Proxy nötig) – es werden Demo-Daten angezeigt.');
  }

  // Score aus den (ggf. live aktualisierten) Kennzahlen berechnen
  market.score = computeScore(market.kpis);
  market.history[market.history.length - 1].score = market.score;
  market.isLive = liveSources.length > 0;
  market.liveSources = liveSources;
  market.updatedAt = new Date().toISOString();
  return { market, errors: errors.filter(Boolean) };
}
