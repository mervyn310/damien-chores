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
//     checks: { room: true, laundry: false },  // Dad's Sunday checks (settings.weeklyChecks)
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

import { addDays, daysOfWeek, weekStartOf as weekStartOfDate } from './dates.js';

export const MEALS = ['breakfast', 'lunch', 'dinner'];

/** True when breakfast, lunch and dinner are all ticked (or marked 'away'). */
export function isDayComplete(day) {
  if (!day) return false;
  return MEALS.every((meal) => Boolean(day[meal]));
}

/** Is this Sunday check ticked? (Older saved weeks used `roomTidy` for the room.) */
export function isChecked(week, id) {
  if (week.checks && id in week.checks) return Boolean(week.checks[id]);
  return id === 'room' ? Boolean(week.roomTidy) : false;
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
  const checks = (settings.weeklyChecks || []).map((chk) => {
    const done = isChecked(week, chk.id);
    return { ...chk, done, pay: done ? (c[chk.payKey] || 0) : 0 };
  });
  const checksPay = checks.reduce((sum, chk) => sum + chk.pay, 0);
  const ownIdeasPay = (week.ownIdeas || [])
    .reduce((sum, idea) => sum + ownIdeaAmount(idea.amount, settings), 0);

  const isStreakWeek = daysComplete === 7 && checks.every((chk) => chk.done);
  const streakBonus = isStreakWeek ? c.weekStreakBonus : 0;

  let streakCountAfter = isStreakWeek ? streakCountBefore + 1 : 0;
  let bigStreakBonus = 0;
  if (streakCountAfter >= c.bigStreakWeeks) {
    bigStreakBonus = c.bigStreakBonus;
    streakCountAfter = 0; // counter starts again after the big bonus
  }

  const total = mealsPay + checksPay + ownIdeasPay + streakBonus + bigStreakBonus;

  return {
    daysComplete,
    mealsPay,
    checks,      // one line per Sunday check: { id, icon, label, done, pay }
    checksPay,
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
  CAREFUL: 'careful',     // after No Wi-Fi / take-back ends: "be careful" (preventative)
  NO_WIFI: 'noWifi',      // no Wi-Fi after school until 6 pm
  TAKE_BACK: 'takeBack',  // Dad takes the computer back
};
const LEVELS = [STATUS.NORMAL, STATUS.WARNING, STATUS.NO_WIFI, STATUS.TAKE_BACK];

/**
 * Moves the warning status on by one confirmed week.
 *
 * state = { level: 0–3, zeroWeeks: n, paidWeeks: n, careful: 0|2|3 }
 *   level   = index into LEVELS (normal, warning, no Wi-Fi, take-back)
 *   careful = the level that ended, while in the "be careful" period (0 = not)
 *
 * Rules (agreed with Dad, 21 Dec 2026):
 * - A €0 week adds to zeroWeeks; the level goes up when a threshold is reached.
 * - "Let's talk" clears after 1 paid week.
 * - No Wi-Fi / take-back also end after 1 paid week, but then show a calm
 *   "be careful" warning until `paidWeeksToRecover` paid weeks in a row.
 * - A €0 week during "be careful" brings back the level that had ended.
 */
export function nextWarningState(state, weekTotal, settings) {
  const z = settings.zeroWeeks;
  const thresholds = [0, z.warningAt, z.noWifiAt, z.takeBackAt];
  let { level, zeroWeeks, paidWeeks, careful = 0 } = state;

  if (weekTotal <= 0) {
    zeroWeeks += 1;
    paidWeeks = 0;
    if (careful) {
      // Back to the level that had ended, and keep counting from there.
      level = careful;
      zeroWeeks = Math.max(zeroWeeks, thresholds[careful]);
      careful = 0;
    }
    let reached = 0;
    for (let i = 1; i < thresholds.length; i++) if (zeroWeeks >= thresholds[i]) reached = i;
    level = Math.max(level, reached);
  } else {
    zeroWeeks = 0;
    paidWeeks += 1;
    if (level === 1) level = 0;
    if (level >= 2) { careful = level; level = 0; }
    if (careful && paidWeeks >= z.paidWeeksToRecover) careful = 0;
  }
  const status = careful ? STATUS.CAREFUL : LEVELS[level];
  return { level, zeroWeeks, paidWeeks, careful, status };
}

/**
 * Does the streak carry over from the confirmed week `prevWeekStart` to the
 * confirmed week `weekStart`? Yes if they are next to each other, or if the
 * number of unconfirmed weeks between them is small enough (settings).
 */
export function streakSurvivesGap(prevWeekStart, weekStart, settings) {
  const allowed = settings.chores.unconfirmedWeeksAllowed ?? 1;
  return weekStart <= addDays(prevWeekStart, 7 * (allowed + 1));
}

/**
 * Ended weeks (Monday–Sunday all in the past) that were never confirmed.
 * weeks: all saved weeks. today: 'YYYY-MM-DD'. Returns Mondays, oldest first.
 */
export function overdueWeeks(weeks, settings, today) {
  const confirmed = new Set(weeks.filter((w) => w.confirmed).map((w) => w.weekStart));
  const out = [];
  let monday = weekStartOfDate(settings.startDate);
  while (addDays(monday, 6) < today) {
    if (!confirmed.has(monday)) out.push(monday);
    monday = addDays(monday, 7);
  }
  return out;
}

/**
 * The whole picture: balance, history, streak counter and warning status.
 *
 * data = { weeks: [week, …], reports: [report, …] }
 * Only confirmed weeks count. Unconfirmed weeks are ignored here (the
 * "This week" screen previews them with calculateWeek).
 *
 * Streak counter: carries from one confirmed week to the next. One week
 * that was never confirmed is skipped over (the streak survives); two or
 * more unconfirmed weeks in a row reset it to 0.
 * Warning status: unconfirmed weeks are not counted as €0 weeks.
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
      const continues = lastWeekStart && streakSurvivesGap(lastWeekStart, ev.week.weekStart, settings);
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
    carefulAfter: warning.careful === 3 ? STATUS.TAKE_BACK : warning.careful === 2 ? STATUS.NO_WIFI : null,
    zeroWeeks: warning.zeroWeeks,
    history,
  };
}
