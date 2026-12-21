// ─────────────────────────────────────────────────────────────
// SYNC: keeps this device's data and the Google Sheet in step.
//
// - Not connected to a Sheet: data is saved on this device only.
// - Connected: every change is applied on screen at once, then sent to
//   the Sheet. If the other phone saved first, we take the newest data
//   from the Sheet and apply our change again on top (so nothing is lost).
// - No internet: changes are kept ON THE PHONE (even if the app is
//   closed) and sent when the internet is back, the app is opened again,
//   or "Not saved yet · tap to retry" is tapped.
//
// A change is a named action from model.js (ACTIONS) plus its values, e.g.
//   change('setMeal', '2026-12-21', 'lunch', true)
// Names and values can be stored as text, which is what lets unsent
// changes survive the app being closed.
// ─────────────────────────────────────────────────────────────

import { loadData as loadLocal, saveData as saveLocal, emptyData } from './storage/local.js';
import * as sheet from './storage/sheet.js';
import { getSheetSummary, ACTIONS } from './model.js';
import { cleanData } from './logic/clean.js';

export const sync = {
  data: null,       // the family's data, as shown on screen
  version: 0,       // the Sheet's version this data is based on
  pending: [],      // changes not yet saved in the Sheet: [{ name, args }]
  busy: false,
  status: 'local',  // 'local' | 'saving' | 'saved' | 'offline'
  onChange: () => {},  // app.js sets this to redraw the screen
};

export function isConnected() {
  return Boolean(sheet.getSheetUrl());
}

/** Check the data and make sure it has every part the app expects (src/logic/clean.js). */
function normalise(data) {
  return { ...emptyData(), ...cleanData(data) };
}

const PENDING_KEY = 'damien-chores-pending-v1';

/** Apply one change { name, args } to the data. */
function applyChange(data, { name, args }) {
  const action = ACTIONS[name];
  if (action) action(data, ...args);
}

/** Keep the list of unsent changes on the phone, so closing the app loses nothing. */
function savePending() {
  if (sync.pending.length) localStorage.setItem(PENDING_KEY, JSON.stringify(sync.pending));
  else localStorage.removeItem(PENDING_KEY);
}

function loadPending() {
  try {
    const list = JSON.parse(localStorage.getItem(PENDING_KEY));
    return Array.isArray(list) ? list.filter((c) => c && ACTIONS[c.name] && Array.isArray(c.args)) : [];
  } catch {
    return [];
  }
}

function useSheetCopy({ version, data }) {
  sync.data = normalise(data);
  sync.version = version;
  sheet.writeCache(version, sync.data);
}

/**
 * First load when the app opens. Returns at once with the copy saved on
 * this device, so the screen shows straight away. The newest data is then
 * fetched from the Sheet in the background (Google can take several
 * seconds to answer), and the screen updates when it arrives.
 */
export async function startSync() {
  if (!isConnected()) {
    sync.data = normalise(await loadLocal());
    sync.status = 'local';
    return;
  }
  const cache = sheet.readCache();
  sync.data = normalise(cache?.data);
  sync.version = cache?.version || 0;
  // Changes made earlier that never reached the Sheet (e.g. no internet):
  sync.pending = loadPending();
  sync.pending.forEach((c) => applyChange(sync.data, c));
  sync.status = sync.pending.length ? 'offline' : 'loading';
  // Not awaited on purpose: see above. Call refresh() after the screen is ready.
}

/** Get the newest data from the Sheet (only when we have nothing waiting to send). */
export async function refresh() {
  if (!isConnected()) return;
  if (sync.pending.length) return flush();
  if (sync.busy) return;
  sync.busy = true;
  try {
    useSheetCopy(await sheet.fetchSheet());
    // Changes made while we were loading: redo them on the fresh data.
    sync.pending.forEach((c) => applyChange(sync.data, c));
    sync.status = 'saved';
  } catch {
    sync.status = 'offline';
  }
  sync.busy = false;
  sync.onChange();
  // A change made while we were loading? Send it now.
  if (sync.pending.length) flush();
}

/** Apply a change now and save it (on the device, or to the Sheet). */
export function change(name, ...args) {
  if (!ACTIONS[name]) throw new Error('Unknown change: ' + name);
  // A copy of the values, so later edits elsewhere can't alter this change.
  const c = { name, args: JSON.parse(JSON.stringify(args)) };
  applyChange(sync.data, c);
  if (!isConnected()) {
    saveLocal(sync.data);
    sync.onChange();
    return;
  }
  sync.pending.push(c);
  savePending();
  sync.onChange();
  flush();
}

/** Send waiting changes to the Sheet. */
export async function flush() {
  if (sync.busy || !sync.pending.length || !isConnected()) return;
  sync.busy = true;
  sync.status = 'saving';
  sync.onChange();
  try {
    for (let tries = 0; tries < 5 && sync.pending.length; tries++) {
      const sending = sync.pending.length;
      const res = await sheet.pushSheet(sync.version, sync.data, getSheetSummary(sync.data));
      if (res.ok) {
        sync.version = res.version;
        sync.pending.splice(0, sending);
        savePending();
        sheet.writeCache(sync.version, sync.data);
      } else if (res.conflict) {
        // Someone else saved first: start from their data, redo our changes.
        sync.data = normalise(res.data);
        sync.version = res.version;
        sync.pending.forEach((c) => applyChange(sync.data, c));
      } else {
        throw new Error('Unexpected answer from the Sheet');
      }
    }
    sync.status = sync.pending.length ? 'offline' : 'saved';
  } catch {
    sync.status = 'offline';
  }
  sync.busy = false;
  sync.onChange();
  // A change made while we were saving? Send it too.
  if (sync.pending.length && sync.status === 'saved') flush();
}

/**
 * Connect this device to the Sheet's web app address.
 * If the Sheet already has data, this device uses it ('loaded').
 * If the Sheet is new and empty, this device's data is copied into it ('uploaded').
 * Throws if the address doesn't work.
 */
export async function connect(url) {
  const first = await sheet.fetchSheet(url);
  if (typeof first.version !== 'number') throw new Error('Not the chore app script');
  sheet.setSheetUrl(url);
  sync.pending = [];
  savePending();
  if (first.data) {
    useSheetCopy(first);
    sync.status = 'saved';
    sync.onChange();
    return 'loaded';
  }
  const res = await sheet.pushSheet(first.version, sync.data, getSheetSummary(sync.data), url);
  if (!res.ok) throw new Error('Could not save to the Sheet');
  sync.version = res.version;
  sheet.writeCache(sync.version, sync.data);
  sync.status = 'saved';
  sync.onChange();
  return 'uploaded';
}

/** Stop using the Sheet on this device (keeps a copy of the data here). */
export async function disconnect() {
  sheet.setSheetUrl('');
  sync.pending = [];
  savePending();
  await saveLocal(sync.data);
  sync.status = 'local';
  sync.onChange();
}
