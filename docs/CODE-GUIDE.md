# Code guide

For anyone changing the code: Dad, or a future Claude session. Read this
before editing. Keep it up to date when you change how things fit together.

## Big picture

```
 iPhone / iPad (home-screen app)
        │  loads the app from
        ▼
 GitHub Pages ── serves index.html + src/  (plain HTML, CSS, JavaScript; no build step)

 iPhone / iPad ── fetch (GET = load, POST = save) ──▶ Apps Script web app (google/Code.gs)
                                                       │
                                                       ▼
                                              Google Sheet in Dad's Drive
                                              tabs: Data (JSON), History, Weeks
```

The web app URL is stored per device in localStorage (`damien-chores-sheet-url`),
never in the repo (the repo is public). Setup: `docs/GOOGLE-SHEET-SETUP.md`.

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
| Sync | `src/sync.js` | Owns the live data (`sync.data`). `change(fn)` applies a change and saves it. Talks to local or Sheet storage. |
| Storage | `src/storage/local.js`, `src/storage/sheet.js` | Device storage (before connecting) and the Sheet web app calls (`fetchSheet`, `pushSheet`) plus an offline cache. |
| Sheet script | `google/Code.gs` | Runs in Google. `doGet` returns `{version, data}`; `doPost` saves if `baseVersion` matches, else returns `conflict` with the newest data. Also rewrites History/Weeks tabs from `summary` (built by `getSheetSummary` in model.js). |
| Screens | `src/screens/*.js` | Each exports `renderX({ data, settings, ui })` returning HTML text. No money maths. |
| App | `src/app.js` | Routes by URL hash (`#today`, `#week`, `#balance`, Dad's screens), draws the screen, and maps each `data-action="…"` button to a function in `ACTIONS`. Every data change is `change((d) => …)`. |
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
  Own ideas are saved with an `id`, the day's date and `amount: null`.
  Damien can change or remove them (✏️) until the week is confirmed; Dad's
  amount is kept if the text changes. Ideas are found by `id` (not list
  position), so re-applied changes after a sync conflict hit the right one.
  The id is made before `change()` (`newIdeaId`) so a re-run keeps it.
- **This week** (`#week`): tap a day row to open it on Today.
  Money is a live preview using `calculateWeek` + `streakBefore`.
- **My balance** (`#balance`): uses `calculateState`; shows the celebration
  when `paidOff`, and calm warning texts (in `balance.js`).
- Reopening the app on a new day jumps back to today (`visibilitychange`).
- **Dad screens** (`src/screens/dad.js`): `#dad`, `#sunday`, `#report`,
  `#settings` are listed in `DAD_SCREENS` in `app.js`; while `ui.dadUnlocked`
  is false they show the PIN box instead. Hiding the app relocks.
  The PIN is a family-level lock, not real security (it is stored with the data).
- The PIN lives in `data.settings.dadPin`, so it syncs through the Sheet.
  A device that is **not connected** can open `#connect` without the PIN
  (`openWithoutPin` in `app.js`); otherwise a new device would only accept
  the default PIN. After connecting it goes back to the PIN screen.
- **Face ID / Touch ID** (`src/ui/faceid.js`, chosen by Dad 21 Dec 2026 for
  his own devices only): a WebAuthn passkey (platform authenticator, user
  verification required, fixed user handle `dad`). Turned on per device
  (localStorage flag `damien-chores-faceid`), so it never appears on Damien's
  phone unless set up there. Unlock = `credentials.get` without
  allowCredentials, accepted if the user handle is `dad` (works with the
  iCloud-synced passkey on iPads). No server, so no signature check: same
  family-level trust as the PIN. Tested with Chrome's virtual authenticator.
- **Sunday check** opens on last week if it was never confirmed, else this
  week. Confirm needs both "agrees" ticked and every own idea priced.
  Only the latest confirmed week can be unlocked.
- **Report**: the payout box (`#report-preview`) is redrawn on every keypress
  by itself, without redrawing the form (keeps the cursor in place).
  The first report is compared with `settings.startingGrades`. Subject names
  match ignoring capitals. Saving a report with the same date replaces it.
- **Own idea suggestions**: `data.settings.ownIdeaExamples` (add, edit,
  move up/down, remove in Settings; saved at once, synced). Each action
  builds the new list first, then `change((d) => setOwnIdeaExamples(d, list))`. "Back to the contract amounts" keeps
  them and the PIN.
- **Settings**: `data.settings` stores only values that differ from
  `src/settings.js` (plus `dadPin`), so edits to the file still apply to
  anything Dad hasn't overridden. `getSettings()` merges the two.

## Saving and syncing (`src/sync.js`)

- A change is a **named action** from `ACTIONS` in `model.js` plus its
  values: `change('setMeal', date, 'lunch', true)`. It is applied at once
  (screen updates), queued in `sync.pending` **and stored on the phone**
  (`damien-chores-pending-v1`), then sent by `flush()`. Unsent changes
  survive closing the app and are replayed on the next start.
  Every action must be safe to apply twice (e.g. `addOwnIdea` skips an id
  it already has), because a replay can hit data that already has it.
  Work out all values before calling `change` (never read `ui.…` inside).
  New action: write it in `model.js` and add it to `ACTIONS`.
- Each save sends `baseVersion`. If the other phone saved first, the Sheet
  answers `conflict` with its data; we take it and **re-run the pending
  changes on top**, then save again.
- No internet: status `offline`, label "Offline · saved on this phone · tap to retry".
  Retries on tap, on the `online` event, and when the app is reopened
  (`refresh()` on `visibilitychange`).
- **Start-up never waits for Google**: `startSync()` returns the device's
  saved copy at once, `start()` draws the screen, then calls `refresh()` in
  the background (label "Updating…"). Google can take 5–20 s to answer;
  waiting for it used to leave Today/Week blank on a fresh open.
  Changes made during that load are re-applied on the fresh data.
  Every Sheet request gives up after 20 s (`fetchWithTimeout`).
- `render()` does nothing until `start()` is done (`ready`).
- On reopen with nothing pending, the newest data is fetched from the Sheet.
- The last saved copy is cached in localStorage so the app opens instantly.
- Connecting (`connect(url)`): if the Sheet already has data, the device
  uses it; if the Sheet is empty, the device's data is uploaded.
- On iPhone, the home-screen app has its own storage, separate from
  Safari, so the Sheet must be connected from inside the home-screen app.

## Look: themes and icons

- **Light** ("clean & calm") and **dark** ("night", purple→teal) themes,
  chosen by Dad 21 Dec 2026 for a 13-year-old. All colours are CSS variables
  at the top of `styles.css`: `:root` = light, `:root[data-theme="dark"]` = dark.
  Never write a colour directly in a screen; use `var(--…)`.
- `src/ui/theme.js`: Light / Dark / Auto switch (Balance screen → Look),
  saved per device. Auto follows the phone. A tiny script in `index.html`
  applies it before the page shows (no flash).
- `src/ui/icons.js`: screens still contain emoji (readable in code);
  `iconify()` swaps them for line icons after every render (`app.js`).
  New emoji need an entry in `EMOJI` + `PATHS`, else they show as emoji.
- Headings stay in normal case (no ALL CAPS): easier for dyslexia.

## Sunday reminder (`?reminder=sunday`)

`google/Code.gs` answers `GET <web app URL>?reminder=sunday` with plain text:
empty if this week (Amsterdam time) is confirmed or every Sunday check is ticked,
otherwise e.g. "Sunday check today: tidy your room and do and fold the laundry."
The words per check are in `REMINDER_WORDS` in Code.gs (add one there if you add a
weekly check). An iPhone Shortcut automation calls it and shows a notification only
when the text isn't empty. Setup: `docs/SUNDAY-REMINDER-SHORTCUT.md`.

## Security

See `docs/SECURITY.md`. In code: all data from storage goes through
`cleanData()` (`src/logic/clean.js`, tested) in `sync.js` before use: only
expected shapes, dates, numbers, short texts; settings limited to what the
Settings screen edits. Still escape typed text with `escapeHtml()`.
`google/Code.gs` has `@OnlyCurrentDoc` and refuses saves over 1 MB.

## Devices

Damien: iPhone SE 3rd gen (375 × 667 screen). Dad: iPhone 16. Also iPads.
`styles.css` has a `max-height: 700px` block that tightens spacing so
Today (3 meals + "€1 earned") fits the SE screen without scrolling. Check
new screens at 375 × 667.

## Offline

- `sw.js` (service worker, registered in `start()`) keeps the app's files
  on the phone: network-first with a 4 s limit, then the saved copy. So the
  app opens without internet, and with internet always gets the newest
  files (`cache: 'no-cache'`), which also avoids old/new file mix-ups.
- **New file in the app? Add it to `FILES` in `sw.js`.**
- Google Sheet requests are never served from that copy; offline data
  handling is `sync.js` (above).

## If a screen breaks

`render()` in `app.js` catches errors and shows an "Oops" card with the error
text instead of a stuck screen (ask for a screenshot of it).
After a push, GitHub Pages may serve a mix of old and new files for up to
~10 minutes; fully closing and reopening the app fixes that.
Dates: `today()` builds YYYY-MM-DD from date parts, because browsers write
whole dates differently.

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
