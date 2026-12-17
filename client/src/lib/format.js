// Date helpers work on local 'YYYY-MM-DD' strings to avoid UTC off-by-one bugs.

export function todayISO(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDaysISO(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  return todayISO(new Date(y, m - 1, d + n));
}

const asDate = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const formatDate = (iso, opts = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) =>
  asDate(iso).toLocaleDateString('en-IN', opts);

export const dayParts = (iso) => {
  const d = asDate(iso);
  return {
    weekday: d.toLocaleDateString('en-IN', { weekday: 'short' }),
    day: d.getDate(),
    month: d.toLocaleDateString('en-IN', { month: 'short' }),
  };
};

/** '18:00' -> '6:00 PM' */
export function formatTime(t) {
  const [h, m] = t.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${suffix}`;
}

export const formatPrice = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

export const SPORT_EMOJI = {
  badminton: '🏸',
  football: '⚽',
  tennis: '🎾',
  cricket: '🏏',
  basketball: '🏀',
  'table tennis': '🏓',
  squash: '🎾',
  swimming: '🏊',
  volleyball: '🏐',
  pickleball: '🏓',
};
export const sportEmoji = (sport = '') => SPORT_EMOJI[sport.toLowerCase()] || '🏟️';
