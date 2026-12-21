// ─────────────────────────────────────────────────────────────
// CALCULATE: all the money rules from the contract.
//
// This file only does sums. It never saves anything, never shows anything
// on screen and never reads the clock, so it is easy to test (see
// tests/calculate.test.js). Every amount comes from `settings`
// (see src/settings.js); there are no euro amounts written in this file.
//
// The data it works with (all plain objects):
//
//   week = {
//     weekStart: '2026-12-21',          // the Monday
//     days: {                           // one entry per day that has ticks
//       '2026-12-21': { breakfast: true, lunch: 'away', dinner: true },
//     },                                // 'away' (not home) counts as done
//     roomTidy: true,                   // Dad's Sunday room check
//     ownIdeas: [ { text: 'Vacuumed', amount: 3 } ],  // amount set by Dad (null = not yet)
//     confirmed: true,                  // locked on Sunday by both
//   }
//
//   report = {
//     date: '2027-02-05',
//     grades: { maths: 5, english: 6 },   // subject → grade (1–8)
//   }
//
// Subject names are compared in lower case ("Maths" = "maths").
// ─────────────────────────────────────────────────────────────

import { addDays, daysOfWeek } from './dates.js';

export const MEALS = ['breakfast', 'lunch', 'dinner'];

/** True when breakfast, lunch and dinner are all ticked (or marked 'away'). */
export function isDayComplete(day) {
  if (!day) return false;
  return MEALS.every((meal) => Boolean(day[meal]));
}

/** An own-idea amount, kept between the min and max in settings. null → 0 (not set yet). */
export function ownIdeaAmount(amount, settings) {
  if (amount === null || amount === undefined || amount === '') return 0;
  const { ownIdeaMin, ownIdeaMax } = settings.chores;
  return Math.min(ownIdeaMax, Math.max(ownIdeaMin, Math.round(Number(amount))));
}

/**
 * Money for one week.
 *
 * streakCountBefore: the streak counter after the previous week (0, 1, 2 or 3).
 * Returns every part of the sum, so screens can show where the money came from.
 */
export function calculateWeek(week, settings, streakCountBefore = 0) {
  const c = settings.chores;
  const dates = daysOfWeek(week.weekStart);

  const daysComplete = dates.filter((d) => isDayComplete(week.days?.[d])).length;
  const mealsPay = daysComplete * c.allMealsPerDay;
  const roomPay = week.roomTidy ? c.roomTidy : 0;
  const ownIdeasPay = (week.ownIdeas || [])
    .reduce((sum, idea) => sum + ownIdeaAmount(idea.amount, settings), 0);

  const isStreakWeek = daysComplete === 7 && Boolean(week.roomTidy);
  const streakBonus = isStreakWeek ? c.weekStreakBonus : 0;

  let streakCountAfter = isStreakWeek ? streakCountBefore + 1 : 0;
  let bigStreakBonus = 0;
  if (streakCountAfter >= c.bigStreakWeeks) {
    bigStreakBonus = c.bigStreakBonus;
    streakCountAfter = 0; // counter starts again after the big bonus
  }

  const total = mealsPay + roomPay + ownIdeasPay + streakBonus + bigStreakBonus;

  return {
    daysComplete,
    mealsPay,
    roomPay,
    ownIdeasPay,
    isStreakWeek,
    streakBonus,
    bigStreakBonus,
    streakCountAfter,
    total,
  };
}

/** € paid for one grade, from the pay table in settings. */
export function gradePay(grade, settings) {
  const row = settings.grades.payTable
    .slice()
    .sort((a, b) => b.minGrade - a.minGrade)
    .find((r) => Number(grade) >= r.minGrade);
  return row ? row.pay : 0;
}

/**
 * Money for one school report.
 * previousReport may be null (first report). A subject only gets the
 * level-up bonus if it was on the previous report and is now higher.
 */
export function calculateReport(report, previousReport, settings) {
  const prev = {};
  Object.entries(previousReport?.grades || {}).forEach(([k, v]) => { prev[k.trim().toLowerCase()] = v; });
  const lines = Object.entries(report.grades).map(([subject, grade]) => {
    const pay = gradePay(grade, settings);
    const before = prev[subject.trim().toLowerCase()];
    const levelUp = before !== undefined && before !== null && Number(grade) > Number(before);
    const levelUpBonus = levelUp ? settings.grades.levelUpBonus : 0;
    return { subject, grade: Number(grade), previous: before ?? null, pay, levelUpBonus, total: pay + levelUpBonus };
  });
  return { lines, total: lines.reduce((s, l) => s + l.total, 0) };
}

// Warning levels, from calm to serious.
export const STATUS = {
  NORMAL: 'normal',
  WARNING: 'warning',     // "Let's talk"
  NO_WIFI: 'noWifi',      // no Wi-Fi after school until 6 pm
  TAKE_BACK: 'takeBack',  // Dad takes the computer back
};
const LEVELS = [STATUS.NORMAL, STATUS.WARNING, STATUS.NO_WIFI, STATUS.TAKE_BACK];

/**
 * Moves the warning status on by one confirmed week.
 *
 * state = { level: 0–3, zeroWeeks: n, paidWeeks: n }  (level is an index into LEVELS)
 *
 * - A €0 week adds to zeroWeeks; the level goes up when a threshold is reached
 *   (it never goes down because of a €0 week).
 * - A paid week adds to paidWeeks. A plain warning clears after 1 paid week.
 *   No Wi-Fi / take-back clear after `paidWeeksToRecover` paid weeks in a row.
 */
export function nextWarningState(state, weekTotal, settings) {
  const z = settings.zeroWeeks;
  let { level, zeroWeeks, paidWeeks } = state;

  if (weekTotal <= 0) {
    zeroWeeks += 1;
    paidWeeks = 0;
    let reached = 0;
    if (zeroWeeks >= z.warningAt) reached = 1;
    if (zeroWeeks >= z.noWifiAt) reached = 2;
    if (zeroWeeks >= z.takeBackAt) reached = 3;
    level = Math.max(level, reached);
  } else {
    zeroWeeks = 0;
    paidWeeks += 1;
    if (level === 1) level = 0;
    if (level >= 2 && paidWeeks >= z.paidWeeksToRecover) level = 0;
  }
  return { level, zeroWeeks, paidWeeks, status: LEVELS[level] };
}

/**
 * The whole picture: balance, history, streak counter and warning status.
 *
 * data = { weeks: [week, …], reports: [report, …] }
 * Only confirmed weeks count. Unconfirmed weeks are ignored here (the
 * "This week" screen previews them with calculateWeek).
 *
 * Streak counter: carries from one week to the next, but if a week was
 * skipped (never confirmed), the counter starts again at 0.
 * Warning status: skipped weeks (e.g. holidays) are simply not counted.
 */
export function calculateState(data, settings) {
  const weeks = (data.weeks || [])
    .filter((w) => w.confirmed)
    .sort((a, b) => a.weekStart.localeCompare(b.weekStart));
  const reports = (data.reports || [])
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));

  // Build one list of money events in date order. A week counts on its Sunday.
  const events = [
    ...weeks.map((w) => ({ kind: 'week', date: addDays(w.weekStart, 6), week: w })),
    // The first report is compared with the starting grades in settings.
    ...reports.map((r, i) => ({
      kind: 'report', date: r.date, report: r,
      previous: reports[i - 1] || { grades: settings.startingGrades || {} },
    })),
  ].sort((a, b) => a.date.localeCompare(b.date) || (a.kind === 'week' ? -1 : 1));

  let balance = settings.startBalance;
  let streakCount = 0;
  let lastWeekStart = null;
  let warning = { level: 0, zeroWeeks: 0, paidWeeks: 0, status: STATUS.NORMAL };
  const history = [];

  for (const ev of events) {
    let earned;
    let detail;
    if (ev.kind === 'week') {
      const continues = lastWeekStart && addDays(lastWeekStart, 7) === ev.week.weekStart;
      const before = continues ? streakCount : 0;
      detail = calculateWeek(ev.week, settings, before);
      streakCount = detail.streakCountAfter;
      lastWeekStart = ev.week.weekStart;
      warning = nextWarningState(warning, detail.total, settings);
      earned = detail.total;
    } else {
      detail = calculateReport(ev.report, ev.previous, settings);
      earned = detail.total;
    }

    // The balance only goes down, and never below €0.
    const paid = Math.min(earned, balance);
    balance -= paid;
    history.push({ kind: ev.kind, date: ev.date, earned, paid, balanceAfter: balance, detail });
  }

  return {
    balance,
    paidOff: balance === 0,
    streakCount,
    warningStatus: warning.status,
    zeroWeeks: warning.zeroWeeks,
    history,
  };
}
