# MarktPuls – Markt-Sentiment & Analyse

Web-App, die auf einen Blick zeigt, wie die Stimmung an den Finanzmärkten ist – für **Aktien**, **Krypto** und **ETFs & Rohstoffe** – und die einzelne Werte analysiert.

### Neu in Version 2
- **Suche** (⌘K / Strg+K / „/“ oder der runde Such-Button auf dem Handy): über 60 Aktien, ETFs, Kryptos und Rohstoffe mit **echten Kursen der letzten 12 Monate**. Kryptowährungen werden zusätzlich **live über alle Coins** bei CoinGecko gesucht.
- **Detailseite je Asset:**
  - interaktiver Kurschart (1W–1J, Fadenkreuz, Ø50/Ø200)
  - Performance-Kacheln, Risiko (Volatilität, Max. Rückgang, Sharpe-Ratio, Risikoklasse 1–6)
  - Technik (RSI, gleitende Durchschnitte, 52-Wochen-Spanne)
  - Fundamentaldaten (KGV, Dividende, Analysten-Konsens)
  - Monatsrenditen und ein Rendite-Rechner (Einmalanlage oder Sparplan)
- **MarktPuls-Signal „Kaufen? Ja / Abwarten / Nein“:** ein Score von 0–100 aus 6 transparenten Faktoren mit Pro- und Contra-Argumenten. Die Formeln stehen in `src/lib/analysis.js`.
- **Entdecken (Screener):** Tabelle, sortierbar und filterbar nach Typ und Signal.
- **Watchlist** per Stern.
- **Neues Design:** Glas-Karten, Geist-Schrift, animierter Hintergrund, Tab-Leiste unten auf dem Handy.

> ⚠️ Das Signal ist eine regelbasierte Einschätzung aus historischen Kursen und Kennzahlen. Es ist **keine Anlageberatung** und kennt deine persönliche Situation nicht.

### Neu in Version 3: Live-Kurse und Intraday-Charts
- **Krypto in Echtzeit:** Auf jeder Krypto-Detailseite gibt es den Tab „Live · Intraday“ mit Kerzen in **M1, M5, M15, H1, H4 und D1**.
  - Die Daten kommen über den Binance-WebSocket; die laufende Kerze aktualisiert sich sekündlich.
  - Dazu gibt es Volumen, OHLC-Anzeige, Zoom und den Wechsel zwischen Kerzen und Linie.
  - Fallback ist Coinbase.
  - Preise in Kopfzeile, Screener und Karten ticken live mit (ein gemeinsamer WebSocket).
- **Aktien und ETFs live (optional):** Unter Einstellungen (Regler-Symbol oben rechts) einen kostenlosen **Twelve-Data-API-Key** eintragen (800 Abrufe pro Tag). Dann gibt es M1/M5-Charts für US-Aktien und ETFs, aktualisiert jede Minute. Der Key wird nur im Browser gespeichert. Europäische Börsenplätze bietet Twelve Data nur im Bezahl-Tarif an.
- **Datenstand:** Die Daten stammen aus zwei Quellen.
  - US-Aktien, ETFs und Gold: 12 Monate Tageskurse über Twelve Data.
  - Krypto: über CoinGecko.
  - Europäische Werte (SAP, Siemens, MSCI-World-UCITS …) stehen in `scripts/update_data.py` bereit. Sie kommen über Yahoo dazu, sobald `python3 scripts/update_data.py yahoo` durchläuft (Yahoo drosselt zu häufige Abrufe zeitweise).

### Neu in Version 5: Vermögensrechner (`#/rechner`)
- **Eingaben:** Startkapital, monatliche Sparrate, Laufzeit (1–50 Jahre) und die Auswahl aus allen ETFs, Aktien und Kryptos der Datenbank. Mehrere Positionen mit Anteilen in Prozent sind möglich, dazu Schnellauswahl wie „Welt-ETF“ oder „80 % Welt + 20 % Bitcoin“.
- **Annahmen:** typische Langfrist-Rendite je Anlageklasse, die Rendite der letzten 12 Monate oder eine eigene Zahl. Dazu Kosten pro Jahr, jährliche Steigerung der Sparrate und Inflation.
- **Ergebnis:** Endvermögen, Eingezahltes, Gewinn, Entnahme pro Monat (4-%-Regel), drei Szenarien (vorsichtig, erwartet, optimistisch) und ein Verlaufschart. Die Eingaben bleiben im Browser gespeichert.
- **Wunschvermögen:** Du gibst ein Ziel ein (z. B. 500.000 € in Kaufkraft von heute) und siehst die nötige monatliche Sparrate sowie nach wie vielen Jahren du es mit deiner aktuellen Sparrate schaffst.
- Die Rechenlogik steht in `src/lib/wealth.js`. Alle Renditen sind Annahmen, keine Prognose.

### Neu in Version 4: Weltweite Suche und genauere Charts
- **Alle Börsen weltweit durchsuchen:** Die Suche findet zusätzlich jede Aktie und jeden ETF an allen Börsen (Twelve Data, ohne Key), z. B. „FTSE All World“, „Siemens Energy“ oder „Toyota“.
  - **US-Börsen:** Mit kostenlosem Twelve-Data-Key gibt es die volle Analyse mit Signal, Statistik und Charts.
  - **Andere Börsenplätze** (XETRA, LSE …) sind bei Twelve Data nur im Bezahl-Tarif. Die App schlägt dann das gleiche Wertpapier an einer US-Börse oder eine gleichwertige Alternative vor, z. B. VT für den FTSE All-World.
- **Mehr Märkte in der Datenbank:** Länder- und Regionen-ETFs (Deutschland, UK, Japan, China, Indien, Schwellenländer …), Sektor- und Anleihen-ETFs, internationale Aktien über ihre US-Notierung (SAP, ASML, TSMC, Toyota, Novo Nordisk …) und weitere US-Aktien.
- **1W / 1M / 3M genauer:** 15-Minuten-, Stunden- bzw. 4-Stunden-Kerzen statt Tagesschlusskursen. Bei Krypto kommen sie ohne Key von Binance, bei Aktien und ETFs mit Twelve-Data-Key.

> **Datenqualität:** Die 71 Werte aus Version 4 wurden automatisch auf Konsistenz geprüft (Reihenfolge, Lücken, Hoch/Tief/Schluss). Dazu kamen Stichproben gegen Twelve Data. Fundamentaldaten (KGV, Dividende) fehlen bei den meisten US-Werten, weil Twelve Data sie im Gratis-Tarif nur für wenige Aktien liefert. Das Signal nutzt dann Preisniveau und Marktstimmung.

### Kursdaten aktualisieren
```bash
python3 scripts/update_data.py          # alles (Yahoo Finance und CoinGecko)
python3 scripts/update_data.py krypto   # nur Krypto
python3 scripts/update_data.py yahoo    # nur Aktien, ETFs, Rohstoffe
python3 scripts/update_data.py eu       # nur europäische Werte (XETRA, Euronext, SIX, Kopenhagen)
```
Das Skript schreibt `src/data/snapshot.js`. Neue Werte trägst du oben im Skript in `UNIVERSE` bzw. `CRYPTO` ein. Die kostenlosen Quellen haben Abruf-Limits: Meldet das Skript „Rate-Limit“, behält es die bereits geladenen Daten. Dann einfach später erneut starten.

### Markt-Dashboard (Version 1)
- **Sentiment-Barometer (1–10)** als Tacho: 1–3 rot (Angst) · 4–6 gelb (abwartend) · 7–10 grün (bullisch)
- **KI-Analyse** mit Begründung + 30-Tage-Score-Verlauf
- **Markt-Treiber-Karten** (VIX, Fear & Greed, Zinsen, ETF-Flüsse, On-Chain …): Jede Karte hat einen Teil-Score und ein Gewicht. Gewichtet ergeben sie den Gesamt-Score – so sieht man, *warum* der Score so ist.
- **Market-Mover-News** mit Impact-Tag (Positiv, Negativ, Langfristiges Risiko, Langfristige Chance) und Erklärung „Warum bewegt das den Markt?“, z. B. Quantencomputing und Bitcoin, Fed-Zinsen, KI-Boom
- **Was-wäre-wenn-Simulator** mit 6 Reglern und 5 Szenarien (Stagflation, KI-Superzyklus, Q-Day …)
- **Live-Modus** für Krypto: echte Kurse (CoinGecko) und der echte Crypto Fear & Greed Index (alternative.me), ohne API-Key
- Dark und Light Mode, responsive, als App installierbar (PWA), funktioniert offline mit Demo-Daten

> Keine Anlageberatung. Demo-Daten orientieren sich an der Marktlage Anfang Dezember 2026, die News sind beispielhaft formuliert.

## Starten

Die App braucht **keinen Build-Schritt** und kein Node.js. React, Tailwind und Lucide kommen als ES-Module aus dem CDN.

```bash
cd ~/Documents/Apps/marktpuls
python3 -m http.server 5180
```

Dann **http://localhost:5180** öffnen. Ein direkter Doppelklick auf `index.html` geht nicht, weil ES-Module einen Server brauchen.

**GitHub Pages:** Repo hochladen → Settings → Pages → Branch `main`, Ordner `/`. Fertig.

## Technik

| Bereich | Lösung |
|---|---|
| UI | React 18 (funktionale Komponenten und Hooks), JSX-Syntax über [`htm`](https://github.com/developit/htm), dadurch kein Build nötig |
| Styling | Tailwind CSS (Play CDN), `darkMode: 'class'` |
| Icons | `lucide-react` |
| Charts | eigene SVG-Komponenten (Tacho, Sparklines, Verlauf) |

```
marktpuls/
├── index.html              Import-Map (react, lucide-react, htm) und Tailwind-Konfiguration
├── sw.js, manifest.webmanifest, icon.svg   PWA
└── src/
    ├── main.js             Einstieg
    ├── App.js              Layout und State (Markt, Theme, Live-Modus)
    ├── data/
    │   ├── marketData.js   ⭐ zentrale Datenstruktur (Indizes, KPIs, News, Simulator-Treiber)
    │   ├── api.js          ⭐ Live-APIs und Platzhalter, loadMarket()
    │   ├── snapshot.js     echte Kursdaten (erzeugt von scripts/update_data.py)
    │   └── assets.js       Asset-Datenbank, Suche, Live-Krypto (CoinGecko)
    ├── lib/score.js        Score-Berechnung, Farben, Simulation, KI-Text
    ├── lib/analysis.js     Statistik (Volatilität, RSI, Drawdown …) und Kauf-Signal
    ├── hooks/              useMarketData, useTheme, useStoredState
    └── components/         Header, Barometer, SentimentGauge, KpiCards, NewsFeed, Simulator …
```

**Score-Logik:** `Score = Σ(Teil-Score × Gewicht) / Σ Gewichte` (in `lib/score.js`). Ändern sich KPIs, zum Beispiel durch Live-Daten, ändert sich der Score automatisch mit.

## Live-Daten anbinden

Alle Daten laufen durch **eine** Funktion: `loadMarket(marketId, { live })` in `src/data/api.js`. Sie nimmt die Demo-Daten aus `marketData.js` und legt Live-Werte darüber. Fällt eine Quelle aus, bleibt der Demo-Wert stehen. Die UI muss man dafür nicht anfassen.

### 1. Bereits aktiv: Krypto (ohne Key)
Im Header **„Demo“ → „Live“** klicken. Dann laufen:
- `fetchCryptoMarkets()` → CoinGecko `/coins/markets` (Kurs, 24h, 7-Tage-Sparkline)
- `fetchCryptoFearGreed()` → alternative.me, setzt den Teil-Score des Fear-&-Greed-KPIs (Wert/10)
- `fetchCryptoGlobal()` → BTC-Dominanz

Die Daten werden jede Minute neu geladen.

### 2. Aktien & ETFs
Die meisten Finanz-APIs blockieren Browser-Anfragen (CORS) oder brauchen einen geheimen Key. Deshalb kommt ein **kleiner Proxy** dazwischen, zum Beispiel ein kostenloser Cloudflare Worker:

```js
// worker.js (Cloudflare Worker), der Key liegt als Secret im Worker, nicht im Frontend
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    let target;
    if (url.pathname.startsWith('/yahoo/')) {
      const sym = decodeURIComponent(url.pathname.slice(7));            // z. B. ^GSPC, ^GDAXI, ^VIX, GC=F
      target = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=1mo&interval=1d`;
    } else if (url.pathname === '/news') {
      target = `https://newsapi.org/v2/everything?${url.searchParams}&apiKey=${env.NEWSAPI_KEY}`;
    } else return new Response('Not found', { status: 404 });
    const res = await fetch(target, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    return new Response(res.body, { headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' } });
  },
};
```

Danach in `api.js`:
1. `API_CONFIG.proxy = 'https://dein-worker.workers.dev'`
2. In `fetchIndexViaProxy()` und `fetchNews()` die auskommentierten Zeilen aktivieren und das `throw` entfernen
3. In `loadMarket()` im Block `if (live && marketId !== 'crypto')` die Ergebnisse mergen, so wie es der Krypto-Block vormacht:

```js
const spx = await fetchIndexViaProxy('^GSPC');
Object.assign(market.indices.find((i) => i.id === 'spx'), { ...spx, live: true });

const vix = await fetchIndexViaProxy('^VIX');
const k = market.kpis.find((x) => x.id === 'vix');
Object.assign(k, { value: vix.value, valueText: vix.value.toFixed(1), subScore: Math.max(1, Math.min(10, 12 - vix.value / 3)), live: true });
```

**Alternative ohne Proxy:** Alpha Vantage oder Twelve Data erlauben Browser-Anfragen, haben aber einen Key, der dann öffentlich im Code steht. Das ist nur für private Tests okay (`fetchStockQuote()`).

| Quelle | Wofür | Key | CORS im Browser |
|---|---|---|---|
| CoinGecko | Krypto-Kurse | nein (Demo-Key optional) | ✅ |
| alternative.me | Crypto Fear & Greed | nein | ✅ |
| Alpha Vantage / Twelve Data | Aktien, ETFs, Gold | ja (kostenlos) | ✅ |
| Yahoo Finance | Indizes, VIX, Rohstoffe | nein | ❌ → Proxy |
| NewsAPI / Finnhub / Marketaux | Schlagzeilen | ja | ❌ → Proxy |

### 3. News-Impact und echte KI-Analyse
News-APIs liefern nur Schlagzeilen, keinen Impact-Tag. Den kann ein LLM bestimmen, zum Beispiel Claude über denselben Proxy (Funktion `classifyNewsWithLLM()`). Schicke Schlagzeilen und KPIs mit und lass dir `{ impact, why, scoreEffect }` als JSON zurückgeben. Auch der Text in `buildSummary()` lässt sich so durch eine echte KI-Zusammenfassung ersetzen. Der API-Key gehört **immer** in den Proxy, nie ins Frontend.
