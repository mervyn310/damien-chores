# Code guide

For anyone changing the code: Dad, or a future Claude session. Read this
before editing. Keep it up to date when you change how things fit together.

## Big picture

```
 iPhone / iPad (home-screen app)
        │
        ▼
 GitHub Pages ── serves index.html + src/  (plain HTML, CSS, JavaScript; no build step)
        │
        ▼
 Google Apps Script web app  ── reads/writes ──▶  Google Sheet in Dad's Drive
 (step 4, not built yet)
```

- **No build tools, no frameworks, no dependencies.** Files are served exactly
  as they are in the repository. This keeps it free, simple and editable on
  github.com.
- JavaScript uses ES modules (`import` / `export`), which every current
  browser and Node.js support.
- Tests use Node's built-in test runner (`node --test`), so `npm install` is
  never needed.

## Layers (and the one rule for each)

| Layer | Files | Rule |
| --- | --- | --- |
| Settings | `src/settings.js` | The only place with amounts and thresholds. |
| Logic | `src/logic/*.js` | Pure functions: data in, numbers out. No screen, no storage, no clock (pass `today` in). |
| Model | `src/model.js` | Reads/changes the saved data (setMeal, addOwnIdea, canEditDay, streakBefore…). Merges Dad's settings over the defaults (`getSettings`). |
| Storage | `src/storage/local.js` | `loadData()` / `saveData(data)`, async. localStorage now; the Google Sheet version (step 4) keeps the same two functions. |
| Screens | `src/screens/*.js` | Each exports `renderX({ data, settings, ui })` returning HTML text. No money maths. |
| App | `src/app.js` | Routes by URL hash (`#today`, `#week`, `#balance`), draws the screen, and maps each `data-action="…"` button to a function in `ACTIONS`. Saves after every change. |
| Format | `src/ui/format.js` | `euro()`, date labels, `escapeHtml()` (always use it for typed text), meal icons. |

If you find yourself writing a euro amount or a money rule in a screen, move
it into `calculate.js` (and add a test).

## Data shapes

Dates are always text `'YYYY-MM-DD'`. A week is named by its Monday.

```js
week = {
  weekStart: '2026-12-21',
  days: { '2026-12-21': { breakfast: true, lunch: 'away', dinner: false } },
  checks: { room: true, laundry: false },       // Dad's Sunday checks (settings.weeklyChecks)
  ownIdeas: [{ text: 'Vacuumed', amount: 3 }],   // amount null until Dad sets it
  confirmed: true,                               // locked; counts towards balance
}

report = { date: '2027-02-05', grades: { maths: 5, english: 6 } }
```

`'away'` means "not home for this meal" and counts as done (spec: such meals
are ticked anyway).

## Main functions (`src/logic/calculate.js`)

| Function | Returns |
| --- | --- |
| `calculateWeek(week, settings, streakCountBefore)` | All parts of one week's pay + new streak counter. Used to preview the current week. |
| `calculateReport(report, previousReport, settings)` | Pay per subject + level-up bonuses. |
| `nextWarningState(state, weekTotal, settings)` | Moves the €0-week warning ladder on by one week. |
| `calculateState({ weeks, reports }, settings)` | Balance, paid-off flag, streak counter, warning status and full history. The balance screen uses this. |

## Rule decisions (where the spec was not explicit)

These were chosen to be fair and simple. Change them in `calculate.js` and
the tests if the family decides otherwise.

1. **Only confirmed weeks count** for balance, streaks and warnings.
2. **Unconfirmed weeks** (agreed with Dad 21 Dec 2026): a finished week that
   was never confirmed shows a 🚩 red flag on Damien's Today and Balance
   screens ("Remind Dad!") and on Dad's menu. It does not count as a €0 week.
   One unconfirmed week does not break the streak; two or more in a row reset
   it (`chores.unconfirmedWeeksAllowed`, see `streakSurvivesGap` and
   `overdueWeeks`). Weeks can still be confirmed late from the Sunday check,
   which opens on the oldest unconfirmed week.
3. **€0 week** means the week's chore total is €0. Grade money does not count
   (confirmed by Dad).
4. **Warnings** (agreed with Dad 21 Dec 2026): "Let's talk" clears after 1
   paid week. No Wi-Fi and take-back also end after 1 paid week, then a calm
   "be careful" note (`STATUS.CAREFUL`) stays until `paidWeeksToRecover` (2)
   paid weeks in a row. A €0 week during "be careful" brings the ended
   sanction straight back. See `nextWarningState`.
5. **Order on the same day**: a week (counted on its Sunday) comes before a
   report with the same date.
6. **Own-idea amounts** are kept between €2 and €5; not yet set = €0.
7. **Level-up bonus** only when the subject was on the previous report.
   Decimal grades (e.g. maths 4.5 as a starting point) are compared as numbers.
8. **Sunday checks** are a list in `settings.weeklyChecks` (room, laundry
   added by Dad 21 Dec 2026). Each pays `chores[payKey]`; all are required
   for the streak. Old weeks saved with `roomTidy` are still read
   (`isChecked`).
9. **Balance** only goes down and stops at €0; any extra is not paid.

## Screens and behaviour

- **Today** (`#today`, default): one day at a time. ◀ ▶ move between days;
  past days are editable (by family choice) until their week is confirmed.
  A meal tap toggles done/not done; "Not home" sets `'away'`.
  Own ideas are saved with the day's date and `amount: null`.
- **This week** (`#week`): tap a day row to open it on Today.
  Money is a live preview using `calculateWeek` + `streakBefore`.
- **My balance** (`#balance`): uses `calculateState`; shows the celebration
  when `paidOff`, and calm warning texts (in `balance.js`).
- Reopening the app on a new day jumps back to today (`visibilitychange`).
- **Dad screens** (`src/screens/dad.js`): `#dad`, `#sunday`, `#report`,
  `#settings` are listed in `DAD_SCREENS` in `app.js`; while `ui.dadUnlocked`
  is false they show the PIN box instead. Hiding the app relocks.
  The PIN is a family-level lock, not real security (it is stored with the data).
- **Sunday check** opens on last week if it was never confirmed, else this
  week. Confirm needs both "agrees" ticked and every own idea priced.
  Only the latest confirmed week can be unlocked.
- **Report**: the payout box (`#report-preview`) is redrawn on every keypress
  by itself, without redrawing the form (keeps the cursor in place).
  The first report is compared with `settings.startingGrades`. Subject names
  match ignoring capitals. Saving a report with the same date replaces it.
- **Settings**: `data.settings` stores only values that differ from
  `src/settings.js` (plus `dadPin`), so edits to the file still apply to
  anything Dad hasn't overridden. `getSettings()` merges the two.

## Testing screens by hand

Run `python3 -m http.server 8080` in the project folder and open
http://localhost:8080 (ES modules need a server; opening the file directly won't work).

## How to make common changes

- **New rate or threshold**: add it to `settings.js`, use `settings.…` in
  `calculate.js`, add a test.
- **New rule**: write a failing test in `tests/calculate.test.js` first, then
  change `calculate.js`, then run `npm test`.
- **New button**: add `data-action="name"` in the screen's HTML, and a
  `name: (btn) => …` entry in `ACTIONS` in `src/app.js`.
- **New screen**: add `src/screens/x.js`, register it in `SCREENS` in
  `app.js`, add a link in the `<nav>` in `index.html`.
- **After any change**: run `npm test`, update this guide and the README status.
