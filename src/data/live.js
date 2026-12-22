// =====================================================================
//  LIVE-DATEN: Echtzeit-Kurse & Intraday-Kerzen (M1, M5, M15, H1, H4, D1)
// ---------------------------------------------------------------------
//  Krypto  → Binance (REST + WebSocket, kein Key, CORS-freundlich)
//            Fallback: Coinbase Exchange (REST)
//  Aktien/ETFs → Twelve Data (kostenloser API-Key, 8 Anfragen/Minute,
//            800/Tag). Der Key wird NUR lokal im Browser gespeichert.
// =====================================================================
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

export const INTERVALS = [
  { id: '1m', label: 'M1', binance: '1m', td: '1min', cb: 60, ms: 60e3 },
  { id: '5m', label: 'M5', binance: '5m', td: '5min', cb: 300, ms: 300e3 },
  { id: '15m', label: 'M15', binance: '15m', td: '15min', cb: 900, ms: 900e3 },
  { id: '1h', label: 'H1', binance: '1h', td: '1h', cb: 3600, ms: 3600e3 },
  { id: '4h', label: 'H4', binance: '4h', td: '4h', cb: 3600, group: 4, ms: 14400e3 },
  { id: '1d', label: 'D1', binance: '1d', td: '1day', cb: 86400, ms: 86400e3 },
];

// ---------------------------------------------------------------------
//  Twelve-Data-Key (lokal gespeichert)
// ---------------------------------------------------------------------
const TD_KEY = 'marktpuls-td-key';
const keyListeners = new Set();
export const getTdKey = () => { try { return localStorage.getItem(TD_KEY) || ''; } catch { return ''; } };
export function setTdKey(k) {
  try { k ? localStorage.setItem(TD_KEY, k.trim()) : localStorage.removeItem(TD_KEY); } catch { /* ignore */ }
  keyListeners.forEach((l) => l());
}
export const openSettings = () => window.dispatchEvent(new Event('marktpuls:settings'));
export const useTdKey = () => useSyncExternalStore((l) => { keyListeners.add(l); return () => keyListeners.delete(l); }, getTdKey);

// ---------------------------------------------------------------------
//  Quelle bestimmen
// ---------------------------------------------------------------------
export const binanceSymbol = (asset) => `${asset.symbol.toUpperCase()}USDT`;
const tdSymbol = (asset) => asset.td ?? asset.symbol.replace('-', '.');

export function liveSource(asset) {
  if (asset.type === 'crypto') return 'binance';
  if (asset.type === 'commodity' && !asset.td) return null; // Kürzel wie „HG“ gehören bei Twelve Data zu Firmen
  if (getTdKey() && !/\.(DE|AS|PA|CO|SW)$/i.test(asset.symbol)) return 'twelvedata'; // EU-Börsen: nur Bezahl-Tarif
  return null;
}

// ---------------------------------------------------------------------
//  Kerzen laden (REST)
// ---------------------------------------------------------------------
async function json(url) {
  const r = await fetch(url);
  if (r.status === 429) throw new Error('Abruf-Limit erreicht – bitte einen Moment warten.');
  if (!r.ok) throw new Error(`Datenquelle antwortet nicht (HTTP ${r.status}).`);
  return r.json();
}

/** Kürzel sind bei Krypto nicht eindeutig: Passt der Kurs gar nicht, gehört er zu einem anderen Coin. */
const plausible = (price, asset) => !(asset.stats?.last > 0) || (price / asset.stats.last < 3 && price / asset.stats.last > 1 / 3);

/** n Kerzen zu einer zusammenfassen (Coinbase kennt keine 4-Stunden-Kerzen) */
function groupCandles(list, ms) {
  const out = [];
  for (const k of list) {
    const t = Math.floor(k.t / ms) * ms, g = out.at(-1);
    if (g?.t === t) { g.h = Math.max(g.h, k.h); g.l = Math.min(g.l, k.l); g.c = k.c; g.v += k.v; } else out.push({ ...k, t });
  }
  return out;
}

export async function fetchCandles(asset, intervalId, limit = 300) {
  const iv = INTERVALS.find((i) => i.id === intervalId);
  if (asset.type === 'crypto') {
    try {
      const rows = await json(`https://api.binance.com/api/v3/klines?symbol=${binanceSymbol(asset)}&interval=${iv.binance}&limit=${limit}`);
      if (rows.length && !plausible(+rows.at(-1)[4], asset)) throw new Error('Für diesen Coin gibt es keine passenden Live-Kerzen.');
      return { source: 'Binance', candles: rows.map((k) => ({ t: k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5] })) };
    } catch (e) {
      // Fallback: Coinbase (z. B. wenn Binance regional gesperrt ist oder das Paar dort fehlt)
      const rows = await json(`https://api.exchange.coinbase.com/products/${asset.symbol.toUpperCase()}-USD/candles?granularity=${iv.cb}`);
      if (!Array.isArray(rows) || !rows.length) throw e;
      if (!plausible(rows[0][4], asset)) throw e;
      const candles = rows.reverse().map((k) => ({ t: k[0] * 1000, l: k[1], h: k[2], o: k[3], c: k[4], v: k[5] }));
      return { source: 'Coinbase', candles: iv.group ? groupCandles(candles, iv.ms) : candles };
    }
  }
  const key = getTdKey();
  if (!key) throw new Error('NO_KEY');
  const d = await json(`https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(tdSymbol(asset))}${asset.mic ? `&mic_code=${asset.mic}` : ''}&interval=${iv.td}&outputsize=${Math.min(limit, 500)}&timezone=UTC&apikey=${encodeURIComponent(key)}`);
  if (d.status === 'error') throw new Error(d.message?.includes('API key') ? 'Ungültiger Twelve-Data-Key.' : d.message || 'Twelve Data: Fehler');
  return {
    source: 'Twelve Data',
    candles: d.values.reverse().map((v) => ({ t: Date.parse(v.datetime.length > 10 ? v.datetime.replace(' ', 'T') + 'Z' : v.datetime), o: +v.open, h: +v.high, l: +v.low, c: +v.close, v: +(v.volume || 0) })),
  };
}

// ---------------------------------------------------------------------
//  Live-Kerzen: REST-Historie + WebSocket (Krypto) bzw. Polling (Aktien)
// ---------------------------------------------------------------------
const candleCache = new Map(); // "assetId|interval" → { candles, source } – schneller Intervall-Wechsel

export function useLiveCandles(asset, intervalId, enabled = true, refreshKey = '') {
  const [state, setState] = useState({ candles: [], loading: true, error: null, source: null, connected: false });
  const wsRef = useRef(null);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false, timer = null;
    const ck = `${asset.id}|${intervalId}`;
    const cached = candleCache.get(ck);
    // Bis frische Daten da sind: Cache zeigen – sonst die bisherigen Kerzen stehen lassen (kein leerer Chart)
    setState((s) => cached
      ? { candles: cached.candles, loading: true, error: null, source: cached.source, connected: false }
      : { ...s, loading: true, error: null, connected: false });

    const merge = (c) => setState((s) => {
      const list = s.candles.slice();
      const last = list[list.length - 1];
      if (last && last.t === c.t) list[list.length - 1] = c;
      else if (!last || c.t > last.t) { list.push(c); if (list.length > 500) list.shift(); }
      candleCache.set(ck, { candles: list, source: s.source });
      return { ...s, candles: list };
    });

    fetchCandles(asset, intervalId)
      .then(({ candles, source }) => {
        if (cancelled) return;
        candleCache.set(ck, { candles, source });
        setState({ candles, loading: false, error: null, source, connected: false });
        const iv = INTERVALS.find((i) => i.id === intervalId);
        if (asset.type === 'crypto' && source === 'Binance') {
          const ws = new WebSocket(`wss://stream.binance.com:9443/ws/${binanceSymbol(asset).toLowerCase()}@kline_${iv.binance}`);
          wsRef.current = ws;
          ws.onopen = () => !cancelled && setState((s) => ({ ...s, connected: true }));
          ws.onclose = () => !cancelled && setState((s) => ({ ...s, connected: false }));
          ws.onmessage = (ev) => {
            const k = JSON.parse(ev.data).k;
            merge({ t: k.t, o: +k.o, h: +k.h, l: +k.l, c: +k.c, v: +k.v });
          };
        } else {
          // Polling: Krypto-Fallback alle 15 s, Aktien alle 60 s (Free-Limit von Twelve Data)
          const every = asset.type === 'crypto' ? 15e3 : 60e3;
          setState((s) => ({ ...s, connected: true }));
          timer = setInterval(() => {
            fetchCandles(asset, intervalId, 3).then((r) => r.candles.forEach(merge)).catch(() => {});
          }, every);
        }
      })
      .catch((e) => !cancelled && setState({ candles: [], loading: false, error: e.message, source: null, connected: false }));

    return () => {
      cancelled = true;
      clearInterval(timer);
      if (wsRef.current) { wsRef.current.onclose = null; wsRef.current.close(); wsRef.current = null; }
    };
  }, [asset.id, intervalId, enabled, refreshKey]);

  return state;
}

// ---------------------------------------------------------------------
//  Live-Ticker für Listen (alle Kryptos über EINEN WebSocket)
// ---------------------------------------------------------------------
const tickers = new Map();     // BTCUSDT → { price, open, change }
const tickerListeners = new Set();
let tickerWs = null, tickerSymbols = '', snapshot = {};

function emit() { snapshot = Object.fromEntries(tickers); tickerListeners.forEach((l) => l()); }

const requested = new Set();   // alle jemals angefragten Symbole → EIN gemeinsamer Socket
function ensureTickerSocket(newSymbols) {
  newSymbols.forEach((s) => requested.add(s));
  const symbols = [...requested];
  const key = symbols.sort().join(',');
  if (key === tickerSymbols && tickerWs && tickerWs.readyState <= 1) return;
  tickerSymbols = key;
  if (tickerWs) { tickerWs.onclose = null; tickerWs.close(); }
  if (!symbols.length) return;
  const streams = symbols.map((s) => `${s.toLowerCase()}@miniTicker`).join('/');
  tickerWs = new WebSocket(`wss://stream.binance.com:9443/stream?streams=${streams}`);
  let pending = false;
  tickerWs.onmessage = (ev) => {
    const d = JSON.parse(ev.data).data;
    tickers.set(d.s, { price: +d.c, open: +d.o, change: ((+d.c - +d.o) / +d.o) * 100, t: d.E });
    if (!pending) { pending = true; setTimeout(() => { pending = false; emit(); }, 500); } // max. 2 Updates/s
  };
  tickerWs.onclose = () => { tickerWs = null; tickerSymbols = ''; setTimeout(() => tickerListeners.size && ensureTickerSocket([]), 5000); };
}

/** Live-Preise aller übergebenen Krypto-Assets: { [assetId]: { price, change } } */
export function useLiveTickers(assets) {
  const cryptos = assets.filter((a) => a.type === 'crypto');
  const syms = cryptos.map(binanceSymbol);
  const symKey = syms.join(',');
  const snap = useSyncExternalStore((l) => { tickerListeners.add(l); return () => tickerListeners.delete(l); }, () => snapshot);
  useEffect(() => { if (syms.length) ensureTickerSocket(syms); }, [symKey]);
  const out = {};
  for (const a of cryptos) { const t = snap[binanceSymbol(a)]; if (t) out[a.id] = t; }
  return out;
}

/** Asset mit Live-Kurs überlagern (Preis + Tagesveränderung) */
export function withLive(asset, live) {
  const t = live?.[asset.id];
  if (!t || !plausible(t.price, asset)) return asset;
  return { ...asset, stats: { ...asset.stats, last: t.price, change1d: t.change }, liveTick: t.t };
}
