# Setting up the Google Sheet (once, about 10 minutes)

This makes Damien's phone and Dad's phone share the same data. It is free
and the data stays in Dad's own Google Drive.

You will do this on a **computer** (part A), then on **every phone and
iPad** (part B).

## Part A: make the Sheet and its little "web app" (on a computer)

1. Go to [sheets.new](https://sheets.new) (signed in with your Google account).
   Name the new Sheet **Damien chores**.
2. In the menu choose **Extensions → Apps Script**. A code editor opens in a new tab.
3. Delete everything in the editor. Open
   [google/Code.gs](https://github.com/mervyn310/damien-chores/blob/main/google/Code.gs)
   on GitHub, click the **Copy raw file** button (two squares icon, top right
   of the code), and paste it into the editor.
4. Click the **💾 Save** icon.
5. Click the blue **Deploy** button (top right) → **New deployment**.
6. Click the ⚙️ gear next to "Select type" → choose **Web app**. Then set:
   - Description: `Chore app`
   - Execute as: **Me**
   - Who has access: **Anyone**
7. Click **Deploy**. Google asks for permission:
   - **Authorize access** → choose your account.
   - You'll see "Google hasn't verified this app". That's normal: it's your
     own script. Click **Advanced** → **Go to … (unsafe)** → **Allow**.
8. Copy the **Web app URL**. It starts with `https://script.google.com/`
   and ends with `/exec`.
   **Keep it private**: anyone with this address can see and change the data.
9. Send the address to yourself in a way you can copy it on the phones
   (for example a note to yourself in Messages or WhatsApp, or email).

"Anyone" only means the app can reach the script without a Google
sign-in on Damien's phone. Nobody can find it without the address.

## Part B: on each iPhone and iPad (Dad's first, then Damien's)

1. Open **Safari** and go to https://mervyn310.github.io/damien-chores/
2. Tap the **Share** button (square with an arrow) → **Add to Home Screen** → **Add**.
3. Open the app **from the home screen** (not Safari: on iPhone the
   home-screen app keeps its own data).
4. Tap **Dad**, then **Connect to the Google Sheet** (no PIN needed on a
   device that isn't connected yet).
5. Paste the web app address and tap **Connect**. From then on the device
   uses the family PIN saved in the Sheet (set it once, in Settings, on any
   connected device).
   - On the first device: "The Sheet was empty, so this device's data was
     copied into it." Any ticks already made on that phone are kept.
   - On the next devices: "This device now shows the data from the Sheet."
     (Ticks made only on that device before connecting are replaced.)
6. Tap **🔒 Lock Dad screens** before giving the phone back to Damien.

A small label at the top shows **✓ Saved** after each change. If it says
**⚠️ Offline · saved on this phone**, there is no internet: the change is
kept on the phone and sent automatically when the internet is back (or tap
the label to try now).

## What's in the Sheet

- **History**: balance after every confirmed week and school report.
- **Weeks**: ticks, Sunday checks and own ideas for each week.
- **Data**: the app's own data. Don't edit it.

History and Weeks are rewritten on every save, so edit things in the app,
not in these tabs.

## If you change Code.gs later

In Apps Script: **Deploy → Manage deployments → ✏️ (edit) → Version:
New version → Deploy**. The address stays the same, so the phones need
nothing.

## Backups

Google Sheets keeps old versions: **File → Version history**. You can also
**File → Make a copy** now and then.
