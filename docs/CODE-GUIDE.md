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
| Storage | `src/storage/` *(step 2/4)* | Loads and saves data. Local storage first, Google Sheet later, same functions. |
| Screens | `src/screens/` *(step 2/3)* | Show data and handle taps. Call logic for any sum; never do money maths here. |

If you find yourself writing a euro amount or a money rule in a screen, move
it into `calculate.js` (and add a test).

## Data shapes

Dates are always text `'YYYY-MM-DD'`. A week is named by its Monday.

```js
week = {
  weekStart: '2026-12-21',
  days: { '2026-12-21': { breakfast: true, lunch: 'away', dinner: false } },
  roomTidy: true,                               // Dad's Sunday check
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
2. **A skipped week** (never confirmed) resets the streak counter to 0, but is
   not counted as a €0 week for warnings (e.g. holidays).
3. **€0 week** means the week's chore total is €0. Grade money does not count
   for this.
4. **Warnings clear**: a plain warning ("Let's talk") clears after 1 paid week.
   No Wi-Fi and take-back clear after 2 paid weeks in a row (spec). A new €0
   week never lowers the level.
5. **Order on the same day**: a week (counted on its Sunday) comes before a
   report with the same date.
6. **Own-idea amounts** are kept between €2 and €5; not yet set = €0.
7. **Level-up bonus** only when the subject was on the previous report.
   Decimal grades (e.g. maths 4.5 as a starting point) are compared as numbers.
8. **Balance** only goes down and stops at €0; any extra is not paid.

## How to make common changes

- **New rate or threshold**: add it to `settings.js`, use `settings.…` in
  `calculate.js`, add a test.
- **New rule**: write a failing test in `tests/calculate.test.js` first, then
  change `calculate.js`, then run `npm test`.
- **After any change**: run `npm test`, update this guide and the README status.
