# MarktPuls: Chancen und Risiken von Aktien, ETFs, Krypto und Rohstoffen

Online: https://phiil09.github.io/marktpuls/

### Neu in Version 6: geprüftes Modell statt altem Kaufsignal

- **Kaufen, ja oder nein?** Du wählst die Haltedauer (1 bis 15 Jahre). Die App zeigt die Chance auf ein Plus, eine Spanne für 1.000 € und das Minus, das du zwischendurch aushalten musst.
- **Das alte Signal ist weg.** Es beruhte auf Trend, Momentum und RSI. Im Test an 49 US-Branchen und dem US-Markt hatte es keinen Nutzen.
- **Das neue Modell** steht in `src/lib/forecast.js`. Es nutzt feste, vorsichtige Renditeannahmen und die gemessene Schwankung.
- **Methodik-Seite** (`#/methodik`) mit Testergebnissen, Grenzen und Quellen.
- **Keine Demo-Daten mehr.** Die Marktlage wird aus den echten Kursen berechnet. Statt Beispiel-News gibt es Studienergebnisse mit Quelle.

> Modellrechnung, keine Garantie und keine persönliche Anlageberatung.

### Test nachrechnen (macOS)

In `scripts/backtest/data/` gehören vier Dateien: `F-F_Research_Data_Factors_daily.csv` und `49_Industry_Portfolios_Daily.csv` aus der [Kenneth French Data Library](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html) sowie `btc.csv` und `eth.csv` von [Coin Metrics](https://github.com/coinmetrics/data).

```bash
python3 scripts/backtest/prepare.py && cd scripts/backtest && /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc -m run.js > ../../src/data/evidence.js
```

Der Test des alten Kaufsignals läuft genauso mit `altes-signal.js`.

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

> **Datenqualität:** Die 71 Werte aus Version 4 wurden automatisch auf Konsistenz geprüft (Reihenfolge, Lücken, Hoch/Tief/Schluss). Dazu kamen Stichproben gegen Twelve Data. Fundamentaldaten (KGV, Dividende) fehlen bei den meisten US-Werten, weil Twelve Data sie im Gratis-Tarif nur für wenige Aktien liefert.

### Kursdaten aktualisieren
```bash
python3 scripts/update_data.py          # alles (Yahoo Finance und CoinGecko)
python3 scripts/update_data.py krypto   # nur Krypto
python3 scripts/update_data.py yahoo    # nur Aktien, ETFs, Rohstoffe
python3 scripts/update_data.py eu       # nur europäische Werte (XETRA, Euronext, SIX, Kopenhagen)
```
Das Skript schreibt `src/data/snapshot.js`. Neue Werte trägst du oben im Skript in `UNIVERSE` bzw. `CRYPTO` ein. Die kostenlosen Quellen haben Abruf-Limits: Meldet das Skript „Rate-Limit“, behält es die bereits geladenen Daten. Dann einfach später erneut starten.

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
    ├── App.js              Layout und State (Theme, Suche)
    ├── data/
    │   ├── marketData.js   Marktlage, aus echten Kursen berechnet
    │   ├── api.js          Krypto-Stimmung (alternative.me)
    │   ├── facts.js        Studienergebnisse mit Quellen
    │   ├── evidence.js     Testergebnisse des Modells
    │   ├── snapshot.js     echte Kursdaten (erzeugt von scripts/update_data.py)
    │   └── assets.js       Asset-Datenbank, Suche, Live-Krypto (CoinGecko)
    ├── lib/score.js        Score-Berechnung, Farben, Gedankenspiel
    ├── lib/forecast.js     ⭐ Chancen-Modell
    ├── lib/analysis.js     Statistik (Volatilität, RSI, Drawdown …) und Einschätzung
    ├── hooks/              useHorizon, useTheme, useStoredState
    └── components/         Header, Barometer, SentimentGauge, KpiCards, Facts, Methodik, Simulator …
```

**Score-Logik:** `Score = Σ(Teil-Score × Gewicht) / Σ Gewichte` (in `lib/score.js`). Er beschreibt die Marktlage und fließt nicht in die Einschätzung ein.

## Datenquellen

| Quelle | Wofür | Key nötig |
|---|---|---|
| Twelve Data | US-Aktien und ETFs, weltweite Suche | Suche nein, Kurse ja (kostenlos) |
| Binance, Coinbase | Krypto live | nein |
| CoinGecko | Krypto-Verlauf und -Suche | nein |
| alternative.me | Krypto-Stimmung | nein |
