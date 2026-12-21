// Date helpers.
//
// All dates in the app are plain text in the form 'YYYY-MM-DD' (for example
// '2026-12-21'). That avoids time-zone surprises: a date is just a day.
// Weeks run Monday to Sunday, and a week is named by its Monday.

const DAY_MS = 24 * 60 * 60 * 1000;

function toUTC(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUTC(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Add (or subtract, with a negative number) whole days to a date. */
export function addDays(dateStr, days) {
  return fromUTC(toUTC(dateStr) + days * DAY_MS);
}

/** 0 = Monday … 6 = Sunday */
export function weekdayIndex(dateStr) {
  const jsDay = new Date(toUTC(dateStr)).getUTCDay(); // 0 = Sunday
  return (jsDay + 6) % 7;
}

/** The Monday of the week that contains this date. */
export function weekStartOf(dateStr) {
  return addDays(dateStr, -weekdayIndex(dateStr));
}

/** The 7 dates (Monday … Sunday) of the week that starts on this Monday. */
export function daysOfWeek(weekStart) {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
}

/** Today's date in the family's time zone, as 'YYYY-MM-DD'. */
export function today(timeZone = 'Europe/Amsterdam', now = new Date()) {
  // Build the date from its parts: the way a whole date is written
  // (21/12/2026, 12/21/2026, 2026-12-21…) differs between phones and browsers.
  let parts;
  try {
    parts = new Intl.DateTimeFormat('en-US', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(now);
  } catch {
    // Unknown time zone name: use the phone's own time zone.
    parts = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  }
  const get = (type) => parts.find((p) => p.type === type).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}
