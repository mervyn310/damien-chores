// MY BALANCE screen.
// Big "€… left" number, progress bar, streak counter, warning status
// (calm wording), and the history of confirmed weeks and reports.

import { STATUS } from '../logic/calculate.js';
import { getState, getOverdueWeeks } from '../model.js';
import { euro, shortDate, overdueBanner } from '../ui/format.js';

// What each warning status says. Calm, not scary.
const WARNINGS = {
  [STATUS.WARNING]: { icon: '💬', title: "Let's talk", text: 'Last week paid €0. Let\'s sit down and talk about it.' },
  [STATUS.NO_WIFI]: { icon: '📵', title: 'No Wi-Fi after school until 6 pm', text: 'Two weeks paid €0. One paid week brings Wi-Fi back.' },
  [STATUS.TAKE_BACK]: { icon: '💻', title: 'Dad keeps the computer for now', text: 'Four weeks paid €0. One paid week brings it back.' },
  [STATUS.CAREFUL]: { icon: '🌱', title: 'Good week! Keep going', text: '' }, // text depends on what ended, see below
};

/** "Be careful" text: preventative, not punitive. */
function carefulText(after) {
  const back = after === STATUS.TAKE_BACK ? 'The computer is back. 🎉' : 'Wi-Fi is back. 🎉';
  const what = after === STATUS.TAKE_BACK ? 'Dad keeps the computer' : 'no Wi-Fi after school';
  return `${back}<br>One more paid week clears this note.<br>Be careful: a €0 week means ${what} again.`;
}

/** Light / Dark / Auto switch (saved on this device only). */
function themeSwitch(theme) {
  const opt = (value, label) =>
    `<button class="chip ${theme === value ? 'on' : ''}" data-action="theme" data-theme="${value}">${label}</button>`;
  return `
    <h2>Look</h2>
    <div class="theme-switch">
      ${opt('light', '☀️ Light')}${opt('dark', '🌙 Dark')}${opt('auto', 'Auto')}
    </div>
    <p class="muted">Auto follows the phone's setting.</p>`;
}

export function renderBalance({ data, settings, theme }) {
  const state = getState(data);
  const start = settings.startBalance;
  const paid = start - state.balance;
  const pct = start ? Math.round((paid / start) * 100) : 100;
  const c = settings.chores;

  if (state.paidOff) {
    return `
      <div class="card good celebrate">
        <div class="emoji">🎉💻🎉</div>
        <h1>The computer is all yours!</h1>
        <p>You paid off ${euro(start)}. Amazing work, Damien!</p>
      </div>
      ${historyHtml(state)}
      ${themeSwitch(theme)}`;
  }

  const w = WARNINGS[state.warningStatus];
  const warnText = state.warningStatus === STATUS.CAREFUL ? carefulText(state.carefulAfter) : w?.text;
  const warning = w ? `
    <div class="card warn">
      <strong>${w.icon} ${w.title}</strong>
      <p>${warnText}</p>
    </div>` : '';

  const streakDots = Array.from({ length: c.bigStreakWeeks }, (_, i) =>
    `<div class="dot ${i < state.streakCount ? 'on' : ''}"></div>`).join('');

  return `
    <h1>My balance</h1>
    ${overdueBanner(getOverdueWeeks(data))}
    <div class="card">
      <div class="big-number">${euro(state.balance)}</div>
      <div><strong>left to pay</strong></div>
      <div class="bar"><div style="width:${pct}%"></div></div>
      <div class="muted">${euro(paid)} paid · ${pct}%</div>
    </div>

    ${warning}

    <div class="card">
      <strong>🔥 Streak: ${state.streakCount} of ${c.bigStreakWeeks} weeks</strong>
      <div class="dots">${streakDots}</div>
      <span class="muted">${c.bigStreakWeeks} full weeks in a row = ${euro(c.bigStreakBonus)} bonus.</span>
    </div>

    ${historyHtml(state)}
    ${themeSwitch(theme)}
  `;
}

function historyHtml(state) {
  if (!state.history.length) {
    return '<h2>📜 History</h2><div class="card muted">Nothing yet. Weeks show here after the Sunday check.</div>';
  }
  const items = state.history.slice().reverse().map((h) => {
    const label = h.kind === 'week'
      ? `📅 Week to ${shortDate(h.date)}`
      : `📄 School report ${shortDate(h.date)}`;
    return `<li>${label}<span class="amount">${h.paid ? '−' + euro(h.paid) : '€0'}</span></li>`;
  }).join('');
  return `<h2>📜 History</h2><ul class="list card">${items}</ul>`;
}
