# Handoff: Damien's computer-loan chore app

Paste this file into a new Claude Code project (or save it as `CLAUDE.md`) and ask Claude Code to start with the plan in "Build order".

## What we're building

A small app where my son Damien (teenager, IB school) logs his chores and sees his computer loan go down. It replaces a paper/spreadsheet chart. I (Dad) review and confirm each week.

Background: I bought Damien a €2,000 computer. He paid a €400 deposit. He pays off the remaining **€1,600** with chores and school grades over about a year. We both signed a one-page contract; the rules below come from it.

## Users

- **Damien** – ticks off chores every day on his phone. He is **dyslexic**, so the app must be very easy to read (see "Design rules").
- **Dad** – checks and confirms the week on Sunday, adds grades when the school report comes, types amounts for "own idea" jobs, and sees warnings.

## The rules (source of truth)

### Balance
- Starts at €1,600 on 2026-12-20. Deposit already paid.
- Balance **never goes up**. Bad weeks pay €0; nothing is taken away.
- When balance reaches €0, the computer is fully Damien's. Show a celebration screen.

### Chores (logged daily, by Damien)
| Item | Pays |
| --- | --- |
| Clear the table and put the dishes away after **every meal at home** (breakfast, lunch, dinner) | €1 per day, only if all 3 meals are ticked |
| Bedroom tidy at the Sunday check (Dad confirms) | €3 |
| **Streak**: every meal done all 7 days + tidy room | +€5 that week |
| **Big streak**: 4 full-streak weeks in a row | +€15, then the counter resets to 0 |
| **Own idea**: Damien spots a job and does it without being asked | €2–€5, amount set by Dad |

- A meal he isn't home for (e.g. school lunch) is ticked anyway ("not home" option is nice to have).
- A missed day earns €0 that day and breaks the weekly streak. Money already earned stays earned.
- The streak counter carries across weeks: +1 for each full-streak week, back to 0 after a missed week, bonus paid at 4 and reset.

### Grades (entered by Dad from the official school report only)
Per subject on the report (scale 1–8):
| Grade | Pays |
| --- | --- |
| 4 or lower | €0 |
| 5 | €15 |
| 6 | €50 |
| 7 or 8 | €100 |

- **Level-up bonus**: +€25 for each subject that is higher than on the previous report.
- Store each report's grades per subject so the next report can be compared. Starting point: maths ≈ 4.5.

### If nothing is paid off
Count consecutive confirmed weeks with €0 paid:
| Weeks with €0 | What happens (shown to both) |
| --- | --- |
| 1 | Warning: "Let's talk" |
| 2 | No Wi-Fi on his computer after school until 6 pm |
| 4 | Dad takes the computer back |
| Back to normal | After 2 weeks in a row with a payment |

The app only shows the status; Dad enforces it (router schedule). Schoolwork uses his school computer.

### Weekly routine
- Every **Sunday after dinner** we sit together and **confirm the week**: Dad ticks the bedroom check, sets "own idea" amounts, and both confirm (replaces our initials). Confirmed weeks are locked and added to the balance history.
- Damien can see his balance any time.
- Amounts may be changed once per term by agreement → keep all rates in **one settings file/screen**, never hard-coded in logic.

## Screens

1. **Today** (Damien, default): three big tick buttons – Breakfast, Lunch, Dinner. Shows "€1 earned today" when all three are done. Button to add an "Own idea" job (short text or voice note).
2. **This week**: Mon–Sun grid of meals, streak progress (e.g. "5 of 7 days"), bedroom check, own ideas, total this week.
3. **My balance**: big number "€1,600 left", progress bar, history list by week, streak counter ("2 of 4 weeks"), warning status if any.
4. **Sunday check** (Dad, PIN-protected): confirm room, set own-idea amounts, review week, both press Confirm.
5. **Report** (Dad, PIN-protected): enter grades per subject; app shows payout and level-up bonuses.
6. **Settings** (Dad): rates, start balance, PIN.

## Design rules (dyslexia-friendly)
- Large, plain sans-serif font (e.g. Lexend or Atkinson Hyperlegible), 18px+ body, left aligned, generous line spacing.
- Short words, one idea per line, icons next to every label, no walls of text.
- Off-white background, dark grey text (not pure black on white).
- Numbers big and clear; use € and whole euros.
- Big tap targets; works one-handed on a phone.
- Positive tone: celebrate streaks and progress; warnings are calm, not scary.

## Tech suggestions (Claude Code can propose otherwise)
- Mobile-first web app, installable as a PWA so it sits on his home screen.
- Damien's phone and Dad's phone must see the same data, so it needs simple shared storage (e.g. a small hosted database like Supabase/Firebase, or a tiny server). Keep it cheap and simple.
- Simple login: one family, two profiles, Dad's actions behind a PIN.
- Time zone Europe/Amsterdam; weeks run Monday–Sunday.
- Optional later: Sunday evening reminder notification; export history to CSV.

## Build order
1. Data model + a pure, unit-tested `calculate` module for all rules above (daily €1, streaks, big streak carry-over, grades + level-up, €0-week warning ladder, balance never below 0 or going up).
2. Damien's Today / This week / Balance screens with local data.
3. Dad's Sunday check, Report and Settings screens.
4. Shared storage + login, then PWA install.

## Acceptance tests (examples)
- All 3 meals ticked Mon–Sun + room tidy → week pays 7 + 3 + 5 = **€15**, streak counter +1.
- Dinner missed on Wednesday, rest done + room tidy → 6 + 3 = **€9**, no streak bonus, counter back to 0.
- Fourth full-streak week in a row → that week also gets **+€15**, counter resets to 0.
- Report: maths 5 (was 4), English 6 (unchanged) → 15 + 25 + 50 = **€90**.
- Two confirmed weeks in a row with €0 → status "No Wi-Fi after school until 6 pm".
- Balance €10, week earns €15 → balance shows **€0** and the celebration screen.

## Open questions for Dad
- Which phones/devices (iPhone or Android) for Damien and for you?
- Should Damien be able to tick past days, or only today (and maybe yesterday)?
- Any other "own idea" examples to show him as inspiration?
