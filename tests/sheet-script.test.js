// Tests for google/Code.gs (the code inside the Google Sheet), run with a pretend Sheet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { makeGas } from './helpers/fake-google.js';

const CODE = fileURLToPath(new URL('../google/Code.gs', import.meta.url));
const post = (gas, body) => JSON.parse(gas.ctx.doPost({ postData: { contents: JSON.stringify(body) } }).text);
const get = (gas) => JSON.parse(gas.ctx.doGet().text);

test('a new Sheet has version 0 and no data', () => {
  assert.deepEqual(get(makeGas(CODE)), { version: 0, data: null });
});

test('save then load, including data bigger than one Sheet cell', () => {
  const gas = makeGas(CODE);
  const data = { weeks: {}, note: 'x'.repeat(95000) };
  assert.deepEqual(post(gas, { baseVersion: 0, data }), { ok: true, version: 1 });
  const back = get(gas);
  assert.equal(back.version, 1);
  assert.equal(back.data.note.length, 95000);
});

test('a save based on an old version is refused with the newest data', () => {
  const gas = makeGas(CODE);
  post(gas, { baseVersion: 0, data: { a: 1 } });
  const res = post(gas, { baseVersion: 0, data: { a: 2 } });
  assert.equal(res.conflict, true);
  assert.deepEqual(res.data, { a: 1 });
});

test('Sunday reminder lists only the checks not ticked yet', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-27T12:00:00Z') }); // Sunday 1 pm Amsterdam
  const gas = makeGas(CODE);
  const ask = () => gas.ctx.doGet({ parameter: { reminder: 'sunday' } }).text;
  assert.equal(ask(), 'Sunday check today: tidy your room and do and fold the laundry.');
  post(gas, { baseVersion: 0, data: { weeks: { '2026-12-21': { checks: { room: true } } } } });
  assert.equal(ask(), 'Sunday check today: do and fold the laundry.');
  post(gas, { baseVersion: 1, data: { weeks: { '2026-12-21': { checks: { room: true, laundry: true } } } } });
  assert.equal(ask(), '');
});

test('the readable History tab is written from the summary', () => {
  const gas = makeGas(CODE);
  post(gas, { baseVersion: 0, data: {}, summary: { historyHeader: ['Date', 'Paid'], historyRows: [['2026-12-27', 18]], weeksHeader: ['Week'], weeksRows: [] } });
  assert.equal(gas.sheets.History.cells['2,2'], 18);
});
