// Formatierung (deutsches Zahlenformat)

const nf = (min, max) => new Intl.NumberFormat('de-DE', { minimumFractionDigits: min, maximumFractionDigits: max });

export function formatPrice(value) {
  if (value == null) return '–';
  if (value >= 1000) return nf(0, 0).format(value);
  if (value >= 10) return nf(2, 2).format(value);
  if (value >= 1) return nf(2, 4).format(value);
  // Sehr kleine Kurse (z. B. Meme-Coins): 4 signifikante Stellen
  return new Intl.NumberFormat('de-DE', { maximumSignificantDigits: 4 }).format(value);
}

export function formatPercent(value, decimals = 2, withSign = true) {
  if (value == null || Number.isNaN(value)) return '–';
  const sign = value < 0 ? '−' : withSign && value > 0 ? '+' : '';
  return `${sign}${nf(decimals, decimals).format(Math.abs(value))} %`;
}

export function formatSigned(value, decimals = 1) {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '±';
  return `${sign}${nf(decimals, decimals).format(Math.abs(value))}`;
}
