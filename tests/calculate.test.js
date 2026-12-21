// Tests for the money rules. Run with:  npm test
// The first block is the acceptance examples from the handoff file, updated
// for the laundry check (added 21 Dec 2026: +€3, also needed for the streak).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS as S } from '../src/settings.js';
import {
  calculateWeek, calculateReport, calculateState, nextWarningState, ownIdeaAmount, overdueWeeks, STATUS,
} from '../src/logic/calculate.js';
import { daysOfWeek, weekStartOf, addDays, today } from '../src/logic/dates.js';

const MON = '2026-12-21';
const ALL = { breakfast: true, lunch: true, dinner: true };

/** Build a week. skip = list of [dayIndex, meal] that were NOT done. */
function makeWeek(weekStart, { room = true, laundry = true, skip = [], ownIdeas = [], confirmed = true } = {}) {
  const days = {};
  daysOfWeek(weekStart).forEach((d, i) => {
    days[d] = { ...ALL };
    skip.filter(([idx]) => idx === i).forEach(([, meal]) => { days[d][meal] = false; });
  });
  return { weekStart, days, checks: { room, laundry }, ownIdeas, confirmed };
}
const emptyWeek = (weekStart) => ({ weekStart, days: {}, checks: {}, ownIdeas: [], confirmed: true });

// ── Acceptance tests from the handoff ───────────────────────────

test('full week + tidy room + laundry pays 7 + 3 + 3 + 5 = €18, streak counter +1', () => {
  const r = calculateWeek(makeWeek(MON), S, 0);
  assert.equal(r.total, 18);
  assert.equal(r.streakCountAfter, 1);
});

test('dinner missed on Wednesday pays 6 + 3 + 3 = €12, no streak bonus, counter back to 0', () => {
  const r = calculateWeek(makeWeek(MON, { skip: [[2, 'dinner']] }), S, 2);
  assert.equal(r.total, 12);
  assert.equal(r.streakBonus, 0);
  assert.equal(r.streakCountAfter, 0);
});

test('fourth full-streak week in a row adds €15 and resets the counter', () => {
  const r = calculateWeek(makeWeek(MON), S, 3);
  assert.equal(r.bigStreakBonus, 15);
  assert.equal(r.total, 33);
  assert.equal(r.streakCountAfter, 0);
});

test('report: maths 5 (was 4), English 6 (unchanged) pays €90', () => {
  const prev = { date: '2026-10-01', grades: { maths: 4, english: 6 } };
  const now = { date: '2027-02-01', grades: { maths: 5, english: 6 } };
  assert.equal(calculateReport(now, prev, S).total, 90);
});

test('two confirmed €0 weeks in a row → no Wi-Fi after school', () => {
  const state = calculateState({ weeks: [emptyWeek(MON), emptyWeek(addDays(MON, 7))] }, S);
  assert.equal(state.warningStatus, STATUS.NO_WIFI);
});

test('balance €10 and an €18 week → balance €0 and paid off', () => {
  const settings = { ...S, startBalance: 10 };
  const state = calculateState({ weeks: [makeWeek(MON)] }, settings);
  assert.equal(state.balance, 0);
  assert.equal(state.paidOff, true);
  assert.equal(state.history[0].paid, 10);
});

// ── Extra checks ────────────────────────────────────────────────

test('"away" (not home) counts as a done meal', () => {
  const w = makeWeek(MON);
  w.days[MON].lunch = 'away';
  assert.equal(calculateWeek(w, S, 0).daysComplete, 7);
});

test('own-idea amounts stay between €2 and €5; not set yet = €0', () => {
  assert.equal(ownIdeaAmount(1, S), 2);
  assert.equal(ownIdeaAmount(9, S), 5);
  assert.equal(ownIdeaAmount(3, S), 3);
  assert.equal(ownIdeaAmount(null, S), 0);
  const w = makeWeek(MON, { ownIdeas: [{ text: 'Vacuum', amount: 4 }, { text: 'Trash', amount: null }] });
  assert.equal(calculateWeek(w, S, 0).total, 22);
});

test('full days without a tidy room: no streak', () => {
  const r = calculateWeek(makeWeek(MON, { room: false }), S, 1);
  assert.equal(r.total, 10); // 7 meals + 3 laundry
  assert.equal(r.streakCountAfter, 0);
});

test('full days + tidy room but laundry not done: no streak', () => {
  const r = calculateWeek(makeWeek(MON, { laundry: false }), S, 1);
  assert.equal(r.total, 10); // 7 meals + 3 room
  assert.equal(r.isStreakWeek, false);
});

test('older saved weeks with roomTidy still count the room', () => {
  const r = calculateWeek({ weekStart: MON, days: {}, roomTidy: true, ownIdeas: [] }, S, 0);
  assert.equal(r.checksPay, 3);
});

test('streak counter carries across confirmed weeks and pays the big bonus on week 4', () => {
  const weeks = [0, 7, 14, 21, 28].map((n) => makeWeek(addDays(MON, n)));
  const state = calculateState({ weeks }, S);
  assert.deepEqual(state.history.map((h) => h.earned), [18, 18, 18, 33, 18]);
  assert.equal(state.streakCount, 1);
  assert.equal(state.balance, 1600 - 105);
});

test('one unconfirmed week keeps the streak; two in a row reset it', () => {
  assert.equal(calculateState({ weeks: [makeWeek(MON), makeWeek(addDays(MON, 14))] }, S).streakCount, 2);
  assert.equal(calculateState({ weeks: [makeWeek(MON), makeWeek(addDays(MON, 21))] }, S).streakCount, 1);
});

test('unconfirmed weeks are not €0 weeks for warnings', () => {
  const state = calculateState({ weeks: [emptyWeek(MON), emptyWeek(addDays(MON, 14))] }, S);
  assert.equal(state.warningStatus, STATUS.NO_WIFI); // 2 confirmed €0 weeks, the gap is ignored
});

test('overdue weeks: ended weeks that were never confirmed', () => {
  const weeks = [makeWeek(MON)]; // 21–27 Dec confirmed
  // On Wed 13 Jan: weeks of 28 Dec and 4 Jan are overdue
  assert.deepEqual(overdueWeeks(weeks, S, '2027-01-13'), ['2026-12-28', '2027-01-04']);
  // On Sunday the 27th the current week is not overdue yet; on Monday it is
  assert.deepEqual(overdueWeeks([], S, '2026-12-27'), []);
  assert.deepEqual(overdueWeeks([], S, '2026-12-28'), ['2026-12-21']);
});

test('unconfirmed weeks do not change the balance', () => {
  const state = calculateState({ weeks: [makeWeek(MON, { confirmed: false })] }, S);
  assert.equal(state.balance, 1600);
});

test('warning ladder: 1 → warning, 2 → no Wi-Fi, 4 → take back', () => {
  let st = { level: 0, zeroWeeks: 0, paidWeeks: 0 };
  const seen = [];
  for (let i = 0; i < 4; i++) { st = nextWarningState(st, 0, S); seen.push(st.status); }
  assert.deepEqual(seen, [STATUS.WARNING, STATUS.NO_WIFI, STATUS.NO_WIFI, STATUS.TAKE_BACK]);
});

test('Let us talk warning clears after 1 paid week', () => {
  const st = nextWarningState({ level: 0, zeroWeeks: 0, paidWeeks: 0 }, 0, S);
  assert.equal(st.status, STATUS.WARNING);
  assert.equal(nextWarningState(st, 5, S).status, STATUS.NORMAL);
});

test('No Wi-Fi ends after 1 paid week, then "be careful" until 2 paid weeks in a row', () => {
  let st = { level: 2, zeroWeeks: 2, paidWeeks: 0 };
  st = nextWarningState(st, 5, S);
  assert.equal(st.status, STATUS.CAREFUL);
  st = nextWarningState(st, 5, S);
  assert.equal(st.status, STATUS.NORMAL);
});

test('a €0 week during "be careful" brings back the sanction that had ended', () => {
  let st = nextWarningState({ level: 2, zeroWeeks: 2, paidWeeks: 0 }, 5, S);
  st = nextWarningState(st, 0, S);
  assert.equal(st.status, STATUS.NO_WIFI);
  st = nextWarningState(st, 0, S); // 3rd €0 week → still no Wi-Fi
  st = nextWarningState(st, 0, S); // 4th → take back
  assert.equal(st.status, STATUS.TAKE_BACK);

  let tb = nextWarningState({ level: 3, zeroWeeks: 4, paidWeeks: 0 }, 5, S);
  assert.equal(tb.status, STATUS.CAREFUL);
  tb = nextWarningState(tb, 0, S);
  assert.equal(tb.status, STATUS.TAKE_BACK);
});

test('first report has no level-up bonus; grade 4.5 → 5 is a level up', () => {
  assert.equal(calculateReport({ date: '2027-02-01', grades: { maths: 7 } }, null, S).total, 100);
  const r = calculateReport({ date: '2027-02-01', grades: { maths: 5 } }, { grades: { maths: 4.5 } }, S);
  assert.equal(r.total, 40);
});

test('grade pay table', () => {
  const pay = (g) => calculateReport({ grades: { x: g } }, null, S).total;
  assert.deepEqual([1, 4, 5, 6, 7, 8].map(pay), [0, 0, 15, 50, 100, 100]);
});

test('reports and weeks both lower the balance, in date order', () => {
  const state = calculateState({
    weeks: [makeWeek(MON)],
    reports: [{ date: '2027-01-10', grades: { maths: 6 } }],
  }, S);
  assert.equal(state.balance, 1600 - 18 - 50 - 25); // maths 6 is up from the starting 4.5
  assert.deepEqual(state.history.map((h) => h.kind), ['week', 'report']);
});

test('first report in the full picture is compared with the starting grades (maths 4.5)', () => {
  const state = calculateState({ weeks: [], reports: [{ date: '2027-02-01', grades: { Maths: 5, english: 6 } }] }, S);
  // maths: 15 + 25 level-up; english: 50, no starting grade so no bonus
  assert.equal(state.history[0].earned, 90);
});

test('today() always gives YYYY-MM-DD, whatever way the browser writes dates', () => {
  const proto = Intl.DateTimeFormat.prototype;
  const original = Object.getOwnPropertyDescriptor(proto, 'format');
  // Pretend the browser writes whole dates as 12/21/2026
  Object.defineProperty(proto, 'format', { configurable: true, get: () => () => '12/21/2026' });
  try {
    assert.equal(today('Europe/Amsterdam', new Date('2026-12-21T12:00:00Z')), '2026-12-21');
  } finally {
    Object.defineProperty(proto, 'format', original);
  }
  assert.equal(today('Not/AZone', new Date('2026-12-21T12:00:00Z')).length, 10);
});

test('dates: weeks start on Monday; today uses Amsterdam time', () => {
  assert.equal(weekStartOf('2026-12-27'), MON); // Sunday → Monday before
  assert.equal(weekStartOf(MON), MON);
  // 23:30 UTC on 31 Dec is already 1 Jan in Amsterdam
  assert.equal(today('Europe/Amsterdam', new Date('2026-12-31T23:30:00Z')), '2027-01-01');
});
