// THIS WEEK screen.
// Monday–Sunday with the meal ticks, streak progress, Sunday checks,
// own ideas, and the money so far. Tap a day to open it on Today.

import { MEALS, isDayComplete, calculateWeek, ownIdeaAmount } from '../logic/calculate.js';
import { daysOfWeek, addDays, weekStartOf } from '../logic/dates.js';
import { peekWeek, todayDate, streakBefore } from '../model.js';
import { euro, shortDate, dayLabel, escapeHtml, mealMark } from '../ui/format.js';

export function renderWeek({ data, settings, ui }) {
  const weekStart = ui.weekStart;
  const week = peekWeek(data, weekStart);
  const today = todayDate(data);
  const thisWeek = weekStartOf(today);
  const before = streakBefore(data, weekStart);
  const money = calculateWeek(week, settings, before);
  const c = settings.chores;

  const canGoBack = addDays(weekStart, 6) >= settings.startDate;
  const canGoForward = weekStart < thisWeek;

  const rows = daysOfWeek(weekStart).map((d) => {
    const day = week.days[d] || {};
    const full = isDayComplete(day);
    const future = d > today;
    const cls = [d === today ? 'today' : '', full ? 'full' : ''].join(' ');
    const [name] = dayLabel(d).split(' ');
    return `
      <button class="day-row ${cls}" data-action="open-day" data-date="${d}" ${future ? 'disabled' : ''}>
        <span class="name">${name} ${shortDate(d).split(' ')[0]}</span>
        <span class="ticks">${MEALS.map((m) => mealMark(day[m])).join('')}</span>
        <span class="money">${full ? euro(c.allMealsPerDay) : ''}</span>
      </button>`;
  }).join('');

  const dots = Array.from({ length: 7 }, (_, i) => `<div class="dot ${i < money.daysComplete ? 'on' : ''}"></div>`).join('');

  const checks = money.checks.map((chk) => `<li>${chk.done ? '✅' : week.confirmed ? '❌' : chk.icon} ${chk.label}
      <span class="amount">${chk.done ? euro(chk.pay) : '<span class="muted">Sunday</span>'}</span></li>`).join('');

  const ideas = week.ownIdeas.length
    ? week.ownIdeas.map((i) => `<li>💡 ${escapeHtml(i.text)}<span class="amount">${
      i.amount ? euro(ownIdeaAmount(i.amount, settings)) : '<span class="muted">Dad decides</span>'}</span></li>`).join('')
    : '<li class="muted">No own ideas yet</li>';

  const streakLine = money.isStreakWeek
    ? `<li>🔥 Full week bonus<span class="amount">${euro(money.streakBonus)}</span></li>` : '';
  const bigLine = money.bigStreakBonus
    ? `<li>🏆 ${c.bigStreakWeeks} weeks in a row!<span class="amount">${euro(money.bigStreakBonus)}</span></li>` : '';

  return `
    <div class="header">
      <button class="arrow" data-action="week-prev" ${canGoBack ? '' : 'disabled'} aria-label="Week before">◀</button>
      <div class="title">
        <h1>${weekStart === thisWeek ? 'This week' : 'Week of ' + shortDate(weekStart)}</h1>
        <div class="muted">${shortDate(weekStart)} – ${shortDate(addDays(weekStart, 6))}${week.confirmed ? ' · 🔒 confirmed' : ''}</div>
      </div>
      <button class="arrow" data-action="week-next" ${canGoForward ? '' : 'disabled'} aria-label="Next week">▶</button>
    </div>

    <div class="card">
      <strong>${money.daysComplete} of 7 days</strong>
      <div class="dots">${dots}</div>
      <span class="muted">All 7 days + all Sunday checks = ${euro(c.weekStreakBonus)} bonus.</span>
    </div>

    ${rows}

    <h2>✅ Sunday checks</h2>
    <ul class="list card">${checks}</ul>

    <h2>💡 Own ideas</h2>
    <ul class="list card">${ideas}</ul>

    <h2>💶 Money ${week.confirmed ? '' : 'so far'}</h2>
    <ul class="list card">
      <li>🍽️ Meals (${money.daysComplete} days)<span class="amount">${euro(money.mealsPay)}</span></li>
      ${money.checks.map((chk) => `<li>${chk.icon} ${chk.label}<span class="amount">${euro(chk.pay)}</span></li>`).join('')}
      <li>💡 Own ideas<span class="amount">${euro(money.ownIdeasPay)}</span></li>
      ${streakLine}${bigLine}
      <li><strong>Total</strong><span class="amount" style="font-size:1.3rem">${euro(money.total)}</span></li>
    </ul>
  `;
}
