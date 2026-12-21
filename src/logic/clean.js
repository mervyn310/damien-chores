// ─────────────────────────────────────────────────────────────
// CLEAN: checks data coming from the Google Sheet (or this device)
// before the app uses it, and keeps only what the app expects.
//
// Why: anyone who somehow got the Sheet's web address could send odd
// data. Cleaning it means such data can't put code or strange text into
// the screens. Normal data passes through unchanged.
// ─────────────────────────────────────────────────────────────

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[a-zA-Z0-9_-]{1,30}$/;

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isDate = (v) => typeof v === 'string' && DATE.test(v);
const num = (v) => (v !== null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : undefined);
const text = (v, max) => String(v ?? '').slice(0, max);
const meal = (v) => (v === 'away' ? 'away' : Boolean(v));

function cleanWeek(weekStart, w) {
  const days = {};
  for (const [d, v] of Object.entries(isObj(w.days) ? w.days : {})) {
    if (isDate(d) && isObj(v)) days[d] = { breakfast: meal(v.breakfast), lunch: meal(v.lunch), dinner: meal(v.dinner) };
  }
  const checks = {};
  for (const [id, v] of Object.entries(isObj(w.checks) ? w.checks : {})) {
    if (ID.test(id)) checks[id] = Boolean(v);
  }
  const ownIdeas = (Array.isArray(w.ownIdeas) ? w.ownIdeas : []).slice(0, 100)
    .filter(isObj)
    .map((i, n) => ({
      // Older ideas had no id: give them a fixed one from their date and place.
      id: typeof i.id === 'string' && ID.test(i.id) ? i.id : `${isDate(i.date) ? i.date : weekStart}-${n}`,
      date: isDate(i.date) ? i.date : weekStart,
      text: text(i.text, 80),
      amount: num(i.amount) ?? null,
    }));
  const week = { weekStart, days, checks, ownIdeas, confirmed: w.confirmed === true };
  if (w.roomTidy === true) week.roomTidy = true; // older saved weeks
  if (isDate(w.confirmedAt)) week.confirmedAt = w.confirmedAt;
  return week;
}

function cleanReport(r) {
  const grades = {};
  for (const [subject, g] of Object.entries(isObj(r.grades) ? r.grades : {}).slice(0, 30)) {
    const grade = num(g);
    if (grade !== undefined) grades[text(subject, 40)] = grade;
  }
  return { date: r.date, grades };
}

/** Only the settings Dad can change in the app, as numbers (plus the PIN). */
function cleanSettings(s) {
  const out = {};
  if (num(s.startBalance) !== undefined) out.startBalance = num(s.startBalance);
  for (const group of ['chores', 'zeroWeeks']) {
    if (!isObj(s[group])) continue;
    out[group] = {};
    for (const [k, v] of Object.entries(s[group])) {
      if (ID.test(k) && num(v) !== undefined) out[group][k] = num(v);
    }
  }
  if (isObj(s.grades)) {
    out.grades = {};
    if (num(s.grades.levelUpBonus) !== undefined) out.grades.levelUpBonus = num(s.grades.levelUpBonus);
    if (Array.isArray(s.grades.payTable)) {
      out.grades.payTable = s.grades.payTable.filter(isObj).slice(0, 10)
        .map((r) => ({ minGrade: num(r.minGrade) ?? 0, pay: num(r.pay) ?? 0 }));
    }
  }
  if (s.dadPin !== undefined) out.dadPin = text(s.dadPin, 12);
  if (Array.isArray(s.ownIdeaExamples)) {
    out.ownIdeaExamples = s.ownIdeaExamples.slice(0, 30).map((e) => text(e, 80)).filter((e) => e.trim());
  }
  return out;
}

/** The cleaned copy of the family's data. */
export function cleanData(raw) {
  const out = { weeks: {}, reports: [], settings: {} };
  if (!isObj(raw)) return out;
  for (const [k, w] of Object.entries(isObj(raw.weeks) ? raw.weeks : {})) {
    if (isDate(k) && isObj(w)) out.weeks[k] = cleanWeek(k, w);
  }
  out.reports = (Array.isArray(raw.reports) ? raw.reports : [])
    .filter((r) => isObj(r) && isDate(r.date)).slice(0, 100).map(cleanReport);
  if (isObj(raw.settings)) out.settings = cleanSettings(raw.settings);
  return out;
}
