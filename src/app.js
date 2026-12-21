// ─────────────────────────────────────────────────────────────
// APP: the conductor.
// 1. Loads the data (src/storage/…).
// 2. Picks the screen from the address (#today, #week, #balance).
// 3. Draws it, and handles every tap on a button with data-action="…".
// 4. After a change, saves the data and draws the screen again.
// ─────────────────────────────────────────────────────────────

import { loadData, saveData } from './storage/local.js';
import { getSettings, todayDate, canEditDay, setMeal, addOwnIdea, peekWeek } from './model.js';
import { weekStartOf, addDays } from './logic/dates.js';
import { renderToday } from './screens/today.js';
import { renderWeek } from './screens/week.js';
import { renderBalance } from './screens/balance.js';

const SCREENS = {
  today: renderToday,
  week: renderWeek,
  balance: renderBalance,
};

let data;
// Things that are only about what is on screen right now (not saved).
const ui = { date: null, weekStart: null, ideaOpen: false, ideaText: '' };

function route() {
  const name = location.hash.replace('#', '');
  return SCREENS[name] ? name : 'today';
}

function render() {
  const name = route();
  const settings = getSettings(data);
  document.getElementById('app').innerHTML = SCREENS[name]({ data, settings, ui });
  document.querySelectorAll('#nav a').forEach((a) => {
    a.classList.toggle('active', a.dataset.route === name);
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
};

document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (btn && ACTIONS[btn.dataset.action]) ACTIONS[btn.dataset.action](btn);
});

// Keep typed idea text if the screen is redrawn.
document.addEventListener('input', (e) => {
  if (e.target.id === 'idea-text') ui.ideaText = e.target.value;
});

window.addEventListener('hashchange', () => {
  // Coming back to "Week" always shows the week of the selected day.
  if (route() === 'week') ui.weekStart = weekStartOf(ui.date);
  render();
});

// When the app is opened again (e.g. next morning), jump to the real today.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && data) {
    const t = todayDate(data);
    if (ui.lastToday !== t) { ui.lastToday = t; ui.date = t; ui.weekStart = weekStartOf(t); render(); }
  }
});

async function start() {
  data = await loadData();
  ui.date = todayDate(data);
  ui.lastToday = ui.date;
  ui.weekStart = weekStartOf(ui.date);
  render();
}

start();
