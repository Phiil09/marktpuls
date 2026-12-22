#!/usr/bin/env python3
"""
MarktPuls – Daten-Snapshot aktualisieren
=========================================
Lädt echte Kursverläufe (12 Monate, täglich) und Kennzahlen für alle Assets
der Suche und schreibt sie nach src/data/snapshot.js.

  Aktien, ETFs, Rohstoffe → Yahoo Finance (inoffizielle Endpunkte, kein Key)
  Krypto                  → CoinGecko (kein Key)

Aufruf (aus dem Ordner marktpuls):   python3 scripts/update_data.py          (alles)
                                     python3 scripts/update_data.py krypto   (nur Krypto)
Nutzt `curl` statt Python-SSL (funktioniert auch ohne installierte Python-Zertifikate).
Neue Assets einfach unten in UNIVERSE / CRYPTO ergänzen.
"""
import json, subprocess, sys, time, tempfile, os, datetime, math

OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'data', 'snapshot.js')
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36'
COOKIES = tempfile.NamedTemporaryFile(delete=False).name

# (Yahoo-Symbol, Typ, Name, Region, Sektor/Kategorie, Kurzbeschreibung, Suchbegriffe)
UNIVERSE = [
    # --- US-Aktien ---
    ('AAPL', 'stock', 'Apple', 'USA', 'Technologie', 'iPhone, Mac und Services-Ökosystem mit hoher Kundenbindung.', 'iphone'),
    ('MSFT', 'stock', 'Microsoft', 'USA', 'Technologie', 'Cloud (Azure), Office und führender KI-Partner.', 'azure windows'),
    ('NVDA', 'stock', 'Nvidia', 'USA', 'Halbleiter', 'Marktführer bei KI-Chips (GPUs) für Rechenzentren.', 'gpu ki chips'),
    ('AMZN', 'stock', 'Amazon', 'USA', 'Konsum / Cloud', 'Onlinehandel und größter Cloud-Anbieter (AWS).', 'aws'),
    ('GOOGL', 'stock', 'Alphabet (Google)', 'USA', 'Kommunikation', 'Suche, YouTube, Google Cloud und Quantencomputing-Forschung.', 'google youtube'),
    ('META', 'stock', 'Meta Platforms', 'USA', 'Kommunikation', 'Facebook, Instagram, WhatsApp und KI-Investitionen.', 'facebook instagram'),
    ('TSLA', 'stock', 'Tesla', 'USA', 'Automobil', 'Elektroautos, Energiespeicher und Robotik – sehr volatil.', 'elektroauto'),
    ('AVGO', 'stock', 'Broadcom', 'USA', 'Halbleiter', 'Netzwerk-Chips und maßgeschneiderte KI-Beschleuniger.', ''),
    ('AMD', 'stock', 'AMD', 'USA', 'Halbleiter', 'Prozessoren und KI-Beschleuniger, Konkurrent von Nvidia.', 'ryzen'),
    ('NFLX', 'stock', 'Netflix', 'USA', 'Kommunikation', 'Weltweit größter Streaming-Dienst.', 'streaming'),
    ('PLTR', 'stock', 'Palantir', 'USA', 'Software', 'Datenanalyse-Software für Behörden und Unternehmen.', ''),
    ('JPM', 'stock', 'JPMorgan Chase', 'USA', 'Banken', 'Größte US-Bank, Barometer für die Finanzbranche.', 'bank'),
    ('V', 'stock', 'Visa', 'USA', 'Finanzen', 'Globales Zahlungsnetzwerk mit hohen Margen.', 'kreditkarte'),
    ('BRK-B', 'stock', 'Berkshire Hathaway', 'USA', 'Finanzen', 'Beteiligungsholding, von Warren Buffett aufgebaut. Seit 2026 führt sie Greg Abel.', 'buffett'),
    ('LLY', 'stock', 'Eli Lilly', 'USA', 'Pharma', 'Pharmakonzern, führend bei Abnehm-Medikamenten.', 'abnehmspritze'),
    ('JNJ', 'stock', 'Johnson & Johnson', 'USA', 'Pharma', 'Defensiver Gesundheitskonzern mit langer Dividendenhistorie.', ''),
    ('KO', 'stock', 'Coca-Cola', 'USA', 'Basiskonsum', 'Defensiver Dividendenwert mit globaler Marke.', 'cola'),
    ('IBM', 'stock', 'IBM', 'USA', 'Technologie', 'IT-Dienstleister und Pionier im Quantencomputing.', 'quanten'),
    ('IONQ', 'stock', 'IonQ', 'USA', 'Quantencomputing', 'Reiner Quantencomputer-Wert – extrem spekulativ.', 'quanten quantum'),
    ('COIN', 'stock', 'Coinbase', 'USA', 'Krypto-Börse', 'Größte US-Kryptobörse, stark an Bitcoin gekoppelt.', 'krypto'),
    ('MSTR', 'stock', 'Strategy (MicroStrategy)', 'USA', 'Bitcoin-Treasury', 'Hält über 850.000 Bitcoin (Dezember 2026) – gehebelte BTC-Wette.', 'microstrategy bitcoin'),
    # --- Europa ---
    ('SAP.DE', 'stock', 'SAP', 'Deutschland', 'Software', 'Europas größter Softwarekonzern (Unternehmenssoftware, Cloud).', ''),
    ('SIE.DE', 'stock', 'Siemens', 'Deutschland', 'Industrie', 'Automatisierung, Digitalisierung und Infrastruktur.', ''),
    ('ALV.DE', 'stock', 'Allianz', 'Deutschland', 'Versicherung', 'Einer der größten Versicherer der Welt, solide Dividende.', ''),
    ('RHM.DE', 'stock', 'Rheinmetall', 'Deutschland', 'Rüstung', 'Rüstungskonzern, profitiert von höheren Verteidigungsbudgets.', 'ruestung'),
    ('DTE.DE', 'stock', 'Deutsche Telekom', 'Deutschland', 'Telekommunikation', 'Telekom-Riese mit Mehrheit an T-Mobile US.', 'telekom'),
    ('MBG.DE', 'stock', 'Mercedes-Benz', 'Deutschland', 'Automobil', 'Premium-Autobauer, hohe Dividende, China-abhängig.', 'mercedes daimler'),
    ('BMW.DE', 'stock', 'BMW', 'Deutschland', 'Automobil', 'Premium-Autobauer mit starker Bilanz.', ''),
    ('BAS.DE', 'stock', 'BASF', 'Deutschland', 'Chemie', 'Weltgrößter Chemiekonzern, energiepreisabhängig.', ''),
    ('ASML.AS', 'stock', 'ASML', 'Niederlande', 'Halbleiter', 'Monopol bei EUV-Lithografie-Maschinen für Chips.', ''),
    ('MC.PA', 'stock', 'LVMH', 'Frankreich', 'Luxusgüter', 'Weltgrößter Luxuskonzern (Louis Vuitton, Dior, Moët).', 'louis vuitton'),
    ('NOVO-B.CO', 'stock', 'Novo Nordisk', 'Dänemark', 'Pharma', 'Diabetes- und Abnehm-Medikamente (Ozempic, Wegovy).', 'ozempic wegovy'),
    ('NESN.SW', 'stock', 'Nestlé', 'Schweiz', 'Basiskonsum', 'Weltgrößter Lebensmittelkonzern, defensiv.', 'nestle'),
    # --- ETFs ---
    ('EUNL.DE', 'etf', 'iShares Core MSCI World', 'Welt', 'Aktien Welt', 'Rund 1.300 Aktien aus 23 Industrieländern – der Klassiker für Sparpläne.', 'msci world iwda sparplan'),
    ('VWCE.DE', 'etf', 'Vanguard FTSE All-World (Acc)', 'Welt', 'Aktien Welt', 'Über 3.000 Aktien inkl. Schwellenländer, thesaurierend.', 'all world ftse'),
    ('SPY', 'etf', 'SPDR S&P 500 ETF', 'USA', 'Aktien USA', 'Rund 500 große US-Unternehmen – der älteste US-ETF.', 's&p 500 sp500'),
    ('QQQ', 'etf', 'Invesco QQQ (Nasdaq 100)', 'USA', 'Aktien Tech', 'Die 100 größten Nicht-Finanzwerte der Nasdaq – techlastig.', 'nasdaq tech etf'),
    ('EXS1.DE', 'etf', 'iShares Core DAX', 'Deutschland', 'Aktien Deutschland', 'Bildet die 40 DAX-Unternehmen ab.', 'dax'),
    ('IS3N.DE', 'etf', 'iShares Core MSCI EM IMI', 'Schwellenländer', 'Aktien EM', 'Schwellenländer wie China, Indien, Taiwan, Brasilien.', 'emerging markets schwellenlaender'),
    ('VHYL.AS', 'etf', 'Vanguard FTSE All-World High Dividend', 'Welt', 'Dividenden', 'Weltweite Aktien mit überdurchschnittlicher Dividende.', 'dividende dividenden'),
    ('SCHD', 'etf', 'Schwab US Dividend Equity', 'USA', 'Dividenden', 'Qualitäts-Dividendenaktien aus den USA.', 'dividende'),
    ('SMH', 'etf', 'VanEck Semiconductor', 'Welt', 'Halbleiter', 'Große Chipfirmen aus aller Welt, die an US-Börsen gehandelt werden.', 'halbleiter chips'),
    ('QTUM', 'etf', 'Defiance Quantum ETF', 'Welt', 'Quanten & KI', 'Unternehmen aus Quantencomputing und maschinellem Lernen.', 'quanten quantum'),
    ('ARKK', 'etf', 'ARK Innovation ETF', 'USA', 'Disruptive Tech', 'Aktiv gemanagter Fonds für disruptive Innovationen – hochvolatil.', 'cathie wood'),
    ('IBIT', 'etf', 'iShares Bitcoin Trust', 'USA', 'Bitcoin-ETF', 'Größter Spot-Bitcoin-ETF.', 'bitcoin etf'),
    ('GLD', 'etf', 'SPDR Gold Shares', 'Welt', 'Gold', 'Physisch besicherter Gold-ETF.', 'gold etf'),
    # --- Welt-Märkte über US-Börsen (Länder-/Regionen-ETFs, auch ohne Yahoo verfügbar) ---
    ('VT', 'etf', 'Vanguard Total World Stock', 'Welt', 'Aktien Welt', 'Rund 10.000 Aktien weltweit inkl. Schwellenländer – ähnlich dem FTSE All-World, plus kleine Firmen.', 'ftse all world all-world vwrl vwce welt global'),
    ('URTH', 'etf', 'iShares MSCI World (USD)', 'Welt', 'Aktien Welt', 'US-gelistete Variante des MSCI World – rund 1.300 Aktien aus Industrieländern.', 'msci world welt'),
    ('ACWI', 'etf', 'iShares MSCI ACWI', 'Welt', 'Aktien Welt', 'MSCI All Country World: Industrie- und Schwellenländer.', 'msci acwi all country welt'),
    ('VTI', 'etf', 'Vanguard Total Stock Market', 'USA', 'Aktien USA', 'Der gesamte US-Aktienmarkt mit rund 3.500 Werten.', 'usa gesamtmarkt'),
    ('VOO', 'etf', 'Vanguard S&P 500', 'USA', 'Aktien USA', 'S&P 500 mit sehr niedrigen Kosten.', 's&p 500 sp500'),
    ('DIA', 'etf', 'SPDR Dow Jones Industrial', 'USA', 'Aktien USA', 'Die 30 Werte des Dow Jones.', 'dow jones'),
    ('IWM', 'etf', 'iShares Russell 2000', 'USA', 'Nebenwerte', 'Rund 2.000 kleine US-Unternehmen.', 'russell small caps nebenwerte'),
    ('VXUS', 'etf', 'Vanguard Total International', 'Welt ohne USA', 'Aktien Welt', 'Tausende Aktien aus Industrie- und Schwellenländern außerhalb der USA.', 'international ex usa'),
    ('VEA', 'etf', 'Vanguard FTSE Developed Markets', 'Industrieländer', 'Aktien Welt', 'Industrieländer ohne USA (Europa, Japan, Kanada …).', 'ftse developed'),
    ('VWO', 'etf', 'Vanguard FTSE Emerging Markets', 'Schwellenländer', 'Aktien EM', 'Schwellenländer wie China, Indien, Taiwan, Brasilien.', 'ftse emerging markets schwellenlaender'),
    ('EEM', 'etf', 'iShares MSCI Emerging Markets', 'Schwellenländer', 'Aktien EM', 'MSCI Emerging Markets.', 'msci emerging markets schwellenlaender'),
    ('VGK', 'etf', 'Vanguard FTSE Europe', 'Europa', 'Aktien Europa', 'Rund 1.200 europäische Aktien.', 'europa stoxx ftse europe'),
    ('EWG', 'etf', 'iShares MSCI Germany', 'Deutschland', 'Aktien Deutschland', 'Deutsche Standardwerte – nahe am DAX.', 'dax deutschland germany'),
    ('EWU', 'etf', 'iShares MSCI United Kingdom', 'Großbritannien', 'Aktien UK', 'Britische Standardwerte – nahe am FTSE 100.', 'ftse 100 uk england grossbritannien'),
    ('EWQ', 'etf', 'iShares MSCI France', 'Frankreich', 'Aktien Frankreich', 'Französische Standardwerte – nahe am CAC 40.', 'cac 40 frankreich'),
    ('EWL', 'etf', 'iShares MSCI Switzerland', 'Schweiz', 'Aktien Schweiz', 'Schweizer Standardwerte – nahe am SMI.', 'smi schweiz'),
    ('EWJ', 'etf', 'iShares MSCI Japan', 'Japan', 'Aktien Japan', 'Japanische Standardwerte – nahe am Nikkei/Topix.', 'nikkei topix japan'),
    ('FXI', 'etf', 'iShares China Large-Cap', 'China', 'Aktien China', 'Die 50 größten chinesischen Unternehmen (Hongkong).', 'china hang seng'),
    ('INDA', 'etf', 'iShares MSCI India', 'Indien', 'Aktien Indien', 'Indische Standardwerte.', 'indien india nifty sensex'),
    ('EWZ', 'etf', 'iShares MSCI Brazil', 'Brasilien', 'Aktien Brasilien', 'Brasilianische Standardwerte.', 'brasilien bovespa'),
    ('EWY', 'etf', 'iShares MSCI South Korea', 'Südkorea', 'Aktien Korea', 'Südkoreanische Werte (Samsung, SK Hynix).', 'korea kospi samsung'),
    ('EWT', 'etf', 'iShares MSCI Taiwan', 'Taiwan', 'Aktien Taiwan', 'Taiwanesische Werte, stark TSMC-lastig.', 'taiwan tsmc'),
    ('EWC', 'etf', 'iShares MSCI Canada', 'Kanada', 'Aktien Kanada', 'Kanadische Standardwerte.', 'kanada tsx'),
    ('EWA', 'etf', 'iShares MSCI Australia', 'Australien', 'Aktien Australien', 'Australische Standardwerte.', 'australien asx'),
    ('XLK', 'etf', 'Technology Select Sector SPDR', 'USA', 'Technologie', 'US-Technologiesektor.', 'tech sektor'),
    ('XLF', 'etf', 'Financial Select Sector SPDR', 'USA', 'Finanzen', 'US-Banken, Versicherer und Zahlungsdienste.', 'banken sektor'),
    ('XLE', 'etf', 'Energy Select Sector SPDR', 'USA', 'Energie', 'US-Öl- und Gaskonzerne.', 'energie oel sektor'),
    ('XLV', 'etf', 'Health Care Select Sector SPDR', 'USA', 'Gesundheit', 'US-Pharma und Medizintechnik.', 'pharma gesundheit sektor'),
    ('ICLN', 'etf', 'iShares Global Clean Energy', 'Welt', 'Erneuerbare', 'Solar-, Wind- und Wasserstoff-Unternehmen.', 'clean energy solar wind erneuerbare'),
    ('URA', 'etf', 'Global X Uranium', 'Welt', 'Uran / Kernkraft', 'Uranförderer und Kernkraft-Zulieferer.', 'uran kernkraft atom'),
    ('BOTZ', 'etf', 'Global X Robotics & AI', 'Welt', 'Robotik & KI', 'Robotik- und KI-Unternehmen.', 'robotik ki ai'),
    ('TLT', 'etf', 'iShares 20+ Year Treasury Bond', 'USA', 'Anleihen', 'Lange US-Staatsanleihen – reagiert stark auf Zinsen.', 'anleihen bonds zinsen treasury'),
    ('AGG', 'etf', 'iShares Core US Aggregate Bond', 'USA', 'Anleihen', 'Breiter US-Anleihenmarkt.', 'anleihen bonds'),
    ('SLV', 'etf', 'iShares Silver Trust', 'Welt', 'Silber', 'Physisch besicherter Silber-ETF.', 'silber silver etf'),
    ('USO', 'etf', 'United States Oil Fund', 'Welt', 'Öl', 'Folgt dem WTI-Ölpreis über Futures.', 'oel oil wti etf'),
    # --- Internationale Aktien (US-Börsennotierung/ADR) ---
    ('SAP', 'stock', 'SAP (ADR)', 'Deutschland', 'Software', 'Europas größter Softwarekonzern – Notierung in New York.', 'sap'),
    ('ASML', 'stock', 'ASML (ADR)', 'Niederlande', 'Halbleiter', 'Monopol bei EUV-Lithografie – Notierung an der Nasdaq.', 'asml'),
    ('NVO', 'stock', 'Novo Nordisk (ADR)', 'Dänemark', 'Pharma', 'Ozempic und Wegovy – Notierung in New York.', 'novo ozempic wegovy'),
    ('TSM', 'stock', 'TSMC (ADR)', 'Taiwan', 'Halbleiter', 'Weltgrößter Auftragsfertiger für Chips (Apple, Nvidia).', 'tsmc taiwan semiconductor'),
    ('BABA', 'stock', 'Alibaba (ADR)', 'China', 'E-Commerce', 'Chinas größter Onlinehändler und Cloud-Anbieter.', 'alibaba china'),
    ('TM', 'stock', 'Toyota (ADR)', 'Japan', 'Automobil', 'Weltgrößter Autobauer, führend bei Hybriden.', 'toyota japan'),
    ('SONY', 'stock', 'Sony (ADR)', 'Japan', 'Unterhaltung', 'PlayStation, Musik, Film und Bildsensoren.', 'playstation japan'),
    ('SHEL', 'stock', 'Shell (ADR)', 'Großbritannien', 'Energie', 'Europas größter Ölkonzern.', 'shell oel'),
    ('HSBC', 'stock', 'HSBC (ADR)', 'Großbritannien', 'Banken', 'Eine der größten Banken Europas, mit Asien-Fokus.', 'hsbc bank'),
    ('UL', 'stock', 'Unilever (ADR)', 'Großbritannien', 'Basiskonsum', 'Dove, Rexona, Knorr. Die Lebensmittelsparte soll mit McCormick zusammengehen.', 'unilever'),
    ('ARM', 'stock', 'Arm Holdings', 'Großbritannien', 'Halbleiter', 'Chip-Architektur in fast jedem Smartphone.', 'arm chips'),
    ('SPOT', 'stock', 'Spotify', 'Schweden', 'Kommunikation', 'Weltgrößter Musik-Streamingdienst.', 'spotify musik'),
    ('SHOP', 'stock', 'Shopify', 'Kanada', 'Software', 'E-Commerce-Plattform für Händler.', 'shopify'),
    # --- Weitere US-Aktien ---
    ('ORCL', 'stock', 'Oracle', 'USA', 'Software', 'Datenbanken und schnell wachsende KI-Cloud.', 'oracle'),
    ('CRM', 'stock', 'Salesforce', 'USA', 'Software', 'Marktführer bei CRM-Software.', 'salesforce'),
    ('ADBE', 'stock', 'Adobe', 'USA', 'Software', 'Photoshop, Acrobat und Kreativ-Software.', 'photoshop'),
    ('INTC', 'stock', 'Intel', 'USA', 'Halbleiter', 'Prozessoren und Chipfertigung im Umbau.', 'intel'),
    ('QCOM', 'stock', 'Qualcomm', 'USA', 'Halbleiter', 'Smartphone-Chips und Funktechnik.', 'qualcomm'),
    ('MU', 'stock', 'Micron', 'USA', 'Halbleiter', 'Speicherchips (DRAM, HBM für KI).', 'micron speicher'),
    ('UBER', 'stock', 'Uber', 'USA', 'Mobilität', 'Fahrdienste und Essenslieferung weltweit.', 'uber'),
    ('WMT', 'stock', 'Walmart', 'USA', 'Einzelhandel', 'Größte Supermarktkette der Welt. Beim Gesamtumsatz liegt Amazon seit 2026 knapp vorn.', 'walmart'),
    ('COST', 'stock', 'Costco', 'USA', 'Einzelhandel', 'Mitglieder-Großhandel mit treuer Kundschaft.', 'costco'),
    ('PG', 'stock', 'Procter & Gamble', 'USA', 'Basiskonsum', 'Pampers, Gillette, Ariel – defensiver Dividendenwert.', 'procter'),
    ('PEP', 'stock', 'PepsiCo', 'USA', 'Basiskonsum', 'Getränke und Snacks (Pepsi, Lay’s).', 'pepsi'),
    ('MCD', 'stock', 'McDonald’s', 'USA', 'Gastronomie', 'Eine der größten Fast-Food-Ketten der Welt, über 40.000 Filialen.', 'mcdonalds'),
    ('DIS', 'stock', 'Walt Disney', 'USA', 'Unterhaltung', 'Filme, Freizeitparks und Disney+.', 'disney'),
    ('NKE', 'stock', 'Nike', 'USA', 'Konsum', 'Weltgrößter Sportartikelhersteller.', 'nike'),
    ('BA', 'stock', 'Boeing', 'USA', 'Luftfahrt', 'Flugzeugbauer und Rüstung.', 'boeing'),
    ('XOM', 'stock', 'ExxonMobil', 'USA', 'Energie', 'Größter US-Ölkonzern.', 'exxon oel'),
    ('UNH', 'stock', 'UnitedHealth', 'USA', 'Gesundheit', 'Größter US-Krankenversicherer.', 'unitedhealth'),
    ('MA', 'stock', 'Mastercard', 'USA', 'Finanzen', 'Globales Zahlungsnetzwerk.', 'mastercard kreditkarte'),
    ('GS', 'stock', 'Goldman Sachs', 'USA', 'Banken', 'Investmentbank.', 'goldman'),
    ('BAC', 'stock', 'Bank of America', 'USA', 'Banken', 'Zweitgrößte US-Bank.', 'bank of america'),
    ('HOOD', 'stock', 'Robinhood', 'USA', 'Broker', 'Neobroker für Aktien und Krypto.', 'robinhood broker'),
    ('RGTI', 'stock', 'Rigetti Computing', 'USA', 'Quantencomputing', 'Quantencomputer-Hersteller – extrem spekulativ.', 'quanten quantum'),
    ('QBTS', 'stock', 'D-Wave Quantum', 'USA', 'Quantencomputing', 'Quantencomputer (Annealing, seit 2026 auch Gate-Modell) – extrem spekulativ.', 'quanten quantum dwave'),
    # --- Rohstoffe ---
    ('GC=F', 'commodity', 'Gold', 'Welt', 'Edelmetall', 'Klassischer sicherer Hafen, reagiert auf Realzinsen und Dollar.', 'gold xau'),
    ('SI=F', 'commodity', 'Silber', 'Welt', 'Edelmetall', 'Edel- und Industriemetall, schwankungsfreudiger als Gold.', 'silber silver'),
    ('BZ=F', 'commodity', 'Brent-Öl', 'Welt', 'Energie', 'Referenzpreis für Rohöl, stark geopolitisch getrieben.', 'oel oil brent'),
    ('HG=F', 'commodity', 'Kupfer', 'Welt', 'Industriemetall', 'Konjunkturbarometer – wichtig für Elektrifizierung und Rechenzentren.', 'kupfer copper'),
    ('NG=F', 'commodity', 'Erdgas (US)', 'USA', 'Energie', 'Sehr volatiler Energierohstoff.', 'gas erdgas'),
]

# (CoinGecko-ID, Symbol, Name, Kurzbeschreibung, Suchbegriffe)
CRYPTO = [
    ('bitcoin', 'BTC', 'Bitcoin', 'Die erste und größte Kryptowährung – „digitales Gold“.', 'btc'),
    ('ethereum', 'ETH', 'Ethereum', 'Plattform für Smart Contracts, DeFi und Stablecoins.', 'eth ether'),
    ('solana', 'SOL', 'Solana', 'Schnelle Smart-Contract-Blockchain mit niedrigen Gebühren.', ''),
    ('ripple', 'XRP', 'XRP', 'Netzwerk für grenzüberschreitende Zahlungen.', 'ripple'),
    ('binancecoin', 'BNB', 'BNB', 'Token des Binance-Ökosystems.', 'binance'),
    ('cardano', 'ADA', 'Cardano', 'Forschungsgetriebene Proof-of-Stake-Blockchain.', ''),
    ('dogecoin', 'DOGE', 'Dogecoin', 'Meme-Coin mit großer Community – extrem spekulativ.', 'doge'),
    ('chainlink', 'LINK', 'Chainlink', 'Orakel-Netzwerk, das Blockchains mit Echtweltdaten verbindet.', ''),
    ('avalanche-2', 'AVAX', 'Avalanche', 'Smart-Contract-Plattform, auf der eigene Blockchains laufen (L1s, früher Subnetze).', ''),
    ('polkadot', 'DOT', 'Polkadot', 'Verbindet verschiedene Blockchains (Parachains).', ''),
    ('litecoin', 'LTC', 'Litecoin', 'Früher Bitcoin-Ableger für schnellere Zahlungen.', ''),
    ('tron', 'TRX', 'TRON', 'Blockchain mit großem Stablecoin-Volumen (USDT).', ''),
]


class RateLimited(Exception):
    pass


def curl(url, cookies=True, retries=3):
    """JSON abrufen. Bei HTTP 429 (Rate-Limit) wird höflich abgebrochen statt weiter anzufragen."""
    args = ['curl', '-s', '--max-time', '20', '-A', UA, '-w', '\n%{http_code}']
    if cookies:
        args += ['-b', COOKIES, '-c', COOKIES]
    for i in range(retries):
        out = subprocess.run(args + [url], capture_output=True, text=True).stdout
        body, _, code = out.rpartition('\n')
        if code == '429':
            raise RateLimited('Rate-Limit erreicht (HTTP 429) – bitte später erneut versuchen.')
        try:
            return json.loads(body)
        except json.JSONDecodeError:
            time.sleep(3 + 5 * i)
    raise RuntimeError(f'Keine gültige Antwort: {url}')


EPOCH = datetime.date(2020, 1, 1)
def daynum(ts):
    return (datetime.datetime.fromtimestamp(ts, datetime.UTC).date() - EPOCH).days

def rnd(v):
    if v is None or (isinstance(v, float) and math.isnan(v)):
        return None
    if abs(v) >= 1000: return round(v, 1)
    if abs(v) >= 10: return round(v, 2)
    if abs(v) >= 1: return round(v, 3)
    return float(f'{v:.4g}')

def pack(days, closes):
    """Kompakt: Starttag + Tagesabstände + Schlusskurse"""
    pts = [(d, c) for d, c in zip(days, closes) if c is not None]
    # doppelte Tage entfernen (letzter Wert gewinnt)
    dd = {}
    for d, c in pts: dd[d] = c
    days = sorted(dd)
    return days[0], [b - a for a, b in zip(days, days[1:])], [rnd(dd[d]) for d in days]


def yahoo_fundamentals(symbols):
    """KGV, Dividende, Analysten-Rating … (optional – bei Rate-Limit werden alte Werte behalten)"""
    subprocess.run(['curl', '-s', '--max-time', '10', '-A', UA, '-c', COOKIES, '-o', '/dev/null', 'https://fc.yahoo.com'])
    crumb = subprocess.run(['curl', '-s', '--max-time', '10', '-A', UA, '-b', COOKIES, 'https://query1.finance.yahoo.com/v1/test/getcrumb'],
                           capture_output=True, text=True).stdout.strip()
    if not crumb or ' ' in crumb:
        raise RuntimeError('kein Crumb erhalten')
    res = curl(f'https://query1.finance.yahoo.com/v7/finance/quote?symbols={",".join(symbols)}&crumb={crumb}')
    return {q['symbol']: q for q in res['quoteResponse']['result']}


SYMBOL_ALIAS = {'GC=F': 'XAU', 'SI=F': 'XAG', 'BZ=F': 'BRENT', 'HG=F': 'HG', 'CL=F': 'WTI'}
EU_SUFFIX = ('.DE', '.AS', '.PA', '.CO', '.SW')


def yahoo(only_eu=False):
    """Yahoo-Abruf; only_eu=True lädt nur die europäischen Börsenplätze (die anderen kommen von Twelve Data)."""
    assets, raw = [], {}
    for sym, typ, name, region, sector, desc, kw in UNIVERSE:
        if only_eu and not sym.endswith(EU_SUFFIX):
            continue
        try:
            r = curl(f'https://query1.finance.yahoo.com/v8/finance/chart/{sym}?range=1y&interval=1d', cookies=False)['chart']['result'][0]
        except RateLimited as e:
            print(f'  ⚠️ {e} Behalte {len(assets)} geladene Werte.'); break
        except Exception as e:
            print(f'  ✗ {sym}: {e}'); continue
        m = r['meta']
        t0, d, c = pack([daynum(t) for t in r['timestamp']], r['indicators']['quote'][0]['close'])
        a = {
            'id': sym.lower().replace('=', '').replace('.', '-'), 'symbol': SYMBOL_ALIAS.get(sym, sym.replace('=F', '')), 'type': typ, 'name': name,
            'region': region, 'sector': sector, 'desc': desc, 'kw': kw,
            'currency': m.get('currency'), 'exchange': m.get('fullExchangeName'),
            'price': rnd(m.get('regularMarketPrice')), 't0': t0, 'd': d, 'c': c,
        }
        assets.append(a); raw[sym] = a
        print(f'  ✓ {sym:10} {len(c)} Kurse', flush=True)
        time.sleep(3)  # höflicher Abstand zwischen Anfragen

    if raw:
        try:
            quotes = yahoo_fundamentals(list(raw))
            for sym, a in raw.items():
                q = quotes.get(sym, {})
                rating = q.get('averageAnalystRating')
                div = q.get('trailingAnnualDividendYield')
                a.update({
                    'pe': rnd(q.get('trailingPE')), 'fpe': rnd(q.get('forwardPE')), 'mcap': q.get('marketCap'),
                    'div': round(div * 100, 2) if div else (round(q['dividendYield'], 2) if q.get('dividendYield') else None),
                    'analyst': float(rating.split(' ')[0]) if rating else None,
                    'eps': rnd(q.get('epsTrailingTwelveMonths')),
                })
            print(f'  ✓ Kennzahlen für {len(quotes)} Werte')
        except Exception as e:
            print(f'  ⚠️ Kennzahlen nicht verfügbar ({e}) – vorhandene Werte bleiben erhalten.')
    return assets


def coingecko():
    ids = ','.join(x[0] for x in CRYPTO)
    meta = {m['id']: m for m in curl(f'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids={ids}', cookies=False)}
    assets = []
    for cid, sym, name, desc, kw in CRYPTO:
        try:
            h = curl(f'https://api.coingecko.com/api/v3/coins/{cid}/market_chart?vs_currency=usd&days=365&interval=daily', cookies=False)
        except RateLimited as e:
            print(f'  ⚠️ {e} Behalte {len(assets)} geladene Werte.'); break
        except Exception as e:
            print(f'  ✗ {cid}: {e}'); continue
        m = meta.get(cid, {})
        t0, d, c = pack([daynum(p[0] / 1000) for p in h['prices']], [p[1] for p in h['prices']])
        assets.append({
            'id': cid, 'symbol': sym, 'type': 'crypto', 'name': name, 'region': 'Global', 'sector': 'Kryptowährung',
            'desc': desc, 'kw': kw, 'currency': 'USD', 'exchange': 'CoinGecko', 'cg': cid,
            'price': rnd(m.get('current_price')), 'mcap': m.get('market_cap'), 'rank': m.get('market_cap_rank'),
            'ath': rnd(m.get('ath')), 't0': t0, 'd': d, 'c': c,
        })
        print(f'  ✓ {sym:10} {len(c)} Kurse', flush=True)
        time.sleep(15)  # CoinGecko-Free-Limit (~5 Anfragen/Minute)
    return assets


def load_existing():
    try:
        txt = open(OUT, encoding='utf-8').read()
        return json.loads(txt[txt.index('{'):txt.rindex('}') + 1])['assets']
    except Exception:
        return []


def main():
    """Aufruf: update_data.py [alles|yahoo|eu|krypto] – Teilbereiche werden mit der bestehenden Datei zusammengeführt."""
    part = (sys.argv[1] if len(sys.argv) > 1 else 'alles').lower()
    assets = {a['id']: a for a in load_existing()}
    loaded = 0
    for name, fn, types in [('yahoo', yahoo, {'stock', 'etf', 'commodity'}), ('eu', lambda: yahoo(only_eu=True), set()), ('krypto', coingecko, {'crypto'})]:
        if part != name and not (part == 'alles' and name != 'eu'):
            continue
        print(f'{name} …', flush=True)
        try:
            fresh = fn()
        except RateLimited as e:
            print(f'  ⚠️ {e} Bestehende {name}-Daten bleiben erhalten.'); continue
        loaded += len(fresh)
        for a in fresh:
            old = assets.get(a['id'], {})
            for k in ('pe', 'fpe', 'mcap', 'div', 'analyst', 'eps', 'rank', 'ath', 'td'):
                if a.get(k) is None and old.get(k) is not None:
                    a[k] = old[k]
            assets[a['id']] = a
    if not loaded:
        sys.exit('Keine neuen Kurse geladen – Datei bleibt unverändert.')
    if not assets:
        sys.exit('Keine Daten geladen – Abbruch.')
    order = {t: i for i, t in enumerate(['stock', 'etf', 'commodity', 'crypto'])}
    payload = {'asOf': datetime.datetime.now().isoformat(timespec='minutes'), 'epoch': EPOCH.isoformat(),
               'assets': sorted(assets.values(), key=lambda a: order[a['type']])}
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write('// AUTOMATISCH ERZEUGT von scripts/update_data.py – nicht von Hand bearbeiten.\n')
        f.write('// Quellen: Yahoo Finance und Twelve Data (Aktien, ETFs, Rohstoffe), CoinGecko (Krypto).\n')
        f.write('export const SNAPSHOT = ')
        json.dump(payload, f, ensure_ascii=False, separators=(',', ':'))
        f.write(';\n')
    print(f'✅ {len(assets)} Assets → {os.path.relpath(OUT)} ({os.path.getsize(OUT) // 1024} KB)')


if __name__ == '__main__':
    main()
