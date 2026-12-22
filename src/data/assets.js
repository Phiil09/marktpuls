// =====================================================================
//  Asset-Datenbank für Suche, Screener & Detailansicht
// ---------------------------------------------------------------------
//  Basis: snapshot.js (echte 12-Monats-Kurse, erzeugt von scripts/update_data.py)
//  Live:  Krypto-Kurse über CoinGecko – inkl. Suche über alle Coins mit nennenswertem Handel.
// =====================================================================
import { SNAPSHOT } from './snapshot.js';
import { computeStats, computeSignal } from '../lib/analysis.js';
import { API_CONFIG } from './api.js';
import { getTdKey } from './live.js';

const DAY = 86400000;
const EPOCH = new Date(SNAPSHOT.epoch + 'T00:00:00Z').getTime();

export const TYPE_META = {
  stock: { label: 'Aktie', plural: 'Aktien', icon: 'Building2', market: 'stocks', cls: 'text-sky-500 bg-sky-500/10' },
  etf: { label: 'ETF', plural: 'ETFs', icon: 'Layers', market: 'etfs', cls: 'text-violet-500 bg-violet-500/10' },
  crypto: { label: 'Krypto', plural: 'Krypto', icon: 'Bitcoin', market: 'crypto', cls: 'text-orange-500 bg-orange-500/10' },
  commodity: { label: 'Rohstoff', plural: 'Rohstoffe', icon: 'Gem', market: 'etfs', cls: 'text-amber-500 bg-amber-500/10' },
};

/** Kurse entpacken: t0 + Tagesabstände → [{ t, v }] */
function decode(a) {
  let day = a.t0;
  const series = [{ t: EPOCH + day * DAY, v: a.c[0] }];
  for (let i = 0; i < a.d.length; i++) {
    day += a.d[i];
    series.push({ t: EPOCH + day * DAY, v: a.c[i + 1] });
  }
  // Datenlücken (null/0) entfernen; Börsenwerte haben am Wochenende keine echten Kurse (Spot-Duplikate → „+0,00 %“)
  return series.filter((p) => p.v > 0 && (a.type === 'crypto' || ![0, 6].includes(new Date(p.t).getUTCDay())));
}

/** Asset fertig machen: Reihe, Statistik, Signal */
export function enrich(raw) {
  const asset = { ...raw, series: raw.series ?? decode(raw) };
  if (asset.type === 'crypto' && asset.price && Math.abs(asset.price - asset.series.at(-1).v) / asset.price > 0.0001) {
    asset.series = [...asset.series.slice(0, -1), { ...asset.series.at(-1), v: asset.price }];
  }
  asset.stats = computeStats(asset);
  asset.asOf = asset.series.at(-1).t;
  asset.signal = computeSignal(asset, asset.stats);
  asset.search = `${asset.name} ${asset.symbol} ${asset.sector} ${asset.region} ${asset.kw ?? ''}`.toLowerCase();
  return asset;
}

const ASSETS = SNAPSHOT.assets.filter((a) => a.c?.filter((v) => v > 0).length >= 30).map(enrich);
const BY_ID = new Map(ASSETS.map((a) => [a.id, a]));

export const getAssets = () => ASSETS;
export const getAsset = (id) => BY_ID.get(id);

/** Unscharfe lokale Suche (Name, Symbol, Sektor, Stichwörter) */
export function searchAssets(query, type = 'all') {
  const q = query.trim().toLowerCase();
  let list = type === 'all' ? ASSETS : ASSETS.filter((a) => a.type === type);
  if (!q) return list;
  const words = q.split(/\s+/);
  return list
    .map((a) => {
      let score = 0;
      const sym = a.symbol.toLowerCase(), name = a.name.toLowerCase();
      if (sym === q) score += 100;
      if (name === q) score += 90;
      if (sym.startsWith(q)) score += 50;
      if (name.startsWith(q)) score += 45;
      if (words.every((w) => a.search.includes(w))) score += 20;
      return { a, score };
    })
    .filter((x) => x.score > 0)
    .sort((x, y) => y.score - x.score)
    .map((x) => x.a);
}

export function similarAssets(asset, n = 4) {
  const key = asset.name.toLowerCase().split(/[\s-]+/)[0];
  const related = (a) => a.type === asset.type || (key.length > 3 && a.search.includes(key));
  return ASSETS.filter((a) => a.id !== asset.id && related(a))
    .sort((a, b) => (key.length > 3 && b.search.includes(key)) - (key.length > 3 && a.search.includes(key))
      || (b.type === asset.type) - (a.type === asset.type) || (b.sector === asset.sector) - (a.sector === asset.sector) || (b.mcap ?? 0) - (a.mcap ?? 0))
    .slice(0, n);
}

// ---------------------------------------------------------------------
//  LIVE: Krypto über CoinGecko (CORS-freundlich, kein Key)
// ---------------------------------------------------------------------
const liveCache = new Map();

// Nachgebaute Aktien/ETFs als Token gehören nicht in die Krypto-Liste
const TOKEN_STOCK = /tokeni[sz]ed|ondo|xstock|robinhood token|\(reality\)|\betf\b|\bstock\b|\bshares\b|synthetic|wrapped/i;
const MIN_VOLUME = 1e6; // Dollar Handel pro Tag; darunter ist ein Kurs leicht zu manipulieren

/** Sucht Kryptowährungen auf CoinGecko. Außerhalb der Top 100 nur Coins mit echtem Handel. */
export async function searchCryptoLive(query, signal) {
  const q = query.trim();
  if (q.length < 2) return [];
  const res = await fetch(`${API_CONFIG.coingecko}/search?query=${encodeURIComponent(q)}`, { signal });
  if (res.status === 429) throw new Error('Live-Suche kurz ausgelastet – gleich nochmal versuchen.');
  if (!res.ok) throw new Error('CoinGecko-Suche nicht erreichbar');
  const { coins } = await res.json();
  let hits = coins.filter((c) => c.market_cap_rank && c.market_cap_rank <= 1500 && !TOKEN_STOCK.test(c.name)).slice(0, 12);
  const small = hits.filter((c) => c.market_cap_rank > 100).map((c) => c.id);
  let partial = false;
  if (small.length) {
    // Ohne Antwort (z. B. Abruf-Limit) lieber weglassen als ungeprüft zeigen
    const traded = await fetch(`${API_CONFIG.coingecko}/coins/markets?vs_currency=usd&ids=${small.join(',')}`, { signal })
      .then((r) => { if (!r.ok) throw new Error('limit'); return r.json(); })
      .catch((e) => { if (e.name === 'AbortError') throw e; partial = true; return []; });
    const ok = new Set(traded.filter((m) => m.total_volume >= MIN_VOLUME).map((m) => m.id));
    hits = hits.filter((c) => c.market_cap_rank <= 100 || ok.has(c.id));
    if (partial && !hits.length) throw new Error('Live-Suche kurz ausgelastet – gleich nochmal versuchen.');
  }
  const out = hits.slice(0, 8).map((c) => ({
    id: c.id, symbol: c.symbol, name: c.name, rank: c.market_cap_rank, thumb: c.thumb, type: 'crypto', live: true,
  }));
  return Object.assign(out, { partial }); // partial: nicht zwischenspeichern
}

/** Lädt Kurshistorie + Metadaten eines beliebigen Coins und baut ein vollständiges Asset */
export async function loadCryptoLive(cgId) {
  if (liveCache.has(cgId)) return liveCache.get(cgId);
  const local = ASSETS.find((a) => a.cg === cgId || a.id === cgId);
  const [hist, meta] = await Promise.all([
    fetch(`${API_CONFIG.coingecko}/coins/${cgId}/market_chart?vs_currency=usd&days=365&interval=daily`).then((r) => {
      if (!r.ok) throw new Error(r.status === 429 ? 'CoinGecko-Limit erreicht – bitte kurz warten.' : 'Kursdaten nicht verfügbar');
      return r.json();
    }),
    fetch(`${API_CONFIG.coingecko}/coins/markets?vs_currency=usd&ids=${cgId}`).then((r) => (r.ok ? r.json() : [])),
  ]);
  const m = meta[0] ?? {};
  const series = hist.prices.map(([t, v]) => ({ t, v })).filter((p, i, arr) => p.v > 0 && (i === 0 || p.t - arr[i - 1].t > 3600000));
  if (series.length < 30) throw new Error('Zu wenig Kurshistorie für eine Analyse (unter 30 Tage).');
  const asset = enrich({
    ...(local ?? { id: cgId, type: 'crypto', region: 'Global', sector: 'Kryptowährung', desc: '', exchange: 'CoinGecko', currency: 'USD', cg: cgId }),
    symbol: (m.symbol ?? local?.symbol ?? cgId).toUpperCase(),
    name: m.name ?? local?.name ?? cgId,
    price: m.current_price ?? series.at(-1).v,
    mcap: m.market_cap ?? local?.mcap, rank: m.market_cap_rank ?? local?.rank, ath: m.ath ?? local?.ath, image: m.image,
    series, live: true,
  });
  liveCache.set(cgId, asset);
  return asset;
}

// ---------------------------------------------------------------------
//  WELTWEIT: alle Aktien & ETFs aller Börsen (Twelve Data)
//  Suche: ohne Key. Kurse: mit kostenlosem Key für US-Börsen,
//  andere Börsenplätze nur im Bezahl-Tarif von Twelve Data.
// ---------------------------------------------------------------------
const GLOBAL_KIND = { 'Common Stock': 'stock', 'Depositary Receipt': 'stock', REIT: 'stock', 'Preferred Stock': 'stock', ETF: 'etf', 'Exchange-Traded Note': 'etf' };
const MIC_RANK = { XNYS: 0, XNAS: 0, ARCX: 0, BATS: 0, XNGS: 0, XNMS: 0, XNCM: 0, XASE: 0, XETR: 1, XLON: 2, XAMS: 2, XPAR: 2, XSWX: 2, XMIL: 3 };
const globalMeta = new Map();
const globalSearchCache = new Map();
const COUNTRY_DE = { 'United States': 'USA', Germany: 'Deutschland', 'United Kingdom': 'Großbritannien', Netherlands: 'Niederlande', France: 'Frankreich', Switzerland: 'Schweiz', Italy: 'Italien', Japan: 'Japan', China: 'China', India: 'Indien', Canada: 'Kanada', Spain: 'Spanien', Denmark: 'Dänemark', Sweden: 'Schweden', Austria: 'Österreich', 'Hong Kong': 'Hongkong', 'South Korea': 'Südkorea', Taiwan: 'Taiwan', Australia: 'Australien', Brazil: 'Brasilien' };

/** Sucht in allen Aktien & ETFs weltweit; je Wertpapier nur der beste Börsenplatz (USA > XETRA > Rest) */
export async function searchGlobal(query, signal) {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  if (globalSearchCache.has(q)) return globalSearchCache.get(q);
  const res = await fetch(`https://api.twelvedata.com/symbol_search?symbol=${encodeURIComponent(q)}&outputsize=40`, { signal });
  if (res.status === 429) throw new Error('Weltweite Suche kurz ausgelastet – gleich nochmal versuchen.');
  if (!res.ok) throw new Error('Weltweite Suche nicht erreichbar');
  const { data = [] } = await res.json();
  const groups = new Map();
  for (const d of data) {
    const type = GLOBAL_KIND[d.instrument_type];
    if (!type) continue;
    const key = d.instrument_name.toLowerCase();
    const item = {
      id: `td~${d.symbol}~${d.mic_code}`, symbol: d.symbol, name: d.instrument_name, type, live: true, global: true,
      exchange: d.exchange, mic: d.mic_code, country: COUNTRY_DE[d.country] ?? d.country, currency: d.currency,
      us: d.country === 'United States',
    };
    const g = groups.get(key);
    if (!g) groups.set(key, { best: item, listings: [item] });
    else {
      g.listings.push(item);
      if ((MIC_RANK[item.mic] ?? 9) < (MIC_RANK[g.best.mic] ?? 9)) g.best = item;
    }
  }
  const out = [...groups.values()].map(({ best, listings }) => {
    const item = { ...best, listings: listings.length };
    listings.forEach((l) => globalMeta.set(l.id, { ...l, alternatives: listings }));
    return item;
  });
  out.sort((x, y) => (MIC_RANK[x.mic] ?? 9) - (MIC_RANK[y.mic] ?? 9)); // USA & XETRA zuerst
  globalSearchCache.set(q, out);
  return out;
}

export const getGlobalMeta = (id) => globalMeta.get(id) ?? (() => {
  const [, symbol = id, mic = ''] = id.split('~');
  return { id, symbol, mic, name: symbol, type: 'stock', country: '', exchange: mic };
})();

/** Verfügbare Alternativen aus der eigenen Datenbank (z. B. „FTSE All-World“ → VT) */
export function findAlternatives(name, n = 4) {
  const words = name.toLowerCase().replace(/\(.*?\)/g, ' ').replace(/\b(ucits|etf|acc|dist|distributing|inc|usd|eur|plc|ag|se|sa|ltd|n\.v|class [a-z]|shares|the)\b/g, ' ')
    .split(/[^a-z0-9äöüß&-]+/).filter((w) => w.length > 2);
  for (let k = Math.min(words.length, 4); k >= 1; k--) {
    for (let i = 0; i + k <= words.length; i++) {
      const hits = searchAssets(words.slice(i, i + k).join(' '));
      if (hits.length) return hits.slice(0, n);
    }
  }
  return [];
}

const globalCache = new Map();
/** Lädt 12 Monate Tageskurse für ein Wertpapier aus der weltweiten Suche */
export async function loadGlobalLive(id) {
  if (globalCache.has(id)) return globalCache.get(id);
  // Nach Neuladen oder über einen geteilten Link fehlen Name und Typ → erst nachschlagen (geht ohne Key)
  if (!globalMeta.has(id)) await searchGlobal(getGlobalMeta(id).symbol).catch(() => {});
  const meta = getGlobalMeta(id);
  const key = getTdKey();
  const fail = (code, msg) => Object.assign(new Error(msg ?? code), { code, meta });
  if (!key) throw fail('NO_KEY');
  const r = await fetch(`https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(meta.symbol)}${meta.mic ? `&mic_code=${meta.mic}` : ''}&interval=1day&outputsize=260&apikey=${encodeURIComponent(key)}`);
  if (r.status === 429) throw fail('LIMIT', 'Abruf-Limit von Twelve Data erreicht – bitte eine Minute warten.');
  const d = await r.json();
  if (d.status === 'error') {
    if (/grow|venture|pro plan|upgrad|available starting/i.test(d.message)) throw fail('PAID');
    if (/api ?key/i.test(d.message)) throw fail('BAD_KEY', 'Der Twelve-Data-Key ist ungültig.');
    throw fail('ERROR', d.message || 'Kursdaten nicht verfügbar');
  }
  const type = globalMeta.has(id) ? meta.type : GLOBAL_KIND[d.meta?.type] ?? meta.type;
  const series = d.values.map((v) => ({ t: Date.parse(v.datetime.slice(0, 10) + 'T00:00:00Z'), v: +v.close })).reverse().filter((p) => p.v > 0);
  if (series.length < 30) throw fail('ERROR', 'Zu wenig Kurshistorie für eine Analyse (unter 30 Handelstage).');
  const asset = enrich({
    id, symbol: meta.symbol, name: meta.name, type, region: meta.country || meta.exchange || 'Welt', sector: type === 'etf' ? 'ETF' : 'Aktie',
    desc: `${meta.name} – ${meta.exchange}${meta.country ? ', ' + meta.country : ''}. Live geladen über Twelve Data.`,
    currency: d.meta?.currency ?? meta.currency ?? 'USD', exchange: meta.exchange, td: meta.symbol, mic: meta.mic,
    series, live: true, global: true,
  });
  globalCache.set(id, asset);
  return asset;
}
