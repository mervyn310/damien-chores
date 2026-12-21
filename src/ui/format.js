// Small helpers to show numbers, dates and text nicely on screen.

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 1600 → "€1,600" (whole euros only). */
export function euro(n) {
  return '€' + Math.round(n).toLocaleString('en-GB');
}

/** '2026-12-21' → "Mon 21 Dec" */
export function dayLabel(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const jsDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${DAY_NAMES[(jsDay + 6) % 7]} ${d} ${MONTHS[m - 1]}`;
}

/** '2026-12-21' → "21 Dec" */
export function shortDate(dateStr) {
  const [, m, d] = dateStr.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}

/** Makes typed text safe to put on the page. */
export function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export const MEAL_INFO = {
  breakfast: { icon: '🍳', label: 'Breakfast' },
  lunch: { icon: '🥪', label: 'Lunch' },
  dinner: { icon: '🍝', label: 'Dinner' },
};

/** Tick symbol for one meal: done, not home, or not yet. */
export function mealMark(value) {
  if (value === 'away') return '🏠';
  return value ? '✅' : '⬜';
}
