/**
 * @OnlyCurrentDoc
 * (This line tells Google the script may only touch THIS Sheet, nothing
 * else in Dad's Google account. Keep it.)
 */

/**
 * ─────────────────────────────────────────────────────────────
 * GOOGLE SHEET BACKEND for Damien's chore app.
 *
 * This code lives in Dad's Google Sheet (Extensions → Apps Script) and
 * is published as a "Web app". The phone app talks to it to load and
 * save the family's data. Setup steps: docs/GOOGLE-SHEET-SETUP.md
 *
 * Tabs it uses in the Sheet (created automatically):
 *   Data     – the app's real data (JSON text). Do not edit by hand.
 *   History  – a readable copy: balance after each confirmed week/report.
 *   Weeks    – a readable copy: ticks, checks and own ideas per week.
 * Only "Data" is read back by the app. History and Weeks are rewritten
 * on every save, so changes typed into them are lost.
 *
 * Safety when both phones save at once: every save carries the version
 * it started from. If someone else saved in between, the save is
 * refused with the newest data, and the app re-applies its change.
 *
 * After changing this file: Deploy → Manage deployments → ✏️ Edit →
 * Version: "New version" → Deploy. (The web app URL stays the same.)
 * ─────────────────────────────────────────────────────────────
 */

const DATA_TAB = 'Data';
const CHUNK = 40000; // a Sheet cell holds max 50,000 characters, so long data is split
const MAX_SIZE = 1000000; // refuse saves bigger than ~1 MB (years of real data are far smaller)

/**
 * Phone app asks for the data.
 * With ?reminder=sunday it instead answers with a short reminder text for
 * the iPhone Shortcut (docs/SUNDAY-REMINDER-SHORTCUT.md), or nothing if
 * every Sunday check is already ticked.
 */
function doGet(e) {
  if (e && e.parameter && e.parameter.reminder === 'sunday') {
    return ContentService.createTextOutput(sundayReminder_())
      .setMimeType(ContentService.MimeType.TEXT);
  }
  return json_(readData_());
}

// Words for each Sunday check in the reminder. Keep the ids the same as
// weeklyChecks in src/settings.js.
const REMINDER_WORDS = {
  room: 'tidy your room',
  laundry: 'do and fold the laundry',
};

/** "Sunday check today: tidy your room and …" or "" if nothing is missing. */
function sundayReminder_() {
  const tz = 'Europe/Amsterdam';
  const now = new Date();
  const dayOfWeek = Number(Utilities.formatDate(now, tz, 'u')); // 1 = Monday … 7 = Sunday
  const monday = Utilities.formatDate(new Date(now.getTime() - (dayOfWeek - 1) * 86400000), tz, 'yyyy-MM-dd');
  const data = readData_().data || {};
  const week = (data.weeks || {})[monday] || {};
  if (week.confirmed) return '';
  const checks = week.checks || {};
  const missing = Object.keys(REMINDER_WORDS).filter((id) => {
    if (id in checks) return !checks[id];
    return id === 'room' ? !week.roomTidy : true;
  });
  if (!missing.length) return '';
  return 'Sunday check today: ' + missing.map((id) => REMINDER_WORDS[id]).join(' and ') + '.';
}

/** Phone app saves the data. Body: { baseVersion, data, summary } */
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (!e.postData || e.postData.contents.length > MAX_SIZE) {
      return json_({ ok: false, error: 'too big' });
    }
    const body = JSON.parse(e.postData.contents);
    if (!body || typeof body.data !== 'object' || typeof body.baseVersion !== 'number') {
      return json_({ ok: false, error: 'bad request' });
    }
    const current = readData_();
    if (body.baseVersion !== current.version) {
      return json_({ ok: false, conflict: true, version: current.version, data: current.data });
    }
    const version = current.version + 1;
    writeData_(body.data, version);
    try {
      writeReadableTabs_(body.summary);
    } catch (err) {
      // The readable tabs are only a convenience: never fail a save because of them.
    }
    return json_({ ok: true, version: version });
  } finally {
    lock.releaseLock();
  }
}

// ── Data tab: A1 = version number, A2, A3, … = the JSON text in pieces ──

function readData_() {
  const sheet = tab_(DATA_TAB);
  const last = sheet.getLastRow();
  if (last < 2) return { version: 0, data: null };
  const version = Number(sheet.getRange('A1').getValue()) || 0;
  const text = sheet.getRange(2, 1, last - 1, 1).getValues().map((r) => r[0]).join('');
  return { version: version, data: text ? JSON.parse(text) : null };
}

function writeData_(data, version) {
  const sheet = tab_(DATA_TAB);
  const text = JSON.stringify(data);
  const pieces = [];
  for (let i = 0; i < text.length; i += CHUNK) pieces.push([text.slice(i, i + CHUNK)]);
  sheet.clearContents();
  sheet.getRange('A1').setValue(version);
  // Store as plain text so Sheets never turns it into a number or date.
  sheet.getRange(2, 1, pieces.length, 1).setNumberFormat('@').setValues(pieces);
  sheet.getRange('B1').setValue('Do not edit this tab. The app keeps its data here.');
}

// ── Readable tabs (written from the app's own sums) ──

function writeReadableTabs_(summary) {
  if (!summary) return;
  fillTab_('History', summary.historyHeader, summary.historyRows);
  fillTab_('Weeks', summary.weeksHeader, summary.weeksRows);
}

function fillTab_(name, header, rows) {
  if (!header) return;
  const sheet = tab_(name);
  sheet.clearContents();
  const all = [header].concat(rows || []);
  sheet.getRange(1, 1, all.length, header.length).setValues(all);
  sheet.getRange(1, 1, 1, header.length).setFontWeight('bold');
  sheet.setFrozenRows(1);
}

// ── Helpers ──

function tab_(name) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  return book.getSheetByName(name) || book.insertSheet(name);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
