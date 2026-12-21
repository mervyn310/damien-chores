// Tests for src/logic/clean.js: odd data from the Sheet is cleaned, normal data is kept.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanData } from '../src/logic/clean.js';

const normal = {
  weeks: {
    '2026-12-21': {
      weekStart: '2026-12-21',
      days: { '2026-12-21': { breakfast: true, lunch: 'away', dinner: false } },
      checks: { room: true, laundry: false },
      ownIdeas: [{ id: 'a1', date: '2026-12-22', text: 'Vacuumed', amount: 3 }, { id: 'b2', date: '2026-12-23', text: 'Trash', amount: null }],
      confirmed: true,
      confirmedAt: '2026-12-27',
    },
  },
  reports: [{ date: '2027-02-01', grades: { maths: 5, English: 6 } }],
  settings: { chores: { roomTidy: 4 }, grades: { levelUpBonus: 30 }, dadPin: '2468', ownIdeaExamples: ['Water the plants'] },
};

test('normal data passes through unchanged', () => {
  assert.deepEqual(cleanData(normal), normal);
});

test('code hidden in data is removed or made harmless', () => {
  const bad = {
    weeks: {
      '<img src=x onerror=alert(1)>': { days: {} },
      '2026-12-21': {
        days: { '"><script>': { breakfast: true }, '2026-12-21': { breakfast: '<b>' } },
        checks: { 'x"><b>': true },
        ownIdeas: [{ date: '<b>', text: 'x'.repeat(500), amount: 'lots' }],
        confirmed: 'yes',
      },
    },
    reports: [{ date: 'soon', grades: {} }],
    settings: { weeklyChecks: [{ label: '<script>' }], chores: { roomTidy: '<b>' }, dadPin: 1234 },
  };
  const c = cleanData(bad);
  assert.deepEqual(Object.keys(c.weeks), ['2026-12-21']);
  const w = c.weeks['2026-12-21'];
  assert.deepEqual(Object.keys(w.days), ['2026-12-21']);
  assert.equal(w.days['2026-12-21'].breakfast, true);   // turned into a plain true/false
  assert.deepEqual(w.checks, {});
  assert.equal(w.ownIdeas[0].date, '2026-12-21');
  assert.equal(w.ownIdeas[0].text.length, 80);
  assert.equal(w.ownIdeas[0].amount, null);
  assert.equal(w.confirmed, false);
  assert.deepEqual(c.reports, []);
  assert.equal(c.settings.weeklyChecks, undefined);   // not changeable from data
  assert.deepEqual(c.settings.chores, {});
  assert.equal(c.settings.dadPin, '1234');
});

test('older own ideas without an id get a fixed one', () => {
  const c = cleanData({ weeks: { '2026-12-21': { ownIdeas: [{ date: '2026-12-22', text: 'x' }] } } });
  assert.equal(c.weeks['2026-12-21'].ownIdeas[0].id, '2026-12-22-0');
});

test('empty or broken data becomes empty data', () => {
  assert.deepEqual(cleanData(null), { weeks: {}, reports: [], settings: {} });
  assert.deepEqual(cleanData('nonsense'), { weeks: {}, reports: [], settings: {} });
});
