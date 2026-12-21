// ─────────────────────────────────────────────────────────────
// MODEL: small helpers that read and change the saved data.
// Screens use these instead of poking at the data directly.
// No money maths here; that lives in src/logic/calculate.js.
// ─────────────────────────────────────────────────────────────

import { DEFAULT_SETTINGS } from './settings.js';
import { weekStartOf, today, addDays } from './logic/dates.js';
import { calculateState, calculateWeek, streakSurvivesGap, overdueWeeks } from './logic/calculate.js';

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
    data.weeks[weekStart] = { weekStart, days: {}, checks: {}, ownIdeas: [], confirmed: false };
  }
  return data.weeks[weekStart];
}

/** Read-only look at a week (does not create it). */
export function peekWeek(data, weekStart) {
  return data.weeks[weekStart] || { weekStart, days: {}, checks: {}, ownIdeas: [], confirmed: false };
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
/** A new short id for an own idea (made before the change, so a re-applied change keeps it). */
export function newIdeaId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

export function addOwnIdea(data, date, text, id = newIdeaId()) {
  const week = getWeek(data, weekStartOf(date));
  if (week.ownIdeas.some((i) => i.id === id)) return; // already added
  week.ownIdeas.push({ id, date, text: text.trim(), amount: null });
}

/** Damien fixes the text of an own idea (only before the week is confirmed). */
export function editOwnIdea(data, weekStart, id, text) {
  const idea = getWeek(data, weekStart).ownIdeas.find((i) => i.id === id);
  if (idea) idea.text = text.trim();
}

/** Balance, streak, warnings and history: everything for the balance screen. */
export function getState(data) {
  return calculateState(
    { weeks: Object.values(data.weeks), reports: data.reports },
    getSettings(data),
  );
}

/**
 * The streak counter going into this week: the counter after the last
 * confirmed week, or 0 if too many weeks in between were never confirmed.
 */
export function streakBefore(data, weekStart) {
  const earlier = Object.values(data.weeks)
    .filter((w) => w.confirmed && w.weekStart < weekStart);
  if (!earlier.length) return 0;
  const state = calculateState({ weeks: earlier, reports: [] }, getSettings(data));
  const last = earlier.map((w) => w.weekStart).sort().pop();
  return streakSurvivesGap(last, weekStart, getSettings(data)) ? state.streakCount : 0;
}

// ── Dad's actions ─────────────────────────────────────────────

/** Is this the PIN Dad set (or the default from settings.js)? */
export function checkPin(data, pin) {
  return String(pin) === String(getSettings(data).dadPin);
}

/** Dad ticks (or unticks) a Sunday check, e.g. id 'room' or 'laundry'. */
export function setCheck(data, weekStart, id, done) {
  const week = getWeek(data, weekStart);
  week.checks = { ...(week.checks || {}), [id]: done };
  if (id === 'room') delete week.roomTidy; // old field, no longer used
}

/** Dad sets the € for one own-idea job. */
export function setIdeaAmount(data, weekStart, id, amount) {
  const idea = getWeek(data, weekStart).ownIdeas.find((i) => i.id === id);
  if (idea) idea.amount = amount;
}

/** Remove an own idea (Damien before the week is confirmed, or Dad on Sunday). */
export function removeIdea(data, weekStart, id) {
  const week = getWeek(data, weekStart);
  week.ownIdeas = week.ownIdeas.filter((i) => i.id !== id);
}

/** Dad's list of suggested own ideas, shown to Damien. Saved in the Sheet. */
export function setOwnIdeaExamples(data, list) {
  data.settings = { ...(data.settings || {}), ownIdeaExamples: list };
}

/** Lock the week: it now counts towards the balance and can't be changed. */
export function confirmWeek(data, weekStart, when) {
  const week = getWeek(data, weekStart);
  week.confirmed = true;
  week.confirmedAt = when;
}

/** Undo a confirm (only offered for the most recent confirmed week, for mistakes). */
export function unconfirmWeek(data, weekStart) {
  const week = getWeek(data, weekStart);
  week.confirmed = false;
  delete week.confirmedAt;
}

/** The most recent confirmed week, or null. */
export function lastConfirmedWeekStart(data) {
  return Object.values(data.weeks).filter((w) => w.confirmed)
    .map((w) => w.weekStart).sort().pop() || null;
}

/** The report just before this date, or the starting grades. Used for level-up. */
export function previousReport(data, date) {
  const earlier = data.reports.filter((r) => r.date < date)
    .sort((a, b) => a.date.localeCompare(b.date));
  return earlier.pop() || { grades: getSettings(data).startingGrades || {} };
}

/** Add a report, or replace the one with the same date. */
export function saveReport(data, report) {
  data.reports = data.reports.filter((r) => r.date !== report.date);
  data.reports.push(report);
  data.reports.sort((a, b) => a.date.localeCompare(b.date));
}

export function deleteReport(data, date) {
  data.reports = data.reports.filter((r) => r.date !== date);
}

/** Save Dad's settings changes (only what differs is kept by the caller). */
export function saveSettings(data, settings) {
  data.settings = settings;
}

/** Weeks that have ended but were never confirmed (for the reminder flags). */
export function getOverdueWeeks(data) {
  return overdueWeeks(Object.values(data.weeks), getSettings(data), todayDate(data));
}

/**
 * Readable tables for the Google Sheet's "History" and "Weeks" tabs.
 * Built from the same sums the app shows, so the Sheet always agrees.
 */
export function getSheetSummary(data) {
  const settings = getSettings(data);
  const state = getState(data);
  const historyRows = state.history.map((h) => [
    h.date,
    h.kind === 'week' ? 'Week' : 'School report',
    h.earned,
    h.paid,
    h.balanceAfter,
  ]);
  const checks = settings.weeklyChecks || [];
  const weeksRows = Object.values(data.weeks)
    .sort((a, b) => a.weekStart.localeCompare(b.weekStart))
    .map((w) => {
      const money = calculateWeek(w, settings, 0);
      return [
        w.weekStart,
        w.confirmed ? 'yes' : 'no',
        money.daysComplete,
        ...money.checks.map((c) => (c.done ? 'yes' : 'no')),
        (w.ownIdeas || []).map((i) => `${i.text} (${i.amount ? '€' + i.amount : '?'})`).join('; '),
      ];
    });
  return {
    historyHeader: ['Date', 'What', 'Earned €', 'Paid off €', 'Balance left €'],
    historyRows,
    weeksHeader: ['Week (Monday)', 'Confirmed', 'Full meal days', ...checks.map((c) => c.label), 'Own ideas'],
    weeksRows,
  };
}

/**
 * Every change the app can make, by name. sync.js applies changes by name
 * (e.g. 'setMeal') so that unsent changes can be saved on the phone while
 * offline and sent later. Each one is safe to apply twice.
 */
export const ACTIONS = {
  setMeal, addOwnIdea, editOwnIdea, removeIdea, setIdeaAmount, setCheck,
  confirmWeek, unconfirmWeek, saveReport, deleteReport, saveSettings, setOwnIdeaExamples,
};
