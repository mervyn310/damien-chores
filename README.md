# Damien's chore app

A small phone app where Damien ticks off his chores and watches his computer
loan go down. Dad checks and confirms each week on Sunday.

The rules come from the contract we both signed. The full original spec is in
[docs/original-spec.md](docs/original-spec.md).

## Status

| Step | What | Status |
| --- | --- | --- |
| 1 | Money rules + tests + docs | ✅ done |
| 2 | Damien's screens (Today, This week, My balance) | ✅ done |
| 3 | Dad's screens (Sunday check, Report, Settings) | ✅ done |
| 4 | Shared data in a Google Sheet + install on iPhone/iPad | ✅ done: follow [docs/GOOGLE-SHEET-SETUP.md](docs/GOOGLE-SHEET-SETUP.md) |

## How it works (in one minute)

- The app is a website hosted for free on **GitHub Pages**. You add it to the
  home screen on each iPhone/iPad, and it opens like a normal app.
- All the data (ticks, weeks, grades) is saved in a **Google Sheet in Dad's
  Google Drive**. Both phones read and write the same Sheet.
  Setup (once): [docs/GOOGLE-SHEET-SETUP.md](docs/GOOGLE-SHEET-SETUP.md).
  The Sheet also has readable **History** and **Weeks** tabs.
- Sunday reminder: a plain weekly iPhone reminder, or a smart one that only
  pings if Room/Laundry aren't ticked: [docs/SUNDAY-REMINDER-SHORTCUT.md](docs/SUNDAY-REMINDER-SHORTCUT.md).
- It costs nothing.

## Open the app

https://mervyn310.github.io/damien-chores/

On iPhone/iPad: open it in **Safari**, tap the Share button, then **Add to Home Screen**.
Then connect it to the Google Sheet (Dad → ☁️ Google Sheet), see the setup guide.

## Without internet

The app works without Wi-Fi or mobile data. It opens from the copy saved on
the phone, ticks and changes are kept on the phone (even if the app is
closed), and they are sent to the Google Sheet automatically when the
internet is back. The label at the top then says **✓ Saved**.
(The very first time, open the app once with internet.)

## Dad's screens

Tap **👨 Dad** and type the PIN. **The first PIN is 1234: change it in Settings.**
The PIN is saved in the Google Sheet, so you set it once for all devices.
A new phone shows **Connect to the Google Sheet** first; after that the family PIN works.
Leaving the app locks Dad's screens again.

**Face ID / Touch ID** (on your own iPhone and iPads only): open the Dad
screens with the PIN once, then tap **Use Face ID / Touch ID on this device**.
From then on, tap **Open with Face ID**. The PIN always still works.
Don't turn it on on Damien's phone (Face ID there recognises Damien).

- **Sunday check**: tick the room and the laundry, pick €2–€5 for each own idea, both tap
  "agrees", then **Confirm week**. The week is locked and added to the balance.
  Made a mistake? The most recent confirmed week has an "Unlock" link.
- **School report**: enter the date and each subject's grade. The payout
  (with ⬆️ level-up bonuses) shows as you type. Subjects from the last
  report are filled in for you. Maths starts at 4.5 (in `src/settings.js`,
  `startingGrades`).
- **Settings**: change amounts, the own-idea suggestions, and the PIN. Only what you change is saved;
  "Back to the contract amounts" undoes amount changes (PIN and suggestions stay).

## Common changes you can make yourself

### Change an amount (e.g. room tidy €3 → €4)
1. Open `src/settings.js` on GitHub.
2. Click the pencil ✏️ icon (top right of the file).
3. Change the number. Each line has a comment saying what it is.
4. Click **Commit changes**. The app updates within a minute or two.

All amounts are in that one file. The rest of the code never has its own
euro amounts.

### Change the colours
Open `styles.css`. The light colours are at the top (`:root`), the dark ones
just below (`[data-theme="dark"]`). Damien switches Light / Dark / Auto at the
bottom of the Balance screen.

### Change a word on a screen
Open the screen's file in `src/screens/` (e.g. `today.js`), find the text, edit it, commit.

### Add another Sunday check (like room or laundry)
In `src/settings.js`, add a line to `weeklyChecks` (copy the laundry line and
change `id`, `icon`, `label`, `question`, `payKey`), and add its amount under
`chores` with the same name as `payKey`. Every check is needed for the
full-week streak bonus.

### Change the "own idea" suggestions
In the app: **Dad → Settings → Own idea suggestions**. Add, change (✏️), move (↑ ↓) or remove lines;
changes save at once and reach every device. (The starting list is in
`src/settings.js`, `ownIdeaExamples`.)

## What each part does

| Folder / file | What it is |
| --- | --- |
| `index.html`, `styles.css` | The page and its look (colours, font sizes at the top of `styles.css`). |
| `src/settings.js` | **All amounts and rule numbers.** The one place to edit rates. |
| `src/app.js` | The conductor: picks the screen and handles every button tap. |
| `src/screens/` | One file per screen (`today.js`, `week.js`, `balance.js`, and `dad.js` for all Dad screens). Words on screen are here. |
| `src/model.js` | Helpers to read/change the saved data (tick a meal, add an own idea…). |
| `src/sync.js` | Keeps the phone and the Google Sheet in step (saving, retrying, both phones at once). |
| `src/storage/local.js` | Saves data on the device (used before the Sheet is connected). |
| `src/storage/sheet.js` | Talks to the Google Sheet's web app. |
| `google/Code.gs` | The code that lives inside the Google Sheet (Extensions → Apps Script). |
| `sw.js` | Keeps the app's files on the phone so it opens without internet. |
| `manifest.webmanifest`, `icons/` | Name and icon for the home screen. |
| `src/logic/calculate.js` | The money rules: daily €1, streaks, grades, warnings, balance. Only does sums. |
| `src/logic/dates.js` | Small helpers for dates and weeks (Monday–Sunday, Amsterdam time). |
| `tests/` | Automatic checks that the sums are right (see below). |
| `docs/GOOGLE-SHEET-SETUP.md` | Step-by-step Google Sheet setup and connecting each phone. |
| `docs/SUNDAY-REMINDER-SHORTCUT.md` | Sunday reminder: simple Reminders app steps, and the smart Shortcuts version. |
| `docs/SECURITY.md` | What the app can and can't do; how to keep it safe. |
| `docs/CODE-GUIDE.md` | Detailed guide to the code, for anyone (or Claude) changing it. |
| `docs/original-spec.md` | The original plan and rules. |

## Checking the sums (optional, for the curious)

If you have [Node.js](https://nodejs.org) installed, run this in the project folder:

```
npm test
```

It checks every rule, including all the examples from the contract
(for example "full week + tidy room + laundry = €18").

## Asking Claude to change something later

Open Claude Code on this repository and describe what you want. Claude reads
`CLAUDE.md` and `docs/CODE-GUIDE.md` first, so it knows how everything fits together.
