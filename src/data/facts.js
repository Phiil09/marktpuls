// Geprüfte Forschungsergebnisse mit Quelle. Nur aufnehmen, was in der Quelle steht.
export const SOURCES = {
  bessembinder: ['Bessembinder: Do stocks outperform Treasury bills? (Journal of Financial Economics, 2018)', 'https://wpcarey.asu.edu/department-finance/faculty-research/do-stocks-outperform-treasury-bills'],
  spiva: ['S&P Dow Jones Indices: SPIVA U.S. Year-End 2025', 'https://www.spglobal.com/spdji/en/spiva/article/spiva-us-year-end-2025/'],
  ubs: ['UBS Global Investment Returns Yearbook 2026, öffentliche Zusammenfassung', 'https://www.ubs.com/content/dam/assets/wm/static/cio/documents/giry2026-summary-public.pdf'],
  vanguard: ['Vanguard: Cost averaging. Invest now or temporarily hold your cash?', 'https://corporate.vanguard.com/content/dam/corp/research/pdf/cost_averaging_invest_now_or_temporarily_hold_your_cash.pdf'],
  daytrading: ['Chague, De-Losso, Giovannetti: Day trading for a living?', 'https://papers.ssrn.com/sol3/papers.cfm?abstract_id=3423101'],
  taiwan: ['Barber, Lee, Liu, Odean, Zhang: Learning fast or slow', 'https://aeaweb.org/conference/2019/preliminary/paper/ZKnGb4Zh'],
  bis: ['BIZ Bulletin 69: Crypto shocks and retail losses (2023)', 'https://www.bis.org/publ/bisbull69.htm'],
  liu: ['Liu, Tsyvinski: Risks and Returns of Cryptocurrency (Review of Financial Studies, 2021)', 'https://www.nber.org/papers/w24877'],
  golden: ['Erb, Harvey: The Golden Constant', 'https://people.duke.edu/~charvey/Research/Published_Papers/P128_The_golden_constant.pdf'],
  silver: ['State Street: Silver is no substitute for gold', 'https://www.ssga.com/sg/en/institutional/insights/silver-is-no-substitute-for-gold'],
  mop: ['Moskowitz, Ooi, Pedersen: Time series momentum (Journal of Financial Economics, 2012)', 'https://fairmodel.econ.yale.edu/ec439/jpde.pdf'],
  mclean: ['McLean, Pontiff: Does Academic Research Destroy Stock Return Predictability? (Journal of Finance, 2016)', 'https://econpapers.repec.org/RePEc:bla:jfinan:v:71:y:2016:i:1:p:5-32'],
  park: ['Park, Irwin: What do we know about the profitability of technical analysis? (Journal of Economic Surveys, 2007)', 'https://econpapers.repec.org/RePEc:bla:jecsur:v:21:y:2007:i:4:p:786-826'],
  gap: ['Morningstar: Mind the Gap 2026', 'https://www.morningstar.com/en-us/business/insights/research/mind-the-gap'],
  french: ['Kenneth French Data Library (US-Markt und 49 Branchen, täglich seit 1926)', 'https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html'],
  coinmetrics: ['Coin Metrics Community Data (Bitcoin und Ethereum)', 'https://github.com/coinmetrics/data'],
};

export const FACTS = {
  stocks: [
    ['Wenige Aktien machen fast den ganzen Gewinn', 'Nur 4 % der US-Firmen erklären den gesamten Vermögenszuwachs seit 1926. 58 % der Aktien schlugen über ihre Lebenszeit nicht einmal sichere Staatspapiere.', 'bessembinder'],
    ['Auch Profis liegen meist daneben', '79 % der aktiven US-Fonds für große Firmen schnitten 2025 schlechter ab als der S&P 500.', 'spiva'],
    ['Daytrading lohnt sich fast nie', 'In Brasilien verloren 97 % der Anfänger, die mindestens 300 Tage dabeiblieben, Geld.', 'daytrading'],
  ],
  crypto: [
    ['Die meisten App-Nutzer haben verloren', 'In fast allen Ländern machte die Mehrheit der Nutzer von Krypto-Apps zwischen 2015 und 2022 Verlust mit Bitcoin.', 'bis'],
    ['Krypto folgt eigenen Regeln', 'Die Kurse hängen kaum an den Faktoren, die Aktien bewegen. Aufmerksamkeit und Schwung spielten in der Studie eine große Rolle.', 'liu'],
    ['Schwankung kostet Anleger Rendite', 'Bei Krypto-ETFs lag die Rendite der Anleger rund 14 Prozentpunkte pro Jahr unter der des Fonds. Viele kauften spät und verkauften früh.', 'gap'],
  ],
  etfs: [
    ['Gold schützt nur unzuverlässig vor Inflation', 'In 28 Jahren mit mehr als 3 % Inflation fiel Gold 13-mal. Seit 1900 stieg es real um 1,3 % pro Jahr.', 'ubs'],
    ['Teures Gold brachte später wenig', 'War Gold im Vergleich zur Inflation teuer, folgten im Schnitt schwache zehn Jahre.', 'golden'],
    ['Silber ist kein kleines Gold', 'In 40 Jahren gab es bei Silber 20 Rückgänge von mindestens 10 %, bei Gold nur 6.', 'silver'],
    ['Sofort anlegen schlug meistens Warten', 'Alles auf einmal anzulegen war in rund zwei Dritteln der Fälle besser, als es über Monate zu verteilen.', 'vanguard'],
  ],
};
