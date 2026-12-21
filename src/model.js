// ─────────────────────────────────────────────────────────────
// MODEL: small helpers that read and change the saved data.
// Screens use these instead of poking at the data directly.
// No money maths here; that lives in src/logic/calculate.js.
// ─────────────────────────────────────────────────────────────

import { DEFAULT_SETTINGS } from './settings.js';
import { weekStartOf, today, addDays } from './logic/dates.js';
import { calculateState } from './logic/calculate.js';

/** Default settings with Dad's saved changes on top. */
export function getSettings(data) {
  const s = data.settings || {};
  return {
    ...DEFAULT_SETTINGS,
    ...s,
    chores: { ...DEFAULT_SETTINGS.chores, ...(s.chores || {}) },
    grades: { ...DEFAULT_SETTINGS.grades, ...(s.grades || {}) },
    zeroWeeks: { ...DEFAULT_SETTINGS.zeroWeeks, ...(s.zeroWeeks || {}) },
  };
}

/** Today's date in the family time zone. */
export function todayDate(data) {
  return today(getSettings(data).timeZone);
}

/** The week that starts on this Monday. Creates an empty one if needed. */
export function getWeek(data, weekStart) {
  if (!data.weeks[weekStart]) {
    data.weeks[weekStart] = { weekStart, days: {}, roomTidy: false, ownIdeas: [], confirmed: false };
  }
  return data.weeks[weekStart];
}

/** Read-only look at a week (does not create it). */
export function peekWeek(data, weekStart) {
  return data.weeks[weekStart] || { weekStart, days: {}, roomTidy: false, ownIdeas: [], confirmed: false };
}

/**
 * Can Damien still change this day?
 * Yes if: not in the future, not before the loan started, and the week
 * has not been confirmed (locked) yet. Past days are allowed on purpose.
 */
export function canEditDay(data, date) {
  const settings = getSettings(data);
  if (date > todayDate(data)) return false;
  if (date < settings.startDate) return false;
  return !peekWeek(data, weekStartOf(date)).confirmed;
}

/** Turn a meal on/off, or set it to 'away' (not home). */
export function setMeal(data, date, meal, value) {
  const week = getWeek(data, weekStartOf(date));
  week.days[date] = { ...(week.days[date] || {}), [meal]: value };
}

/** Add an own-idea job. Dad sets the amount on Sunday. */
export function addOwnIdea(data, date, text) {
  const week = getWeek(data, weekStartOf(date));
  week.ownIdeas.push({ date, text: text.trim(), amount: null });
}

/** Balance, streak, warnings and history: everything for the balance screen. */
export function getState(data) {
  return calculateState(
    { weeks: Object.values(data.weeks), reports: data.reports },
    getSettings(data),
  );
}

/**
 * The streak counter going into this week: the counter after last week,
 * or 0 if last week was not confirmed (a gap breaks the streak).
 */
export function streakBefore(data, weekStart) {
  const earlier = Object.values(data.weeks)
    .filter((w) => w.confirmed && w.weekStart < weekStart);
  if (!earlier.length) return 0;
  const state = calculateState({ weeks: earlier, reports: [] }, getSettings(data));
  const last = earlier.map((w) => w.weekStart).sort().pop();
  return last === addDays(weekStart, -7) ? state.streakCount : 0;
}
