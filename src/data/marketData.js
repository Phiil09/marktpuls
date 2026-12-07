// =====================================================================
//  marketData – zentrale Datenstruktur für alle drei Märkte
// ---------------------------------------------------------------------
//  Realistische Demo-Daten, angelehnt an die Marktlage Anfang Dezember 2026.
//  Die Struktur ist JSON-kompatibel: Später können api.js-Funktionen
//  einzelne Felder (indices, kpis, news) durch Live-Daten ersetzen,
//  ohne dass sich an den UI-Komponenten etwas ändert.
//
//  Der Markt-Score wird NICHT fest hinterlegt, sondern aus den Teil-Scores
//  der KPIs berechnet (siehe lib/score.js → computeScore).
// =====================================================================

/** Deterministischer Zufall, damit die Demo-Kurven bei jedem Laden gleich aussehen */
function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Kursverlauf erzeugen, der exakt bei `end` endet */
function series(seed, end, { n = 30, vol = 0.012, drift = 0 } = {}) {
  const r = rng(seed);
  const pts = [end];
  for (let i = 1; i < n; i++) {
    const prev = pts[0];
    const step = (r() - 0.5) * 2 * vol - drift;
    pts.unshift(prev / (1 + step));
  }
  return pts.map((v) => Math.round(v * 100) / 100);
}

/** 30-Tage-Score-Verlauf (1–10), endet bei `end` */
function scoreHistory(seed, path) {
  // path: Stützpunkte [Wert vor 29 Tagen, …, heute] – dazwischen wird interpoliert + leicht verrauscht
  const r = rng(seed);
  const n = 30;
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * (path.length - 1);
    const a = Math.floor(t);
    const b = Math.min(path.length - 1, a + 1);
    const base = path[a] + (path[b] - path[a]) * (t - a);
    const noise = i === n - 1 ? 0 : (r() - 0.5) * 0.5;
    const d = new Date();
    d.setDate(d.getDate() - (n - 1 - i));
    out.push({ date: d.toISOString().slice(0, 10), score: Math.round(Math.min(10, Math.max(1, base + noise)) * 10) / 10 });
  }
  return out;
}

const minutesAgo = (m) => new Date(Date.now() - m * 60000).toISOString();

// ---------------------------------------------------------------------
//  Gemeinsame Treiber für den Was-wäre-wenn-Simulator.
//  sensitivity = Score-Veränderung bei Reglerstellung +100 (je Markt verschieden).
// ---------------------------------------------------------------------
const DRIVERS = {
  inflation: { id: 'inflation', label: 'Inflation', icon: 'Flame', left: 'fällt', right: 'steigt', invert: true,
    description: 'Höhere Teuerung zwingt Notenbanken zu straffer Politik und drückt Bewertungen.' },
  rates: { id: 'rates', label: 'Leitzinsen', icon: 'Landmark', left: 'Senkung', right: 'Erhöhung', invert: true,
    description: 'Teureres Geld verringert die Liquidität und macht sichere Anleihen attraktiver.' },
  tech: { id: 'tech', label: 'Tech-Durchbruch (KI)', icon: 'Cpu', left: 'Rückschlag', right: 'Durchbruch',
    description: 'Neue Produktivitätssprünge treiben Gewinnerwartungen – Rückschläge lösen Bewertungsschock aus.' },
  regulation: { id: 'regulation', label: 'Regulierung', icon: 'Scale', left: 'lockerer', right: 'strenger', invert: true,
    description: 'Strengere Regeln erhöhen Kosten und Unsicherheit, klare Regeln können aber Vertrauen schaffen.' },
  quantum: { id: 'quantum', label: 'Quanten-Bedrohung', icon: 'Atom', left: 'entschärft', right: 'akut', invert: true,
    description: 'Je näher leistungsfähige Quantencomputer rücken, desto größer das Risiko für heutige Kryptografie.' },
  geopolitics: { id: 'geopolitics', label: 'Geopolitische Spannung', icon: 'Globe', left: 'Entspannung', right: 'Eskalation', invert: true,
    description: 'Konflikte treiben Energiepreise, Unsicherheit und die Flucht in sichere Häfen.' },
};

const PRESETS = [
  { id: 'softlanding', label: 'Soft Landing', icon: 'Sparkles', values: { inflation: -45, rates: -55, geopolitics: -25 } },
  { id: 'stagflation', label: 'Stagflation', icon: 'Flame', values: { inflation: 85, rates: 50, tech: -25, geopolitics: 30 } },
  { id: 'aiboom', label: 'KI-Superzyklus', icon: 'Cpu', values: { tech: 90, regulation: -25, inflation: 10 } },
  { id: 'qday', label: 'Q-Day rückt näher', icon: 'Atom', values: { quantum: 90, regulation: 35 } },
  { id: 'pqc', label: 'Post-Quanten-Upgrade', icon: 'Lock', values: { quantum: -80, regulation: -15, tech: 30 } },
];

const withSens = (map) =>
  Object.entries(map).map(([id, sensitivity]) => ({ ...DRIVERS[id], sensitivity }));

// =====================================================================
//  AKTIEN
// =====================================================================
const stocks = {
  id: 'stocks',
  label: 'Aktien',
  icon: 'CandlestickChart',
  tagline: 'S&P 500 · DAX · MSCI World · Nasdaq 100',
  narrative:
    'Die Unternehmensgewinne sind stark wie lange nicht, doch eine fast sicher eingepreiste Fed-Zinserhöhung, US-Renditen über 5 % und Zweifel an der Finanzierung des KI-Ausbaus halten Anleger in Deckung. Hohe Konzentration auf wenige Tech-Titel macht den Markt anfällig für Einzelschocks.',
  indices: [
    { id: 'spx', name: 'S&P 500', symbol: 'SPX', value: 7297.4, change: -1.52, currency: 'Pkt', spark: series(11, 7297.4, { vol: 0.013 }) },
    { id: 'dax', name: 'DAX', symbol: 'DAX', value: 25812.6, change: 0.41, currency: 'Pkt', spark: series(23, 25812.6, { vol: 0.009, drift: -0.001 }) },
    { id: 'msci', name: 'MSCI World', symbol: 'URTH', value: 4489.3, change: -1.08, currency: 'Pkt', spark: series(37, 4489.3, { vol: 0.01 }) },
    { id: 'ndx', name: 'Nasdaq 100', symbol: 'NDX', value: 27604.9, change: -2.31, currency: 'Pkt', spark: series(41, 27604.9, { vol: 0.018 }) },
  ],
  kpis: [
    {
      id: 'vix', label: 'Volatilität (VIX)', icon: 'Waves', source: 'CBOE Volatility Index',
      value: 18.5, valueText: '18,5', status: 'Erhöht', delta: -5.3, deltaLabel: 'ggü. Vorwoche', deltaGoodWhen: 'down',
      subScore: 5.2, weight: 0.2, spark: series(5, 18.5, { vol: 0.08, drift: 0.01 }),
      explanation: 'Mitte November sprang der „Angstindex“ über 25. Er hat sich beruhigt, liegt aber über dem langjährigen Ruhe-Niveau von ~15 – Absicherungen bleiben gefragt.',
    },
    {
      id: 'feargreed', label: 'Fear & Greed Index', icon: 'Gauge', source: 'Stimmungsindex (0–100)',
      value: 17, valueText: '17 / 100', status: 'Extreme Angst', delta: 6, deltaUnit: ' Pkt', deltaDecimals: 0, deltaLabel: 'ggü. Vorwoche',
      subScore: 1.9, weight: 0.25, spark: series(8, 17, { vol: 0.15 }),
      explanation: 'Nach dem −3,7-%-Tag am 20.11. fiel der Index auf ~10. Extreme Angst ist historisch oft ein Kontra-Indikator – kurzfristig dominiert aber Risikoabbau.',
    },
    {
      id: 'rates', label: 'Zinsumfeld', icon: 'Landmark', source: 'US-Staatsanleihe 10 J.',
      value: 5.07, valueText: '5,07 %', status: 'Restriktiv', delta: 0.75, deltaUnit: ' %-Pkt', deltaDecimals: 2, deltaLabel: 'seit Jan.', deltaGoodWhen: 'down',
      subScore: 2.6, weight: 0.25, spark: series(13, 5.07, { vol: 0.012, drift: -0.002 }),
      explanation: 'Renditen über 5 % machen Anleihen zur ernsten Konkurrenz für Aktien. Für den 9.12. preist der Markt zu ~93 % eine Fed-Zinserhöhung um 25 Bp. ein.',
    },
    {
      id: 'earnings', label: 'Gewinnwachstum', icon: 'BarChart3', source: 'S&P 500 EPS, Q3 ggü. Vorjahr',
      value: 32.9, valueText: '+32,9 %', status: 'Sehr stark', delta: 11.2, deltaUnit: ' %-Pkt', deltaLabel: 'über Erwartung',
      subScore: 8.9, weight: 0.3, spark: series(17, 32.9, { vol: 0.05, drift: -0.015 }),
      explanation: 'Das stärkste Gewinnquartal seit Jahren – und erstmals wuchsen die „übrigen 493“ schneller als die Magnificent 7. Die Basis des Marktes verbreitert sich.',
    },
  ],
  history: scoreHistory(101, [5.8, 5.4, 3.2, 4.6, 5.1, 4.4]),
  drivers: withSens({ inflation: -1.6, rates: -2.0, tech: 1.9, regulation: -0.8, quantum: -0.5, geopolitics: -1.5 }),
  news: [
    {
      id: 's1', impact: 'negative', category: 'Notenbanken', icon: 'Landmark', horizon: 'Kurzfristig', scoreEffect: -0.6,
      title: 'Fed vor erster Zinserhöhung seit 2023 – Markt preist 93 % Wahrscheinlichkeit ein',
      summary: 'Nach hartnäckiger Inflation durch den Energiepreisschock gilt eine Anhebung auf 4,00–4,25 % am 9. Dezember als nahezu sicher.',
      why: 'Steigende Leitzinsen erhöhen den Diskontierungssatz für künftige Gewinne. Besonders wachstumsstarke Tech-Aktien, deren Wert weit in der Zukunft liegt, verlieren dadurch rechnerisch an Wert. Zudem werden risikoarme Anleihen attraktiver.',
      source: 'Demo · Notenbank-Monitor', publishedAt: minutesAgo(95), tags: ['Fed', 'Zinsen', 'Inflation'],
    },
    {
      id: 's2', impact: 'negative', category: 'KI-Boom', icon: 'Cpu', horizon: 'Kurzfristig', scoreEffect: -0.5,
      title: 'Zweifel an KI-Finanzierung: Chipwerte unter Druck, Nasdaq −2,4 %',
      summary: 'Berichte über verfehlte Umsatzziele großer KI-Labore und ein verspätet eingereichter Quartalsbericht eines Chip-Schwergewichts lösten eine Verkaufswelle aus.',
      why: 'Der Markt hat Billionen-Investitionen in KI-Rechenzentren eingepreist. Kommen Zweifel auf, ob diese Ausgaben je refinanziert werden, trifft das die Indexschwergewichte – und wegen der hohen Konzentration damit den gesamten Index.',
      source: 'Demo · Tech-Desk', publishedAt: minutesAgo(60 * 26), tags: ['KI', 'Halbleiter', 'Nasdaq'],
    },
    {
      id: 's3', impact: 'positive', category: 'Quartalszahlen', icon: 'BarChart3', horizon: 'Mittelfristig', scoreEffect: 0.7,
      title: 'Rekord-Gewinnsaison: S&P-500-Gewinne steigen um fast 33 %',
      summary: 'Erstmals seit Jahren übertreffen die „übrigen 493“ Unternehmen beim Gewinnwachstum die Magnificent 7.',
      why: 'Steigende Gewinne sind das Fundament jeder Rally. Dass das Wachstum breiter wird, senkt die Abhängigkeit von wenigen Tech-Titeln und macht den Markt robuster gegen Einzelschocks.',
      source: 'Demo · Earnings-Tracker', publishedAt: minutesAgo(60 * 50), tags: ['Earnings', 'Marktbreite'],
    },
    {
      id: 's4', impact: 'positive', category: 'Europa', icon: 'Building2', horizon: 'Mittelfristig', scoreEffect: 0.3,
      title: 'DAX trotzt der Wall Street – Rüstung und Industrie gefragt',
      summary: 'Der deutsche Leitindex erholt sich vom schwachen November und notiert wieder über 25.800 Punkten.',
      why: 'Europäische Indizes sind weniger tech-lastig. Staatliche Investitionsprogramme in Verteidigung und Infrastruktur stützen zyklische Werte – ein Diversifikationsvorteil gegenüber den USA.',
      source: 'Demo · Börse Frankfurt', publishedAt: minutesAgo(60 * 72), tags: ['DAX', 'Rüstung'],
    },
    {
      id: 's5', impact: 'longterm-risk', category: 'Quantencomputing', icon: 'Atom', horizon: 'Langfristig', scoreEffect: -0.2,
      title: 'Geheimdienst drängt auf sofortige Umstellung auf Post-Quanten-Kryptografie',
      summary: 'Behörden und Banken sollen ihre Verschlüsselung deutlich schneller auf quantensichere Verfahren (NIST FIPS 203/204/205) migrieren.',
      why: 'Quantencomputer könnten RSA und Elliptische-Kurven-Kryptografie brechen, die heute Online-Banking, Zahlungsverkehr und Wertpapierabwicklung schützen. Die Migration kostet Banken und Versicherer Milliarden – profitieren können Cybersecurity-Anbieter.',
      source: 'Demo · Cyber-Security-Briefing', publishedAt: minutesAgo(60 * 98), tags: ['Quanten', 'Banken', 'Cybersecurity'],
    },
    {
      id: 's6', impact: 'longterm-chance', category: 'Produktivität', icon: 'Sparkles', horizon: 'Langfristig', scoreEffect: 0.2,
      title: 'Studie: KI-Agenten heben Produktivität in Dienstleistungsbranchen messbar',
      summary: 'Erste belastbare Daten zeigen Effizienzgewinne bei Versicherungen, Banken und Softwareentwicklung.',
      why: 'Wenn KI nicht nur Chipherstellern, sondern der breiten Wirtschaft höhere Margen bringt, rechtfertigt das höhere Bewertungen auch außerhalb des Tech-Sektors.',
      source: 'Demo · Research-Desk', publishedAt: minutesAgo(60 * 140), tags: ['KI', 'Margen'],
    },
  ],
};

// =====================================================================
//  KRYPTO
// =====================================================================
const crypto = {
  id: 'crypto',
  label: 'Krypto',
  icon: 'Bitcoin',
  tagline: 'Bitcoin · Ethereum · Solana · Altcoin-Index',
  narrative:
    'Die Warnung vor Quantencomputern hat eine Kapitulationswelle mit Milliarden-Liquidationen ausgelöst, Spot-ETFs verzeichnen Rekordabflüsse. Der heftige Rebound vom Tief zeigt aber, dass Käufer bei diesen Niveaus wieder zugreifen.',
  indices: [
    { id: 'bitcoin', name: 'Bitcoin', symbol: 'BTC', value: 46070, change: 9.9, currency: 'USD', spark: series(51, 46070, { vol: 0.03, drift: 0.012 }) },
    { id: 'ethereum', name: 'Ethereum', symbol: 'ETH', value: 1425, change: 7.4, currency: 'USD', spark: series(53, 1425, { vol: 0.035, drift: 0.014 }) },
    { id: 'solana', name: 'Solana', symbol: 'SOL', value: 60.8, change: 10.6, currency: 'USD', spark: series(57, 60.8, { vol: 0.04, drift: 0.015 }) },
    { id: 'altindex', name: 'Altcoin-Index', symbol: 'ALT', value: 1128.4, change: 8.2, currency: 'Pkt', spark: series(59, 1128.4, { vol: 0.04, drift: 0.016 }) },
  ],
  kpis: [
    {
      id: 'feargreed', label: 'Crypto Fear & Greed', icon: 'Gauge', source: 'alternative.me (0–100)',
      value: 8, valueText: '8 / 100', status: 'Extreme Angst', delta: 2, deltaUnit: ' Pkt', deltaDecimals: 0, deltaLabel: 'ggü. gestern',
      subScore: 1.2, weight: 0.3, spark: series(61, 8, { vol: 0.2, drift: 0.04 }),
      explanation: 'Mit 6–8 Punkten auf dem tiefsten Stand seit Jahren. Solche Extremwerte markierten in der Vergangenheit oft Zyklustiefs – sind aber keine Garantie.',
    },
    {
      id: 'etfflows', label: 'Spot-BTC-ETF-Flüsse', icon: 'Wallet', source: 'Nettozuflüsse (7 Tage)',
      value: -2.1, valueText: '−2,1 Mrd $', status: 'Starke Abflüsse', delta: -6.2, deltaUnit: ' Mrd $', deltaLabel: 'im November',
      subScore: 1.8, weight: 0.25, spark: series(67, 40, { vol: 0.09, drift: 0.02 }),
      explanation: 'Seit über zehn Handelstagen ziehen institutionelle Anleger Geld ab; der November brachte Rekordabflüsse. Ohne ETF-Nachfrage fehlt der wichtigste Käufer.',
    },
    {
      id: 'onchain', label: 'On-Chain-Aktivität', icon: 'Network', source: 'Aktive Adressen & Börsen-Zuflüsse',
      value: 31, valueText: '+31 %', status: 'Panik-Volumen', delta: 31, deltaUnit: ' %', deltaDecimals: 0, deltaLabel: 'Coins zu Börsen',
      subScore: 3.4, weight: 0.25, spark: series(71, 31, { vol: 0.1 }),
      explanation: 'Stark gestiegene Börsenzuflüsse zeigen Verkaufsdruck. Gleichzeitig ziehen langfristige Halter Coins in Cold Wallets ab – ein frühes Akkumulationssignal.',
    },
    {
      id: 'dominance', label: 'BTC-Dominanz', icon: 'PieChart', source: 'Anteil an Gesamt-Marktkapitalisierung',
      value: 54.4, valueText: '54,4 %', status: 'Flucht in Qualität', delta: 1.6, deltaUnit: ' %-Pkt', deltaLabel: '30 Tage',
      subScore: 3.0, weight: 0.2, spark: series(73, 54.4, { vol: 0.006, drift: -0.001 }),
      explanation: 'Kapital flieht aus Altcoins in Bitcoin. Steigende Dominanz in fallenden Märkten ist typisch für Risikoaversion; Altcoins fallen überproportional.',
    },
  ],
  history: scoreHistory(202, [4.4, 4.0, 3.1, 3.6, 1.6, 2.1]),
  drivers: withSens({ inflation: -0.9, rates: -2.2, tech: 1.1, regulation: -1.8, quantum: -3.2, geopolitics: -0.7 }),
  news: [
    {
      id: 'c1', impact: 'negative', category: 'Quantencomputing', icon: 'Atom', horizon: 'Kurzfristig', scoreEffect: -1.4,
      title: 'Quanten-Schock: Bitcoin fällt nach Behörden-Warnung auf 2-Jahres-Tief',
      summary: 'Die Aufforderung, „sofort“ auf Post-Quanten-Kryptografie umzusteigen, löste einen Tagesverlust von −13 % und rund 2 Mrd $ Liquidationen aus.',
      why: 'Bitcoin-Signaturen basieren auf ECDSA (secp256k1). Ein ausreichend großer Quantencomputer könnte mit Shors Algorithmus aus öffentlichen Schlüsseln die privaten berechnen. Die Warnung verkürzt den gefühlten Zeitrahmen bis zum „Q-Day“ – und damit die Zeit, die das Netzwerk für ein Upgrade hat.',
      source: 'Demo · Krypto-Desk', publishedAt: minutesAgo(60 * 75), tags: ['Quanten', 'Bitcoin', 'Liquidationen'],
    },
    {
      id: 'c2', impact: 'longterm-risk', category: 'Quantencomputing', icon: 'ShieldAlert', horizon: 'Langfristig', scoreEffect: -0.6,
      title: 'Forscher senken Qubit-Bedarf zum Knacken elliptischer Kurven um Faktor ~20',
      summary: 'Neue Algorithmen-Optimierungen reduzieren die nötigen Quantenressourcen deutlich. Schätzungen zufolge liegen bis zu ein Drittel aller BTC auf Adressen mit offengelegtem Public Key.',
      why: 'Besonders gefährdet sind alte Adressen (P2PK, wiederverwendete Adressen), deren öffentlicher Schlüssel bereits on-chain sichtbar ist – darunter Millionen „schlafender“ Coins. Fallen sie in falsche Hände, droht ein massiver Angebotsschock und Vertrauensverlust.',
      source: 'Demo · Research-Preprint', publishedAt: minutesAgo(60 * 30), tags: ['ECDSA', 'Shor', 'Q-Day'],
    },
    {
      id: 'c3', impact: 'longterm-chance', category: 'Protokoll-Upgrade', icon: 'Lock', horizon: 'Langfristig', scoreEffect: 0.5,
      title: 'BIP-360: Quantenresistenter Adresstyp gewinnt Unterstützung',
      summary: 'Der Vorschlag für einen neuen Output-Typ mit Post-Quanten-Signaturen ist im BIP-Repository, die Debatte über das Auslaufen alter Signaturen (BIP-361) läuft.',
      why: 'Ein geordneter Migrationspfad ist die beste Antwort auf das Quantenrisiko. Je früher ein Soft Fork Konsens findet, desto geringer das Risiko eines chaotischen Notfall-Upgrades – das würde das Vertrauen in Bitcoin als Wertspeicher stärken.',
      source: 'Demo · Dev-Mailingliste', publishedAt: minutesAgo(60 * 20), tags: ['BIP-360', 'Post-Quanten', 'Soft-Fork'],
    },
    {
      id: 'c4', impact: 'negative', category: 'ETF-Flüsse', icon: 'Wallet', horizon: 'Kurzfristig', scoreEffect: -0.7,
      title: 'Spot-Bitcoin-ETFs: 716 Mio $ Abfluss an einem Tag, November mit Rekordminus',
      summary: 'Die Abflussserie hält seit mehr als zehn Handelstagen an – große Vermögensverwalter reduzieren ihr Engagement.',
      why: 'ETFs waren seit 2024 der größte strukturelle Käufer. Fließt dort Geld ab, müssen die Emittenten echte Bitcoin verkaufen – das erhöht das Angebot am Spotmarkt direkt.',
      source: 'Demo · Fund-Flow-Monitor', publishedAt: minutesAgo(60 * 70), tags: ['ETF', 'Institutionelle'],
    },
    {
      id: 'c5', impact: 'negative', category: 'Notenbanken', icon: 'Landmark', horizon: 'Kurzfristig', scoreEffect: -0.4,
      title: 'Drohende Fed-Zinserhöhung entzieht Risiko-Assets Liquidität',
      summary: 'Steigende Realzinsen und ein starker Dollar belasten Krypto als liquiditätsgetriebene Anlageklasse.',
      why: 'Krypto korreliert stark mit der globalen Geldmenge. Höhere Zinsen erhöhen die Opportunitätskosten für zinslose Assets wie Bitcoin und verteuern gehebelte Positionen.',
      source: 'Demo · Makro-Desk', publishedAt: minutesAgo(60 * 6), tags: ['Fed', 'Liquidität'],
    },
    {
      id: 'c6', impact: 'neutral', category: 'Regulierung', icon: 'Scale', horizon: 'Mittelfristig', scoreEffect: 0.1,
      title: 'SEC-Konsultation zu Krypto-Verwahrung endet – Branche hofft auf klare Regeln',
      summary: 'Nach dem Scheitern eines Marktstruktur-Gesetzes im Senat versucht die Aufsicht, per Verordnung Rechtssicherheit zu schaffen.',
      why: 'Klare Verwahrungsregeln senken die Hürden für Banken und Pensionskassen. Bleibt die Rechtslage unklar, halten sich große Investoren weiter zurück.',
      source: 'Demo · Regulatory Watch', publishedAt: minutesAgo(60 * 12), tags: ['SEC', 'Custody'],
    },
  ],
};

// =====================================================================
//  ETFs & ROHSTOFFE
// =====================================================================
const etfs = {
  id: 'etfs',
  label: 'ETFs & Rohstoffe',
  icon: 'Layers',
  tagline: 'Tech-ETFs · Dividenden-ETFs · Gold · Öl',
  narrative:
    'Sparpläne und ETF-Zuflüsse bleiben auf Rekordkurs und stützen den Markt strukturell. Gold leidet dagegen unter steigenden Realzinsen und dem starken Dollar, und die hohe Tech-Gewichtung in Welt-ETFs ist ein Klumpenrisiko.',
  indices: [
    { id: 'techetf', name: 'Tech-ETF (Nasdaq 100)', symbol: 'QQQ', value: 672.4, change: -2.35, currency: 'USD', spark: series(81, 672.4, { vol: 0.018 }) },
    { id: 'divetf', name: 'Dividenden-ETF', symbol: 'VHYL', value: 74.82, change: -0.38, currency: 'EUR', spark: series(83, 74.82, { vol: 0.007, drift: 0.001 }) },
    { id: 'gold', name: 'Gold', symbol: 'XAU', value: 3668.5, change: 0.62, currency: 'USD/oz', spark: series(87, 3668.5, { vol: 0.011, drift: -0.002 }) },
    { id: 'brent', name: 'Brent-Öl', symbol: 'BRENT', value: 92.94, change: -2.5, currency: 'USD/bbl', spark: series(89, 92.94, { vol: 0.016, drift: -0.002 }) },
  ],
  kpis: [
    {
      id: 'flows', label: 'ETF-Nettozuflüsse', icon: 'TrendingUp', source: 'US-ETFs, November',
      value: 229.8, valueText: '+229,8 Mrd $', status: 'Rekordniveau', delta: 18, deltaUnit: ' %', deltaDecimals: 0, deltaLabel: 'ggü. Vormonat',
      subScore: 8.4, weight: 0.3, spark: series(91, 229.8, { vol: 0.06, drift: 0.01 }),
      explanation: 'Trotz Kursrutsch fließt weiter massiv Geld in ETFs – auch Europa steuert auf ein Rekordjahr zu. Sparpläne wirken als stetiger Käufer und dämpfen Abstürze.',
    },
    {
      id: 'gold', label: 'Gold-Momentum', icon: 'Gem', source: 'Goldpreis vs. Realzins',
      value: -6.3, valueText: '−6,3 %', status: '3. Verlustmonat', delta: -22, deltaUnit: ' %', deltaDecimals: 0, deltaLabel: 'vom Hoch (April)',
      subScore: 3.2, weight: 0.2, spark: series(93, 3668, { vol: 0.012, drift: -0.003 }),
      explanation: 'Gold fiel im November um 6,3 % und liegt gut 20 % unter dem April-Hoch über 4.700 $. Steigende Realzinsen erhöhen die Opportunitätskosten des zinslosen Metalls.',
    },
    {
      id: 'dividend', label: 'Dividendenrendite', icon: 'Coins', source: 'Global High Dividend vs. Anleihen',
      value: 3.4, valueText: '3,4 %', status: 'Unter Anleihen', delta: -1.67, deltaUnit: ' %-Pkt', deltaDecimals: 2, deltaLabel: 'vs. 10J-Rendite',
      subScore: 4.4, weight: 0.2, spark: series(97, 3.4, { vol: 0.01 }),
      explanation: 'Value- und Dividendenstrategien sind als „sicherer Hafen“ gefragt, doch mit 5 % Rendite bei US-Anleihen verlieren Dividenden ihren Einkommensvorteil.',
    },
    {
      id: 'concentration', label: 'Index-Konzentration', icon: 'PieChart', source: 'Anteil Magnificent 7 am S&P 500',
      value: 34.2, valueText: '34,2 %', status: 'Klumpenrisiko', delta: 2.1, deltaUnit: ' %-Pkt', deltaLabel: '12 Monate', deltaGoodWhen: 'down',
      subScore: 3.1, weight: 0.3, spark: series(99, 34.2, { vol: 0.008, drift: -0.001 }),
      explanation: 'Jeder dritte Dollar in einem S&P-500-ETF steckt in sieben Aktien. Breit gestreut ist ein „Welt-ETF“ damit nur auf dem Papier – Tech-Schocks schlagen voll durch.',
    },
  ],
  history: scoreHistory(303, [5.9, 5.6, 4.3, 5.2, 4.8, 5.1]),
  drivers: withSens({ inflation: -0.6, rates: -1.6, tech: 1.4, regulation: -0.5, quantum: -0.4, geopolitics: -0.6 }),
  news: [
    {
      id: 'e1', impact: 'positive', category: 'ETF-Flüsse', icon: 'TrendingUp', horizon: 'Mittelfristig', scoreEffect: 0.6,
      title: 'Rekordmonat: Fast 230 Mrd $ fließen in US-ETFs',
      summary: 'Anleger nutzen den Rücksetzer zum Nachkaufen. Auch europäische UCITS-ETFs steuern auf ein Rekordjahr zu.',
      why: 'Stetige Zuflüsse aus Sparplänen sind ein struktureller Puffer: Sie kaufen unabhängig von Schlagzeilen und stabilisieren Kurse in Abverkaufsphasen.',
      source: 'Demo · Fund-Flow-Monitor', publishedAt: minutesAgo(60 * 28), tags: ['ETF', 'Sparpläne'],
    },
    {
      id: 'e2', impact: 'negative', category: 'Gold', icon: 'Gem', horizon: 'Kurzfristig', scoreEffect: -0.5,
      title: 'Gold mit drittem Monatsverlust in Folge – Zinserwartungen belasten',
      summary: 'Das Edelmetall fiel bis auf rund 3.610 $ je Unze; seit Jahresbeginn steht ein Minus von etwa 7 %.',
      why: 'Gold bringt keine Zinsen. Steigen die realen Anleiherenditen und der Dollar, wird Halten teurer und für Nicht-Dollar-Käufer unattraktiver – Gold-ETFs verzeichnen Abflüsse.',
      source: 'Demo · Rohstoff-Desk', publishedAt: minutesAgo(60 * 120), tags: ['Gold', 'Realzins', 'Dollar'],
    },
    {
      id: 'e3', impact: 'positive', category: 'Öl & Energie', icon: 'Droplet', horizon: 'Kurzfristig', scoreEffect: 0.3,
      title: 'Brent fällt auf unter 93 $ – US-Förderung auf Rekordhoch',
      summary: 'Nach dem Kriegs-Hoch von über 115 $ entspannt sich der Ölmarkt weiter.',
      why: 'Sinkende Energiepreise senken Inflationsdruck und Kosten für Industrie und Verbraucher – gut für breite Aktien-ETFs, schlecht für Energie-ETFs.',
      source: 'Demo · Energie-Monitor', publishedAt: minutesAgo(60 * 74), tags: ['Öl', 'Inflation'],
    },
    {
      id: 'e4', impact: 'longterm-risk', category: 'Indexstruktur', icon: 'PieChart', horizon: 'Langfristig', scoreEffect: -0.4,
      title: 'Klumpenrisiko: Magnificent 7 machen über ein Drittel des S&P 500 aus',
      summary: 'Selbst „breit gestreute“ Welt-ETFs bestehen zu rund einem Viertel aus US-Tech-Konzernen.',
      why: 'Kapitalgewichtete Indizes kaufen automatisch mehr von dem, was gestiegen ist. Kommt es zu einer KI-Korrektur, verlieren Welt-ETFs stärker, als viele Sparer erwarten. Gleichgewichtete ETFs gewinnen daher an Beliebtheit.',
      source: 'Demo · Index-Research', publishedAt: minutesAgo(60 * 160), tags: ['Konzentration', 'Equal-Weight'],
    },
    {
      id: 'e5', impact: 'longterm-risk', category: 'Quantencomputing', icon: 'Atom', horizon: 'Langfristig', scoreEffect: -0.2,
      title: 'Banken-Infrastruktur: Post-Quanten-Migration bis 2030 wird zur Pflichtaufgabe',
      summary: 'Der EU-Fahrplan sieht vor, kritische Systeme bis 2030 auf quantensichere Verschlüsselung umzustellen.',
      why: '„Harvest now, decrypt later“: Angreifer speichern heute verschlüsselte Finanzdaten, um sie später mit Quantencomputern zu entschlüsseln. Die Umrüstung belastet Bankmargen – Cybersecurity- und Quanten-ETFs gelten als Profiteure.',
      source: 'Demo · Cyber-Security-Briefing', publishedAt: minutesAgo(60 * 96), tags: ['PQC', 'Banken', 'Cybersecurity'],
    },
    {
      id: 'e6', impact: 'longterm-chance', category: 'Themen-ETFs', icon: 'Cpu', horizon: 'Langfristig', scoreEffect: 0.3,
      title: 'Infrastruktur-ETFs profitieren vom Stromhunger der KI-Rechenzentren',
      summary: 'Versorger, Netzbetreiber und Kupferproduzenten verzeichnen steigende Investitionsbudgets.',
      why: 'Der KI-Ausbau braucht nicht nur Chips, sondern Strom und Netze. Das verschiebt Kapital in defensive Sektoren mit planbaren Erträgen – eine Alternative zum volatilen Tech-ETF.',
      source: 'Demo · Themen-Research', publishedAt: minutesAgo(60 * 210), tags: ['Infrastruktur', 'Energie'],
    },
  ],
};

export const marketData = { stocks, crypto, etfs };
export const MARKET_ORDER = ['stocks', 'crypto', 'etfs'];
export const SIMULATOR_PRESETS = PRESETS;
export const DATA_AS_OF = '2026-12-06';
