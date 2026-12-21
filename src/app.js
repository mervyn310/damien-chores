// ─────────────────────────────────────────────────────────────
// APP: the conductor.
// 1. Loads the data (src/storage/…).
// 2. Picks the screen from the address (#today, #week, #balance).
// 3. Draws it, and handles every tap on a button with data-action="…".
// 4. After a change, saves the data and draws the screen again.
// ─────────────────────────────────────────────────────────────

import { loadData, saveData } from './storage/local.js';
import {
  getSettings, todayDate, canEditDay, setMeal, addOwnIdea, peekWeek,
  checkPin, setRoomTidy, setIdeaAmount, removeIdea, confirmWeek, unconfirmWeek,
  saveReport, deleteReport, saveSettings,
} from './model.js';
import { DEFAULT_SETTINGS } from './settings.js';
import { weekStartOf, addDays } from './logic/dates.js';
import { renderToday } from './screens/today.js';
import { renderWeek } from './screens/week.js';
import { renderBalance } from './screens/balance.js';
import {
  renderPin, renderDadMenu, renderSunday, renderReport, renderSettings,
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
};
// These screens need Dad's PIN first.
const DAD_SCREENS = ['dad', 'sunday', 'report', 'settings'];

let data;
// Things that are only about what is on screen right now (not saved).
const ui = {
  date: null, weekStart: null, ideaOpen: false, ideaText: '',
  dadUnlocked: false, pinError: false,
  sundayWeek: null, agreeDad: false, agreeDamien: false,
  report: null, settingsSaved: false, confirmReset: false,
};

function route() {
  const name = location.hash.replace('#', '');
  return SCREENS[name] ? name : 'today';
}

function render() {
  const name = route();
  const settings = getSettings(data);
  ui.thisWeek = weekStartOf(todayDate(data));
  const screen = DAD_SCREENS.includes(name) && !ui.dadUnlocked ? renderPin : SCREENS[name];
  document.getElementById('app').innerHTML = screen({ data, settings, ui });
  const tab = DAD_SCREENS.includes(name) ? 'dad' : name;
  document.querySelectorAll('#nav a').forEach((a) => {
    a.classList.toggle('active', a.dataset.route === tab);
  });
}

async function change(fn) {
  fn();
  await saveData(data);
  render();
}

// What each button does.
const ACTIONS = {
  'toggle-meal': (btn) => {
    if (!canEditDay(data, ui.date)) return;
    const day = peekWeek(data, weekStartOf(ui.date)).days[ui.date] || {};
    const meal = btn.dataset.meal;
    change(() => setMeal(data, ui.date, meal, !day[meal]));
  },
  'meal-away': (btn) => {
    if (!canEditDay(data, ui.date)) return;
    change(() => setMeal(data, ui.date, btn.dataset.meal, 'away'));
  },
  'day-prev': () => { ui.date = addDays(ui.date, -1); ui.ideaOpen = false; render(); },
  'day-next': () => { ui.date = addDays(ui.date, 1); ui.ideaOpen = false; render(); },
  'day-today': () => { ui.date = todayDate(data); render(); },

  'idea-open': () => { ui.ideaOpen = true; ui.ideaText = ''; render(); document.getElementById('idea-text')?.focus(); },
  'idea-cancel': () => { ui.ideaOpen = false; render(); },
  'idea-example': (btn) => {
    ui.ideaText = getSettings(data).ownIdeaExamples[Number(btn.dataset.n)];
    render();
  },
  'idea-save': () => {
    const text = (document.getElementById('idea-text')?.value || '').trim();
    if (!text) return;
    ui.ideaOpen = false;
    change(() => addOwnIdea(data, ui.date, text));
  },

  'week-prev': () => { ui.weekStart = addDays(ui.weekStart, -7); render(); },
  'week-next': () => { ui.weekStart = addDays(ui.weekStart, 7); render(); },
  'open-day': (btn) => { ui.date = btn.dataset.date; location.hash = '#today'; },

  // ── Dad ──
  'pin-enter': () => {
    const pin = document.getElementById('pin')?.value || '';
    ui.dadUnlocked = checkPin(data, pin);
    ui.pinError = !ui.dadUnlocked;
    render();
  },
  'dad-lock': () => { ui.dadUnlocked = false; location.hash = '#today'; },

  'sunday-prev': () => { ui.sundayWeek = addDays(ui.sundayWeek, -7); resetAgree(); render(); },
  'sunday-next': () => { ui.sundayWeek = addDays(ui.sundayWeek, 7); resetAgree(); render(); },
  'room': (btn) => change(() => setRoomTidy(data, ui.sundayWeek, btn.dataset.tidy === '1')),
  'idea-amount': (btn) => change(() => setIdeaAmount(data, ui.sundayWeek, Number(btn.dataset.i), Number(btn.dataset.amount))),
  'idea-remove': (btn) => change(() => removeIdea(data, ui.sundayWeek, Number(btn.dataset.i))),
  'agree-dad': () => { ui.agreeDad = !ui.agreeDad; render(); },
  'agree-damien': () => { ui.agreeDamien = !ui.agreeDamien; render(); },
  'week-confirm': () => {
    if (!ui.agreeDad || !ui.agreeDamien) return;
    resetAgree();
    change(() => confirmWeek(data, ui.sundayWeek, todayDate(data)));
  },
  'week-unlock': () => change(() => unconfirmWeek(data, ui.sundayWeek)),

  'report-add-row': () => { ui.report.rows.push({ subject: '', grade: '' }); render(); },
  'report-save': () => {
    const rows = ui.report.rows.filter((r) => r.subject.trim() && r.grade !== '');
    if (!rows.length || !/^\d{4}-\d{2}-\d{2}$/.test(ui.report.date)) return;
    const report = { date: ui.report.date, grades: Object.fromEntries(rows.map((r) => [r.subject.trim(), Number(r.grade)])) };
    change(() => { saveReport(data, report); ui.report = newReportDraft(data); });
  },
  'report-delete': (btn) => change(() => deleteReport(data, btn.dataset.date)),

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
    change(() => saveSettings(data, overrides));
  },
  'settings-reset': () => {
    if (!ui.confirmReset) { ui.confirmReset = true; render(); return; }
    ui.confirmReset = false;
    const pin = data.settings?.dadPin;
    change(() => saveSettings(data, pin ? { dadPin: pin } : {}));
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
  ui.pinError = false;
  render();
});

/**
 * Which week the Sunday check opens on: last week if it was never
 * confirmed (e.g. checking on Monday morning), otherwise this week.
 */
function defaultSundayWeek() {
  const thisWeek = weekStartOf(todayDate(data));
  const last = addDays(thisWeek, -7);
  const lastWeek = data.weeks[last];
  const startedBefore = addDays(last, 6) >= getSettings(data).startDate;
  return startedBefore && lastWeek && !lastWeek.confirmed ? last : thisWeek;
}

// When the app is opened again (e.g. next morning), jump to the real today.
// Leaving the app also locks Dad's screens again.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') ui.dadUnlocked = false;
  if (document.visibilityState === 'visible' && data) {
    const t = todayDate(data);
    if (ui.lastToday !== t) { ui.lastToday = t; ui.date = t; ui.weekStart = weekStartOf(t); }
    render();
  }
});

async function start() {
  data = await loadData();
  ui.date = todayDate(data);
  ui.lastToday = ui.date;
  ui.weekStart = weekStartOf(ui.date);
  ui.sundayWeek = defaultSundayWeek();
  ui.report = newReportDraft(data);
  render();
}

start();
