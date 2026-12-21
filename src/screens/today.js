// TODAY screen (Damien's default screen).
// Three big buttons: Breakfast, Lunch, Dinner. ◀ ▶ arrows go to other days,
// so Damien can fill in a day he forgot. Plus the "Own idea" button.
//
// Buttons carry data-action="…"; src/app.js decides what each one does.

import { MEALS, isDayComplete } from '../logic/calculate.js';
import { weekStartOf, addDays } from '../logic/dates.js';
import { peekWeek, canEditDay, todayDate, getOverdueWeeks } from '../model.js';
import { euro, dayLabel, escapeHtml, MEAL_INFO, overdueBanner } from '../ui/format.js';

export function renderToday({ data, settings, ui }) {
  const date = ui.date;
  const isToday = date === todayDate(data);
  const week = peekWeek(data, weekStartOf(date));
  const day = week.days[date] || {};
  const editable = canEditDay(data, date);
  const doneCount = MEALS.filter((m) => day[m]).length;

  const canGoBack = addDays(date, -1) >= settings.startDate;
  const canGoForward = !isToday;

  const mealButtons = MEALS.map((meal) => {
    const v = day[meal];
    const cls = v === 'away' ? 'away' : v ? 'done' : '';
    const state = v === 'away' ? '🏠' : v ? '✅' : '⬜';
    const sub = v === 'away' ? ' · not home' : '';
    return `
      <div class="meal">
        <button class="big ${cls}" data-action="toggle-meal" data-meal="${meal}" ${editable ? '' : 'disabled'}>
          <span class="icon">${MEAL_INFO[meal].icon}</span>
          <span>${MEAL_INFO[meal].label}${sub}</span>
          <span class="state">${state}</span>
        </button>
        ${editable && v !== 'away' ? `<button class="link" data-action="meal-away" data-meal="${meal}">🏠 Not home for ${MEAL_INFO[meal].label.toLowerCase()}</button>` : ''}
      </div>`;
  }).join('');

  const status = isDayComplete(day)
    ? `<div class="card good"><strong>🎉 ${euro(settings.chores.allMealsPerDay)} earned${isToday ? ' today' : ''}!</strong></div>`
    : `<div class="card"><strong>${doneCount} of 3 done</strong><br><span class="muted">Do all 3 to earn ${euro(settings.chores.allMealsPerDay)}.</span></div>`;

  const ideasToday = week.ownIdeas.filter((i) => i.date === date);
  const ideaList = ideasToday.length ? `
    <h2>💡 Own ideas</h2>
    <ul class="list card">
      ${ideasToday.map((i) => (ui.editIdeaId === i.id ? `
        <li style="display:block">
          <input type="text" id="idea-edit-text" maxlength="80" value="${escapeHtml(ui.editIdeaText ?? i.text)}">
          <button class="primary" data-action="idea-edit-save">💾 Save</button>
          <div style="display:flex;gap:8px">
            <button class="secondary" data-action="idea-delete" ${ui.confirmDeleteIdea ? 'style="border-color:var(--danger);color:var(--danger)"' : ''}>
              🗑️ ${ui.confirmDeleteIdea ? 'Tap again to remove' : 'Remove'}</button>
            <button class="secondary" data-action="idea-edit-cancel">Cancel</button>
          </div>
        </li>` : `
        <li>💡 ${escapeHtml(i.text)}
          <span class="amount">${i.amount ? euro(i.amount) : '<span class="muted">Dad decides</span>'}</span>
          ${editable ? `<button class="chip" data-action="idea-edit" data-id="${i.id}" aria-label="Change">✏️</button>` : ''}
        </li>`)).join('')}
    </ul>` : '';

  const ideaForm = ui.ideaOpen ? `
    <div class="card">
      <h2 style="margin-top:0">💡 What did you do?</h2>
      <input type="text" id="idea-text" maxlength="80" placeholder="Type or tap the 🎤 mic" value="${escapeHtml(ui.ideaText || '')}">
      <p class="muted">Ideas:</p>
      <div class="chips">
        ${settings.ownIdeaExamples.map((ex, n) => `<button class="chip" data-action="idea-example" data-n="${n}">${escapeHtml(ex)}</button>`).join('')}
      </div>
      <button class="primary" data-action="idea-save">💾 Save</button>
      <button class="secondary" data-action="idea-cancel">Cancel</button>
    </div>` : (editable ? `
    <button class="secondary" data-action="idea-open">💡 I did an own idea job</button>
    <p class="muted">Dad gives ${euro(settings.chores.ownIdeaMin)}–${euro(settings.chores.ownIdeaMax)} on Sunday.</p>` : '');

  const lockNote = week.confirmed
    ? '<div class="card">🔒 This week is confirmed. It can\'t be changed.</div>' : '';

  return `
    <div class="header">
      <button class="arrow" data-action="day-prev" ${canGoBack ? '' : 'disabled'} aria-label="Day before">◀</button>
      <div class="title">
        <h1>${isToday ? 'Today' : dayLabel(date)}</h1>
        <div class="muted">${isToday ? dayLabel(date) : '<button class="link" data-action="day-today">Back to today</button>'}</div>
      </div>
      <button class="arrow" data-action="day-next" ${canGoForward ? '' : 'disabled'} aria-label="Next day">▶</button>
    </div>
    ${isToday ? overdueBanner(getOverdueWeeks(data)) : ''}
    ${lockNote}
    ${mealButtons}
    ${status}
    ${ideaList}
    ${ideaForm}
  `;
}
