# Sunday reminder for Damien

Two ways. Start with the simple one; switch to the smart one any time.

## Simple: a weekly reminder (no setup in the app)

On Damien's iPhone or iPad:

1. Open **Reminders** → **New Reminder**.
2. Title: `Tidy room + laundry before the Sunday check`.
3. Tap **ⓘ** → turn on **Date** and **Time** → pick next Sunday, **13:00**.
4. **Repeat** → **Weekly** → **Done**.

It pings every Sunday, even if he has already done both.

## Smart: only pings if the room or laundry isn't ticked yet

The Google Sheet can answer one question: "which Sunday checks are still
not ticked this week?" An iPhone **Shortcut** asks it every Sunday at
13:00 and shows a notification only if something is missing.
If Damien finishes early, tick **Room** / **Laundry** in your Sunday check
(you don't need to confirm the week yet), and the reminder stays quiet.

### Before you start

- `google/Code.gs` in your Sheet must be the version from 21 Dec 2026 or
  later (it has `sundayReminder_` in it). If not: paste the newest
  [Code.gs](https://github.com/mervyn310/damien-chores/blob/main/google/Code.gs)
  into Apps Script, then **Deploy → Manage deployments → ✏️ → Version:
  New version → Deploy**.
- Have the Sheet's web app address ready (the one you pasted into the app).

### Test the address first (any browser)

Open your web app address with `?reminder=sunday` added to the end, e.g.

`https://script.google.com/macros/s/AKfy…/exec?reminder=sunday`

You should see a line like *"Sunday check today: tidy your room and do and
fold the laundry."*, or an empty page if both are ticked.

### Make the Shortcut (on Damien's iPhone)

1. Open the **Shortcuts** app → **Automation** tab (bottom).
2. Tap **+** (or **New Automation**) → **Time of Day**.
3. Set **13:00**, **Weekly**, only **Sunday**.
   Choose **Run Immediately** and turn off **Notify When Run** → **Next**.
4. Tap **New Blank Automation**.
5. **Add Action** → search **Get Contents of URL** → tap the blue **URL**
   and paste your address with `?reminder=sunday` at the end.
6. Add action **If** → set it to: *If* **Contents of URL** **has any value**.
7. Drag in (inside the If, before *Otherwise*) the action
   **Show Notification**. Tap its text and choose **Contents of URL**
   (the variable). Optional: set the title to `Chores`.
8. Tap **Done**.

To try it now: open the automation and tap **▶︎** (run) at the bottom.

### Good to know

- The phone needs internet at 13:00 for this check.
- Change the time: edit the automation's time in Shortcuts.
- The reminder words are in `google/Code.gs` (`REMINDER_WORDS`). If you
  add a new Sunday check in `src/settings.js`, add its words there too and
  redeploy.
- Shortcuts screens change a little between iOS versions; the action names
  above (Get Contents of URL, If, Show Notification) stay the same.
