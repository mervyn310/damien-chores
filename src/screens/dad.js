// DAD's screens, behind the PIN:
//   #dad       → PIN box, then a menu
//   #sunday    → Sunday check: room, laundry, own-idea amounts, both confirm
//   #report    → enter grades from the school report
//   #settings  → change rates and the PIN
//   #connect   → connect this device to the Google Sheet
//
// Buttons carry data-action="…"; src/app.js decides what each one does.

import { MEALS, calculateWeek, calculateReport, ownIdeaAmount } from '../logic/calculate.js';
import { daysOfWeek, addDays } from '../logic/dates.js';
import { peekWeek, streakBefore, lastConfirmedWeekStart, previousReport, todayDate, getOverdueWeeks } from '../model.js';
import { euro, shortDate, dayLabel, escapeHtml, mealMark } from '../ui/format.js';

// ── PIN + menu ─────────────────────────────────────────────────

export function renderPin({ ui, connected }) {
  const faceId = ui.faceIdOn ? `
    <button class="primary" data-action="faceid-unlock">👨 Open with Face ID</button>
    ${ui.faceIdMsg === 'failed' ? '<p style="color:var(--danger)"><strong>Face ID didn\'t work. Try again or use the PIN.</strong></p>' : ''}
    <p class="muted">Or type the PIN:</p>` : '';
  // A new device that isn't connected only knows the default PIN.
  const connectFirst = connected ? '' : `
    <div class="card warn">
      <strong>☁️ New phone or iPad?</strong>
      <p>Connect it to the Google Sheet first. Then your own PIN works here.</p>
      <a href="#connect"><button class="secondary" style="margin-bottom:0">☁️ Connect to the Google Sheet</button></a>
    </div>`;
  const connectedNote = ui.pinNote === 'connected'
    ? '<div class="card good">✅ Connected. Now type your own PIN.</div>' : '';
  return `
    <h1>🔒 Dad</h1>
    ${connectedNote}
    ${connectFirst}
    ${faceId}
    <div class="card">
      <p>Type the PIN.</p>
      <input type="password" id="pin" inputmode="numeric" autocomplete="off" maxlength="8">
      ${ui.pinError ? '<p style="color:var(--danger)"><strong>That PIN is not right.</strong></p>' : ''}
      <button class="primary" data-action="pin-enter">Open</button>
    </div>`;
}

export function renderDadMenu({ data, settings, connected, ui }) {
  const defaultPin = String(settings.dadPin) === '1234';
  const overdue = getOverdueWeeks(data);
  const reminder = overdue.length ? `
    <div class="card flag">🚩 <strong>${overdue.length} week${overdue.length > 1 ? 's' : ''} not confirmed:</strong>
      ${overdue.map((m) => shortDate(m)).join(', ')}.<br>
      <span class="muted">${overdue.length >= 2
        ? 'Two or more weeks in a row unconfirmed will reset the streak.'
        : 'Confirm it before the end of next week to keep the streak.'}</span></div>` : '';
  return `
    <h1>👨 Dad</h1>
    ${reminder}
    ${!connected ? '<div class="card warn">☁️ This device is not connected to the Google Sheet. Connect it below, so it uses the family PIN and data.</div>'
    : defaultPin ? '<div class="card warn">⚠️ The PIN is still 1234. Change it in Settings (once: it is saved in the Sheet for all devices).</div>' : ''}
    <a href="#sunday"><button class="big"><span class="icon">✅</span><span>Sunday check</span></button></a>
    <a href="#report"><button class="big"><span class="icon">📄</span><span>School report</span></button></a>
    <a href="#settings"><button class="big"><span class="icon">⚙️</span><span>Settings</span></button></a>
    <a href="#connect"><button class="big ${connected ? '' : 'away'}"><span class="icon">☁️</span>
      <span>Google Sheet<br><span class="muted" style="font-weight:400;font-size:0.85rem">${connected ? 'Connected ✓' : 'Not connected: data is only on this device'}</span></span></button></a>
    ${ui.faceIdAvailable ? (ui.faceIdOn
    ? '<button class="secondary" data-action="faceid-off">Face ID is on for this device · Turn off</button>'
    : '<button class="secondary" data-action="faceid-on">👨 Use Face ID / Touch ID on this device</button><p class="muted">Only on your own iPhone or iPad. Keep the PIN on Damien\'s phone.</p>') : ''}
    ${ui.faceIdMsg === 'on' ? '<div class="card good">✅ Face ID is on. Next time, tap "Open with Face ID".</div>' : ''}
    ${ui.faceIdMsg === 'setup-failed' ? '<div class="card flag">⚠️ Face ID could not be turned on. You can keep using the PIN.</div>' : ''}
    <button class="secondary" data-action="dad-lock">🔒 Lock Dad screens</button>`;
}

// ── Sunday check ───────────────────────────────────────────────

export function renderSunday({ data, settings, ui }) {
  const weekStart = ui.sundayWeek;
  const week = peekWeek(data, weekStart);
  const money = calculateWeek(week, settings, streakBefore(data, weekStart));
  const c = settings.chores;
  const locked = week.confirmed;
  const thisWeek = ui.thisWeek;

  const grid = daysOfWeek(weekStart).map((d) => {
    const day = week.days[d] || {};
    return `<li>${dayLabel(d).split(' ').slice(0, 2).join(' ')}
      <span style="letter-spacing:0.15em">${MEALS.map((m) => mealMark(day[m])).join('')}</span></li>`;
  }).join('');

  const amounts = [];
  for (let a = c.ownIdeaMin; a <= c.ownIdeaMax; a++) amounts.push(a);
  const ideas = week.ownIdeas.length ? week.ownIdeas.map((idea, i) => `
    <div class="card">
      <strong>💡 ${escapeHtml(idea.text)}</strong>
      <div class="muted">${idea.date ? dayLabel(idea.date) : ''}</div>
      <div class="chips">
        ${amounts.map((a) => `<button class="chip" data-action="idea-amount" data-id="${idea.id}" data-amount="${a}" ${locked ? 'disabled' : ''}
          style="${ownIdeaAmount(idea.amount, settings) === a && idea.amount ? 'background:var(--done-bg);border-color:var(--done);font-weight:700' : ''}">${euro(a)}</button>`).join('')}
        ${locked ? '' : `<button class="chip" data-action="idea-remove" data-id="${idea.id}">🗑️ Remove</button>`}
      </div>
    </div>`).join('') : '<div class="card muted">No own ideas this week.</div>';

  const unsetIdeas = week.ownIdeas.filter((i) => !i.amount).length;
  const canUnlock = locked && lastConfirmedWeekStart(data) === weekStart;

  const confirmBlock = locked ? `
      <div class="card good">🔒 Confirmed${week.confirmedAt ? ' on ' + shortDate(week.confirmedAt) : ''}. Added to the balance.</div>
      ${canUnlock ? '<button class="link" data-action="week-unlock">Made a mistake? Unlock this week</button>' : ''}` : `
      <h2>🤝 Both agree?</h2>
      <button class="big ${ui.agreeDad ? 'done' : ''}" data-action="agree-dad"><span class="icon">👨</span><span>Dad agrees</span><span class="state">${ui.agreeDad ? '✅' : '⬜'}</span></button>
      <button class="big ${ui.agreeDamien ? 'done' : ''}" data-action="agree-damien"><span class="icon">🧒</span><span>Damien agrees</span><span class="state">${ui.agreeDamien ? '✅' : '⬜'}</span></button>
      ${unsetIdeas ? `<p class="muted">Set an amount for ${unsetIdeas} own idea${unsetIdeas > 1 ? 's' : ''} first (or remove it).</p>` : ''}
      <button class="primary" data-action="week-confirm" ${ui.agreeDad && ui.agreeDamien && !unsetIdeas ? '' : 'disabled style="opacity:0.4"'}>🔒 Confirm week · ${euro(money.total)}</button>`;

  return `
    <div class="header">
      <button class="arrow" data-action="sunday-prev" aria-label="Week before">◀</button>
      <div class="title">
        <h1>Sunday check</h1>
        <div class="muted">${shortDate(weekStart)} – ${shortDate(addDays(weekStart, 6))}</div>
      </div>
      <button class="arrow" data-action="sunday-next" ${weekStart < thisWeek ? '' : 'disabled'} aria-label="Next week">▶</button>
    </div>

    <h2>🍽️ Meals: ${money.daysComplete} of 7 days</h2>
    <ul class="list card">${grid}</ul>

    ${money.checks.map((chk) => `
    <h2>${chk.icon} ${chk.question}</h2>
    <div style="display:flex;gap:10px">
      <button class="big ${chk.done ? 'done' : ''}" data-action="check" data-id="${chk.id}" data-done="1" ${locked ? 'disabled' : ''}>✅ Yes</button>
      <button class="big ${!chk.done ? 'away' : ''}" data-action="check" data-id="${chk.id}" data-done="0" ${locked ? 'disabled' : ''}>❌ No</button>
    </div>`).join('')}

    <h2>💡 Own ideas</h2>
    ${ideas}

    <h2>💶 This week pays</h2>
    <ul class="list card">
      <li>🍽️ Meals<span class="amount">${euro(money.mealsPay)}</span></li>
      ${money.checks.map((chk) => `<li>${chk.icon} ${chk.label}<span class="amount">${euro(chk.pay)}</span></li>`).join('')}
      <li>💡 Own ideas<span class="amount">${euro(money.ownIdeasPay)}</span></li>
      <li>🔥 Full week bonus<span class="amount">${euro(money.streakBonus)}</span></li>
      ${money.bigStreakBonus ? `<li>🏆 Big streak bonus<span class="amount">${euro(money.bigStreakBonus)}</span></li>` : ''}
      <li><strong>Total</strong><span class="amount" style="font-size:1.3rem">${euro(money.total)}</span></li>
    </ul>

    ${confirmBlock}
    <a href="#dad" class="link" style="display:block;margin-top:16px">← Dad menu</a>`;
}

// ── School report ──────────────────────────────────────────────

/** A fresh report form: today's date and last report's subjects. */
export function newReportDraft(data) {
  const prev = previousReport(data, '9999-12-31');
  const subjects = Object.keys(prev.grades || {});
  const rows = (subjects.length ? subjects : ['maths']).map((s) => ({ subject: s, grade: '' }));
  return { date: todayDate(data), rows };
}

/** The "This report pays" box. Redrawn on its own while Dad types. */
export function renderReportPreview({ data, settings, ui }) {
  const draft = ui.report;
  const filled = draft.rows.filter((r) => r.subject.trim() && r.grade !== '');
  const report = { date: draft.date, grades: Object.fromEntries(filled.map((r) => [r.subject.trim(), Number(r.grade)])) };
  const result = calculateReport(report, previousReport(data, draft.date), settings);
  const lines = result.lines.map((l) => `<li>${escapeHtml(l.subject)}: ${l.grade}
      <span class="muted">${l.previous !== null ? `(was ${l.previous})` : ''}</span>
      <span class="amount">${euro(l.pay)}${l.levelUpBonus ? ` + ${euro(l.levelUpBonus)} ⬆️` : ''}</span></li>`).join('');
  return `
    <ul class="list card">
      ${lines || '<li class="muted">Type grades to see the payout.</li>'}
      <li><strong>Total</strong><span class="amount" style="font-size:1.3rem">${euro(result.total)}</span></li>
    </ul>`;
}

export function renderReport(ctx) {
  const { data, settings, ui } = ctx;
  const draft = ui.report;

  const rows = draft.rows.map((r, i) => `
    <div style="display:flex;gap:8px;margin:8px 0">
      <input type="text" data-report-subject="${i}" value="${escapeHtml(r.subject)}" placeholder="Subject" style="flex:2">
      <input type="number" data-report-grade="${i}" value="${escapeHtml(r.grade)}" min="1" max="8" step="1" placeholder="1–8" style="flex:1" inputmode="numeric">
    </div>`).join('');

  const saved = data.reports.slice().reverse().map((r) => `<li>📄 ${shortDate(r.date)}
      <span class="muted">${Object.entries(r.grades).map(([s, g]) => `${escapeHtml(s)} ${g}`).join(', ')}</span>
      <button class="chip amount" data-action="report-delete" data-date="${r.date}">🗑️</button></li>`).join('');

  return `
    <h1>📄 School report</h1>
    <p class="muted">Use the official report only. Grades 1–8.</p>
    <div class="card">
      <label><strong>Report date</strong></label>
      <input type="date" id="report-date" value="${escapeHtml(draft.date)}" placeholder="YYYY-MM-DD">
      <h2>Grades</h2>
      ${rows}
      <button class="secondary" data-action="report-add-row">➕ Add subject</button>
    </div>

    <h2>💶 This report pays</h2>
    <div id="report-preview">${renderReportPreview(ctx)}</div>
    <p class="muted">⬆️ = ${euro(settings.grades.levelUpBonus)} bonus for going up since the last report.</p>
    <button class="primary" data-action="report-save">💾 Save report</button>

    ${saved ? `<h2>Saved reports</h2><ul class="list card">${saved}</ul>` : ''}
    <a href="#dad" class="link" style="display:block;margin-top:16px">← Dad menu</a>`;
}

// ── Settings ───────────────────────────────────────────────────

// Every setting shown on the Settings screen: [path in settings, label].
export const SETTING_FIELDS = [
  ['startBalance', '💶 Loan to pay off (€)'],
  ['chores.allMealsPerDay', '🍽️ All 3 meals in a day (€)'],
  ['chores.roomTidy', '🛏️ Tidy room (€)'],
  ['chores.laundry', '🧺 Laundry done and folded (€)'],
  ['chores.weekStreakBonus', '🔥 Full week bonus (€)'],
  ['chores.bigStreakBonus', '🏆 Big streak bonus (€)'],
  ['chores.bigStreakWeeks', '🏆 Weeks for big streak'],
  ['chores.ownIdeaMin', '💡 Own idea lowest (€)'],
  ['chores.ownIdeaMax', '💡 Own idea highest (€)'],
  ['grades.levelUpBonus', '⬆️ Level-up bonus per subject (€)'],
  ['zeroWeeks.noWifiAt', '📵 €0 weeks until no Wi-Fi'],
  ['zeroWeeks.takeBackAt', '💻 €0 weeks until take-back'],
  ['zeroWeeks.paidWeeksToRecover', '✅ Paid weeks to get back to normal'],
];

export function getPath(obj, path) {
  return path.split('.').reduce((o, k) => (o ? o[k] : undefined), obj);
}

export function renderSettings({ settings, ui }) {
  const fields = SETTING_FIELDS.map(([path, label]) => `
    <label style="display:block;margin-top:12px"><strong>${label}</strong></label>
    <input type="number" data-setting="${path}" value="${getPath(settings, path)}" min="0" inputmode="numeric">`).join('');

  return `
    <h1>⚙️ Settings</h1>
    <p class="muted">Change amounts once per term, by agreement.</p>
    ${ui.settingsSaved ? '<div class="card good">✅ Saved.</div>' : ''}
    <div class="card">${fields}</div>

    <h2>📄 Grade pay</h2>
    <div class="card">
      ${settings.grades.payTable.slice().sort((a, b) => b.minGrade - a.minGrade).map((r) => `
        <label style="display:block;margin-top:8px"><strong>Grade ${r.minGrade} or higher (€)</strong></label>
        <input type="number" data-grade-pay="${r.minGrade}" value="${r.pay}" min="0" inputmode="numeric">`).join('')}
      <p class="muted">Lower grades pay €0.</p>
    </div>

    <h2>💡 Own idea suggestions</h2>
    <p class="muted">Shown to Damien when he adds an own idea. Changes save at once.</p>
    <ul class="list card">
      ${settings.ownIdeaExamples.map((ex, n, all) => (ui.editExample === n ? `
        <li style="display:block">
          <input type="text" id="example-edit-text" maxlength="80" value="${escapeHtml(ex)}">
          <div style="display:flex;gap:8px">
            <button class="primary" data-action="example-edit-save" data-n="${n}">💾 Save</button>
            <button class="secondary" data-action="example-edit-cancel" style="margin-top:10px">Cancel</button>
          </div>
        </li>` : `
        <li class="wrap"><span style="flex-basis:100%">${escapeHtml(ex)}</span>
          <span class="row-tools">
            <button class="chip" data-action="example-move" data-n="${n}" data-dir="-1" aria-label="Move up" ${n === 0 ? 'disabled' : ''}>⬆️</button>
            <button class="chip" data-action="example-move" data-n="${n}" data-dir="1" aria-label="Move down" ${n === all.length - 1 ? 'disabled' : ''}>⬇️</button>
            <button class="chip" data-action="example-edit" data-n="${n}" aria-label="Change">✏️</button>
            <button class="chip" data-action="example-remove" data-n="${n}" aria-label="Remove">🗑️</button>
          </span></li>`)).join('')
        || '<li class="muted">No suggestions</li>'}
    </ul>
    <div style="display:flex;gap:8px">
      <input type="text" id="new-example" maxlength="80" placeholder="New suggestion" style="flex:1">
      <button class="chip" data-action="example-add" style="min-width:96px">➕ Add</button>
    </div>

    <h2>🔑 PIN</h2>
    <div class="card">
      <div style="display:flex;gap:8px">
        <input type="password" id="new-pin" inputmode="numeric" maxlength="8" placeholder="New PIN (leave empty to keep)" style="flex:1">
        <button class="chip" data-action="toggle-pin" aria-label="Show PIN" style="min-width:96px">👁️ Show</button>
      </div>
    </div>

    <button class="primary" data-action="settings-save">💾 Save settings</button>
    ${ui.confirmReset
    ? '<button class="secondary" data-action="settings-reset" style="border-color:var(--danger);color:var(--danger)">Tap again to reset all amounts (PIN stays)</button>'
    : '<button class="secondary" data-action="settings-reset">↩️ Back to the contract amounts</button>'}
    <a href="#dad" class="link" style="display:block;margin-top:16px">← Dad menu</a>`;
}

// ── Google Sheet connection ────────────────────────────────────

const CONNECT_MESSAGES = {
  'bad-url': ['flag', '⚠️ That doesn\'t look right. It should start with https://script.google.com/ and end with /exec.'],
  trying: ['', '⏳ Connecting…'],
  failed: ['flag', '⚠️ Could not reach the Sheet. Check the internet, the address, and that the web app is shared with "Anyone".'],
  loaded: ['good', '✅ Connected. This device now shows the data from the Sheet.'],
  uploaded: ['good', '✅ Connected. The Sheet was empty, so this device\'s data was copied into it.'],
};

export function renderConnect({ ui, connected }) {
  const msg = CONNECT_MESSAGES[ui.connectMsg];
  const msgHtml = msg ? `<div class="card ${msg[0]}">${msg[1]}</div>` : '';
  const backLink = ui.dadUnlocked ? '← Dad menu' : '← Back';
  const body = connected ? `
    <div class="card good">✅ This device is connected to the Google Sheet. Both phones see the same data.</div>
    <button class="secondary" data-action="sheet-disconnect" ${ui.confirmDisconnect ? 'style="border-color:var(--danger);color:var(--danger)"' : ''}>
      ${ui.confirmDisconnect ? 'Tap again to disconnect this device' : 'Disconnect this device'}</button>` : `
    <div class="card">
      <p>Paste the <strong>web app address</strong> from the Google Sheet setup
      (see <em>docs/GOOGLE-SHEET-SETUP.md</em>).</p>
      <input type="text" id="sheet-url" placeholder="https://script.google.com/…/exec" autocomplete="off" autocapitalize="off" spellcheck="false">
      <button class="primary" data-action="sheet-connect">☁️ Connect</button>
    </div>
    <p class="muted">Do this once on every phone and iPad. Keep the address private.</p>`;
  return `
    <h1>☁️ Google Sheet</h1>
    ${msgHtml}
    ${body}
    <a href="#dad" class="link" style="display:block;margin-top:16px">${backLink}</a>`;
}
