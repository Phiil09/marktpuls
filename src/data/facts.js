// Geprüfte Forschungsergebnisse mit Quelle. Nur aufnehmen, was in der Quelle steht.
export const SOURCES = {
  bessembinder: ['Bessembinder: Do stocks outperform Treasury bills? (Journal of Financial Economics, 2018)', 'https://wpcarey.asu.edu/department-finance/faculty-research/do-stocks-outperform-treasury-bills'],
  spiva: ['S&P Dow Jones Indices: SPIVA U.S. Year-End 2025', 'https://www.spglobal.com/spdji/en/spiva/article/spiva-us-year-end-2025/'],
  ubs: ['UBS Global Investment Returns Yearbook 2026, öffentliche Zusammenfassung', 'https://www.ubs.com/content/dam/assets/wm/static/cio/documents/giry2026-summary-public.pdf'],
  vanguard: ['Vanguard: Cost averaging. Invest now or temporarily hold your cash?', 'https://corporate.vanguard.com/content/dam/corp/research/pdf/cost_averaging_invest_now_or_temporarily_hold_your_cash.pdf'],
  daytrading: ['Chague, De-Losso, Giovannetti: Day trading for a living?', 'https://papers.ssrn.com/sol3/papers.cfm?abstract_id=3423101'],
  taiwan: ['Barber, Lee, Liu, Odean, Zhang: Learning fast or slow', 'https://aeaweb.org/conference/2019/preliminary/paper/ZKnGb4Zh'],
  bis: ['BIZ Bulletin 69: Crypto shocks and retail losses (2023)', 'https://www.bis.org/publ/bisbull69.htm'],
  biswp: ['BIZ Working Paper 1049: Crypto trading and Bitcoin prices', 'https://www.bis.org/publ/work1049.htm'],
  imf: ['IWF: Crypto Prices Move More in Sync With Stocks (2022)', 'https://www.imf.org/en/blogs/articles/2022/01/11/crypto-prices-move-more-in-sync-with-stocks-posing-new-risks'],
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
    ['Wenige Aktien machen fast den ganzen Gewinn', 'Von 1926 bis 2016 kam der ganze Mehrgewinn der US-Aktien gegenüber sicheren Staatspapieren von nur 4 % der Firmen. 58 % der Aktien schlugen diese Papiere nicht.', 'bessembinder'],
    ['Auch Profis liegen meist daneben', '79 % der aktiven US-Fonds für große Firmen schnitten 2025 schlechter ab als der S&P 500.', 'spiva'],
    ['Daytrading lohnt sich fast nie', 'In Brasilien verloren 97 % der Anfänger mit Index-Futures, die mindestens 300 Tage dabeiblieben, Geld (Start 2013 bis 2015).', 'daytrading'],
  ],
  crypto: [
    ['Die meisten App-Nutzer haben wohl verloren', 'Laut einer Schätzung der BIZ machte in fast allen Ländern die Mehrheit der Nutzer von Krypto-Apps zwischen 2015 und 2022 Verlust mit Bitcoin.', 'bis'],
    ['Krypto läuft öfter mit Aktien mit', 'Von 2017 bis 2019 hatten Bitcoin und der S&P 500 fast nichts miteinander zu tun. 2020 und 2021 bewegten sie sich deutlich öfter gemeinsam.', 'imf'],
    ['Schlechtes Timing kostet Rendite', 'Bei US-Bitcoin-ETFs verdienten die Anleger 2024 und 2025 rund 22 % pro Jahr, fast 14 Prozentpunkte weniger als die ETFs selbst. Viel Geld kam erst nach dem großen Anstieg.', 'gap'],
  ],
  etfs: [
    ['Gold schützt nur unzuverlässig vor Inflation', 'In 28 Jahren mit mehr als 3 % Inflation fiel Gold 13-mal. Seit 1900 stieg es real um 1,3 % pro Jahr.', 'ubs'],
    ['Teures Gold brachte später wenig', 'Seit 1975 gilt: War Gold im Vergleich zur Inflation teuer, waren die zehn Jahre danach im Schnitt schwach.', 'golden'],
    ['Silber ist kein kleines Gold', 'Von 1986 bis 2026 fiel Silber in den Quartalsdaten 20-mal um mindestens 10 %, Gold nur 6-mal. Die Zahlen stammen von einem Anbieter von Gold-ETFs.', 'silver'],
    ['Sofort anlegen schlug meistens Warten', 'Alles auf einmal anzulegen war in rund zwei Dritteln der Fälle besser, als es über Monate zu verteilen.', 'vanguard'],
  ],
};
