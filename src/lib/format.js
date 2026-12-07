// Formatierung (deutsches Zahlenformat)

const nf = (min, max) => new Intl.NumberFormat('de-DE', { minimumFractionDigits: min, maximumFractionDigits: max });

export function formatNumber(value, decimals = 2) {
  if (value == null || Number.isNaN(value)) return '–';
  return nf(decimals, decimals).format(value);
}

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
  const sign = withSign && value > 0 ? '+' : '';
  return `${sign}${nf(decimals, decimals).format(value)} %`;
}

export function formatSigned(value, decimals = 1) {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '±';
  return `${sign}${nf(decimals, decimals).format(Math.abs(value))}`;
}

export function timeAgo(date) {
  const diff = Math.max(0, (Date.now() - new Date(date).getTime()) / 1000);
  if (diff < 60) return 'gerade eben';
  if (diff < 3600) return `vor ${Math.round(diff / 60)} Min.`;
  if (diff < 86400) return `vor ${Math.round(diff / 3600)} Std.`;
  const d = Math.round(diff / 86400);
  return d === 1 ? 'vor 1 Tag' : `vor ${d} Tagen`;
}

export function formatClock(date) {
  return new Date(date).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
}
