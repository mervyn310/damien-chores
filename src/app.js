// ─────────────────────────────────────────────────────────────
// APP: the conductor.
// 1. Loads the data (through src/sync.js: Google Sheet or this device).
// 2. Picks the screen from the address (#today, #week, #balance, Dad's…).
// 3. Draws it, and handles every tap on a button with data-action="…".
// 4. A change is a named action from model.js plus its values, e.g.
//    change('setMeal', '2026-12-21', 'lunch', true). sync.js applies it,
//    saves it (also while offline), and asks us to draw the screen again.
//    Work out every value BEFORE calling change (never read ui.… inside).
// ─────────────────────────────────────────────────────────────

import { sync, startSync, change, flush, refresh, connect, disconnect, isConnected } from './sync.js';
import { looksLikeSheetUrl } from './storage/sheet.js';
import { iconify } from './ui/icons.js';
import { getTheme, setTheme, applyTheme } from './ui/theme.js';
import { faceIdAvailable, faceIdOn, turnOnFaceId, turnOffFaceId, unlockWithFaceId } from './ui/faceid.js';
import {
  getSettings, todayDate, canEditDay, setMeal, addOwnIdea, peekWeek,
  checkPin, setCheck, setIdeaAmount, removeIdea, confirmWeek, unconfirmWeek,
  saveReport, deleteReport, saveSettings, getOverdueWeeks,
  newIdeaId, editOwnIdea, setOwnIdeaExamples,
} from './model.js';
import { DEFAULT_SETTINGS } from './settings.js';
import { weekStartOf, addDays } from './logic/dates.js';
import { renderToday } from './screens/today.js';
import { renderWeek } from './screens/week.js';
import { renderBalance } from './screens/balance.js';
import {
  renderPin, renderDadMenu, renderSunday, renderReport, renderSettings, renderConnect,
  newReportDraft, renderReportPreview, SETTING_FIELDS, getPath,
} from './screens/dad.js';

const SCREENS = {
  today: renderToday,
  week: renderWeek,
  balance: renderBalance,
  dad: renderDadMenu,
  sunday: renderSunday,
  report: renderReport,
  settings: renderSettings,
  connect: renderConnect,
};
// These screens need Dad's PIN first.
const DAD_SCREENS = ['dad', 'sunday', 'report', 'settings', 'connect'];

let data;
// Things that are only about what is on screen right now (not saved).
const ui = {
  date: null, weekStart: null, ideaOpen: false, ideaText: '',
  dadUnlocked: false, pinError: false,
  sundayWeek: null, agreeDad: false, agreeDamien: false,
  report: null, settingsSaved: false, confirmReset: false,
  connectMsg: '', confirmDisconnect: false,
  faceIdAvailable: false, faceIdOn: faceIdOn(), faceIdMsg: '', pinNote: '',
  editExample: null,
};

function route() {
  const name = location.hash.replace('#', '');
  return SCREENS[name] ? name : 'today';
}

let ready = false; // true once start() has set everything up

function render() {
  if (!ready) return; // too early (e.g. an answer from Google before start-up finished)
  const name = route();
  const settings = getSettings(data);
  ui.thisWeek = weekStartOf(todayDate(data));
  // Dad screens need the PIN. Exception: a device that is not connected yet
  // may open the Connect screen, so it can fetch the family's real PIN
  // from the Google Sheet (otherwise only the default PIN would work there).
  const openWithoutPin = name === 'connect' && !isConnected();
  const screen = DAD_SCREENS.includes(name) && !ui.dadUnlocked && !openWithoutPin ? renderPin : SCREENS[name];
  const app = document.getElementById('app');
  try {
    app.innerHTML = screen({ data, settings, ui, connected: isConnected(), theme: getTheme() });
  } catch (err) {
    // Never leave a blank or stuck screen: show what went wrong, so it can be fixed.
    console.error(err);
    app.innerHTML = errorCard(err);
  }
  iconify(app);
  renderSyncStatus();
  const tab = DAD_SCREENS.includes(name) ? 'dad' : name;
  document.querySelectorAll('#nav a').forEach((a) => {
    a.classList.toggle('active', a.dataset.route === tab);
  });
}

/** Shown instead of a screen if something breaks. Screenshot it for Claude/Dad. */
function errorCard(err) {
  const msg = String(err && (err.stack || err.message || err)).slice(0, 400)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return `
    <h1>⚠️ Oops</h1>
    <div class="card flag">
      <p><strong>This screen had a problem.</strong> Other screens still work.</p>
      <p class="muted" style="font-size:0.7rem;word-break:break-all">${msg}</p>
    </div>
    <button class="primary" onclick="location.reload()">Reload the app</button>`;
}

// sync.js calls this whenever the data or the saving status changes.
sync.onChange = () => {
  data = sync.data;
  render();
};

/** Small "Saving… / Saved / Not saved" label at the top of the screen. */
function renderSyncStatus() {
  const el = document.getElementById('sync');
  const labels = {
    saving: '⏳ Saving…',
    loading: '⏳ Updating…',
    saved: '✓ Saved',
    offline: '⚠️ Offline · saved on this phone · tap to retry',
  };
  const text = isConnected() ? labels[sync.status] || '' : '';
  el.innerHTML = text;
  el.className = sync.status;
  iconify(el);
}

// What each button does.
const ACTIONS = {
  'toggle-meal': (btn) => {
    if (!canEditDay(data, ui.date)) return;
    const day = peekWeek(data, weekStartOf(ui.date)).days[ui.date] || {};
    const meal = btn.dataset.meal;
    change('setMeal', ui.date, meal, !day[meal]);
  },
  'meal-away': (btn) => {
    if (!canEditDay(data, ui.date)) return;
    change('setMeal', ui.date, btn.dataset.meal, 'away');
  },
  'day-prev': () => { ui.date = addDays(ui.date, -1); ui.ideaOpen = false; ui.editIdeaId = null; render(); },
  'day-next': () => { ui.date = addDays(ui.date, 1); ui.ideaOpen = false; ui.editIdeaId = null; render(); },
  'day-today': () => { ui.date = todayDate(data); render(); },

  'idea-open': () => { ui.ideaOpen = true; ui.ideaText = ''; render(); document.getElementById('idea-text')?.focus(); },
  'idea-cancel': () => { ui.ideaOpen = false; render(); },
  'idea-example': (btn) => {
    ui.ideaText = getSettings(data).ownIdeaExamples[Number(btn.dataset.n)];
    render();
  },
  // Damien changes or removes an own idea (until the week is confirmed)
  'idea-edit': (btn) => {
    ui.editIdeaId = btn.dataset.id; ui.editIdeaText = null; ui.confirmDeleteIdea = false; ui.ideaOpen = false;
    render();
    document.getElementById('idea-edit-text')?.focus();
  },
  'idea-edit-cancel': () => { ui.editIdeaId = null; render(); },
  'idea-edit-save': () => {
    const text = (document.getElementById('idea-edit-text')?.value || '').trim();
    const id = ui.editIdeaId;
    if (!text || !id || !canEditDay(data, ui.date)) return;
    ui.editIdeaId = null;
    change('editOwnIdea', weekStartOf(ui.date), id, text);
  },
  'idea-delete': () => {
    if (!ui.confirmDeleteIdea) { ui.confirmDeleteIdea = true; render(); return; }
    const id = ui.editIdeaId;
    if (!id || !canEditDay(data, ui.date)) return;
    ui.editIdeaId = null; ui.confirmDeleteIdea = false;
    change('removeIdea', weekStartOf(ui.date), id);
  },
  'idea-save': () => {
    const text = (document.getElementById('idea-text')?.value || '').trim();
    if (!text) return;
    ui.ideaOpen = false;
    const id = newIdeaId();
    change('addOwnIdea', ui.date, text, id);
  },

  'week-prev': () => { ui.weekStart = addDays(ui.weekStart, -7); render(); },
  'week-next': () => { ui.weekStart = addDays(ui.weekStart, 7); render(); },
  'open-day': (btn) => { ui.date = btn.dataset.date; location.hash = '#today'; },

  // ── Dad ──
  'pin-enter': () => {
    const pin = document.getElementById('pin')?.value || '';
    ui.dadUnlocked = checkPin(data, pin);
    ui.pinError = !ui.dadUnlocked;
    if (ui.dadUnlocked) ui.pinNote = '';
    render();
  },
  'faceid-unlock': async () => {
    try {
      ui.dadUnlocked = await unlockWithFaceId();
    } catch {
      ui.dadUnlocked = false;
    }
    ui.faceIdMsg = ui.dadUnlocked ? '' : 'failed';
    render();
  },
  'faceid-on': async () => {
    try {
      await turnOnFaceId();
      ui.faceIdOn = true;
      ui.faceIdMsg = 'on';
    } catch {
      ui.faceIdMsg = 'setup-failed';
    }
    render();
  },
  'faceid-off': () => { turnOffFaceId(); ui.faceIdOn = false; ui.faceIdMsg = ''; render(); },
  'dad-lock': () => { ui.dadUnlocked = false; location.hash = '#today'; },

  'sunday-prev': () => { ui.sundayWeek = addDays(ui.sundayWeek, -7); resetAgree(); render(); },
  'sunday-next': () => { ui.sundayWeek = addDays(ui.sundayWeek, 7); resetAgree(); render(); },
  'check': (btn) => change('setCheck', ui.sundayWeek, btn.dataset.id, btn.dataset.done === '1'),
  'idea-amount': (btn) => change('setIdeaAmount', ui.sundayWeek, btn.dataset.id, Number(btn.dataset.amount)),
  'idea-remove': (btn) => change('removeIdea', ui.sundayWeek, btn.dataset.id),

  // Dad's list of suggested own ideas (Settings)
  'example-add': () => {
    const text = (document.getElementById('new-example')?.value || '').trim();
    if (!text) return;
    const list = [...getSettings(data).ownIdeaExamples, text];
    change('setOwnIdeaExamples', list);
  },
  'example-edit': (btn) => { ui.editExample = Number(btn.dataset.n); render(); document.getElementById('example-edit-text')?.focus(); },
  'example-edit-cancel': () => { ui.editExample = null; render(); },
  'example-edit-save': (btn) => {
    const text = (document.getElementById('example-edit-text')?.value || '').trim();
    if (!text) return;
    const n = Number(btn.dataset.n);
    const list = getSettings(data).ownIdeaExamples.map((ex, i) => (i === n ? text : ex));
    ui.editExample = null;
    change('setOwnIdeaExamples', list);
  },
  'example-move': (btn) => {
    const n = Number(btn.dataset.n);
    const to = n + Number(btn.dataset.dir);
    const list = [...getSettings(data).ownIdeaExamples];
    if (to < 0 || to >= list.length) return;
    [list[n], list[to]] = [list[to], list[n]];
    change('setOwnIdeaExamples', list);
  },
  'example-remove': (btn) => {
    const list = getSettings(data).ownIdeaExamples.filter((_, n) => n !== Number(btn.dataset.n));
    change('setOwnIdeaExamples', list);
  },
  'agree-dad': () => { ui.agreeDad = !ui.agreeDad; render(); },
  'agree-damien': () => { ui.agreeDamien = !ui.agreeDamien; render(); },
  'week-confirm': () => {
    if (!ui.agreeDad || !ui.agreeDamien) return;
    resetAgree();
    change('confirmWeek', ui.sundayWeek, todayDate(data));
  },
  'week-unlock': () => change('unconfirmWeek', ui.sundayWeek),

  'report-add-row': () => { ui.report.rows.push({ subject: '', grade: '' }); render(); },
  'report-save': () => {
    const rows = ui.report.rows.filter((r) => r.subject.trim() && r.grade !== '');
    if (!rows.length || !/^\d{4}-\d{2}-\d{2}$/.test(ui.report.date)) return;
    const report = { date: ui.report.date, grades: Object.fromEntries(rows.map((r) => [r.subject.trim(), Number(r.grade)])) };
    change('saveReport', report);
    ui.report = newReportDraft(data); // empty form for the next report
    render();
  },
  'report-delete': (btn) => change('deleteReport', btn.dataset.date),

  'settings-save': () => {
    // Keep only what differs from src/settings.js, so later edits to that
    // file still take effect for everything Dad did not change here.
    const overrides = JSON.parse(JSON.stringify(data.settings || {}));
    for (const [path] of SETTING_FIELDS) {
      const input = document.querySelector(`[data-setting="${path}"]`);
      const value = Number(input.value);
      if (input.value === '' || Number.isNaN(value)) continue;
      setPath(overrides, path, value === getPath(DEFAULT_SETTINGS, path) ? undefined : value);
    }
    const payTable = DEFAULT_SETTINGS.grades.payTable.map((r) => {
      const input = document.querySelector(`[data-grade-pay="${r.minGrade}"]`);
      return { minGrade: r.minGrade, pay: input && input.value !== '' ? Number(input.value) : r.pay };
    });
    const samePay = payTable.every((r, i) => r.pay === DEFAULT_SETTINGS.grades.payTable[i].pay);
    setPath(overrides, 'grades.payTable', samePay ? undefined : payTable);
    const pin = document.getElementById('new-pin').value.trim();
    if (pin) overrides.dadPin = pin;
    ui.settingsSaved = true;
    change('saveSettings', overrides);
  },
  'sheet-connect': async () => {
    const url = (document.getElementById('sheet-url')?.value || '').trim();
    if (!looksLikeSheetUrl(url)) { ui.connectMsg = 'bad-url'; render(); return; }
    ui.connectMsg = 'trying'; render();
    try {
      ui.connectMsg = await connect(url); // 'loaded' or 'uploaded'
    } catch {
      ui.connectMsg = 'failed';
      render();
      return;
    }
    if (!ui.dadUnlocked) {
      // Connected from the PIN screen: now the family PIN from the Sheet works here.
      ui.pinNote = 'connected';
      location.hash = '#dad';
    }
    render();
  },
  'sheet-disconnect': async () => {
    if (!ui.confirmDisconnect) { ui.confirmDisconnect = true; render(); return; }
    ui.confirmDisconnect = false;
    ui.connectMsg = '';
    await disconnect();
  },
  'sync-retry': () => flush(),
  // Show / hide the new PIN while typing it (no redraw, so the typing stays).
  'toggle-pin': (btn) => {
    const input = document.getElementById('new-pin');
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.innerHTML = show ? '🙈 Hide' : '👁️ Show';
    btn.setAttribute('aria-label', show ? 'Hide PIN' : 'Show PIN');
    iconify(btn);
  },
  'theme': (btn) => { setTheme(btn.dataset.theme); render(); },

  'settings-reset': () => {
    if (!ui.confirmReset) { ui.confirmReset = true; render(); return; }
    ui.confirmReset = false;
    // Amounts go back to src/settings.js; the PIN and the idea suggestions stay.
    const keep = {};
    if (data.settings?.dadPin) keep.dadPin = data.settings.dadPin;
    if (data.settings?.ownIdeaExamples) keep.ownIdeaExamples = data.settings.ownIdeaExamples;
    change('saveSettings', keep);
  },
};

function resetAgree() { ui.agreeDad = false; ui.agreeDamien = false; }

/** Set obj.a.b = value for path 'a.b' (undefined removes it). */
function setPath(obj, path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  let o = obj;
  for (const k of keys) { o[k] = o[k] || {}; o = o[k]; }
  if (value === undefined) delete o[last]; else o[last] = value;
}

document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (btn && ACTIONS[btn.dataset.action]) ACTIONS[btn.dataset.action](btn);
});

// Keep typed idea text if the screen is redrawn.
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'idea-text') ui.ideaText = t.value;
  if (t.id === 'idea-edit-text') ui.editIdeaText = t.value;
  // School report form: remember what Dad types.
  if (t.id === 'report-date') ui.report.date = t.value.trim();
  if (t.dataset.reportSubject !== undefined) ui.report.rows[Number(t.dataset.reportSubject)].subject = t.value;
  if (t.dataset.reportGrade !== undefined) ui.report.rows[Number(t.dataset.reportGrade)].grade = t.value;
});
// While Dad types grades, update only the payout box (redrawing the whole
// screen would move the cursor out of the box being typed in).
document.addEventListener('input', (e) => {
  const box = document.getElementById('report-preview');
  if (box && e.target.closest('#app')) {
    box.innerHTML = renderReportPreview({ data, settings: getSettings(data), ui });
  }
});
// Enter in the PIN box = Open.
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'pin') ACTIONS['pin-enter']();
});

window.addEventListener('hashchange', () => {
  // Coming back to "Week" always shows the week of the selected day.
  if (route() === 'week') ui.weekStart = weekStartOf(ui.date);
  if (route() === 'sunday') ui.sundayWeek = defaultSundayWeek();
  if (route() === 'report' && !ui.report) ui.report = newReportDraft(data);
  ui.settingsSaved = false;
  ui.confirmReset = false;
  ui.confirmDisconnect = false;
  ui.connectMsg = '';
  ui.pinError = false;
  ui.faceIdMsg = '';
  render();
});

/**
 * Which week the Sunday check opens on: the oldest finished week that was
 * never confirmed (e.g. checking on Monday morning), otherwise this week.
 */
function defaultSundayWeek() {
  const overdue = getOverdueWeeks(data);
  return overdue.length ? overdue[0] : weekStartOf(todayDate(data));
}

// When the app is opened again (e.g. next morning), jump to the real today.
// Leaving the app also locks Dad's screens again.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') ui.dadUnlocked = false;
  if (document.visibilityState === 'visible' && data) {
    const t = todayDate(data);
    if (ui.lastToday !== t) { ui.lastToday = t; ui.date = t; ui.weekStart = weekStartOf(t); }
    render();
    refresh(); // get the other phone's changes (or send ours if any are waiting)
  }
});

window.addEventListener('error', (e) => {
  const app = document.getElementById('app');
  if (app && !app.innerHTML.trim()) app.innerHTML = errorCard(e.error || e.message);
});

async function start() {
  // Keep a copy of the app's files on the phone so it opens offline (sw.js).
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  applyTheme();
  faceIdAvailable().then((ok) => { ui.faceIdAvailable = ok; if (data) render(); });
  iconify(document.getElementById('nav'));
  await startSync(); // quick: uses the copy saved on this device
  data = sync.data;
  ui.date = todayDate(data);
  ui.lastToday = ui.date;
  ui.weekStart = weekStartOf(ui.date);
  ui.sundayWeek = defaultSundayWeek();
  ui.report = newReportDraft(data);
  ready = true;
  render();
  refresh(); // then get the newest data from the Sheet in the background
}

// Internet is back: send anything waiting.
window.addEventListener('online', () => flush());

start();
