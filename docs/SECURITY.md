# Security: what the app can and cannot do

Written 21 Dec 2026 for Dad. Short version: the app cannot get into your
Google account or the phones. The main thing to protect is the Sheet's
web app address.

## Your Google account
- The script in the Sheet (`google/Code.gs`) only does what its code says:
  read and write the chore data in **that one Sheet**. The `@OnlyCurrentDoc`
  line at the top limits Google's permission to that Sheet only: no Gmail,
  no Drive, no other files.
- Nobody else can change the script. The web address only runs it; it
  doesn't give access to your account or password.
- "Google hasn't verified this app" during setup is normal for a script you
  wrote yourself.

## The phones
- The app is a web page. Like any website in Safari, it is sandboxed: it
  can't see photos, contacts, messages, other apps or files.
- Face ID: the iPhone only tells the app "yes, Dad confirmed". The app never
  sees face data or fingerprints.

## What someone could do, and how it's limited
| If someone… | They could… | Protection |
| --- | --- | --- |
| Gets the web app address | Read and change the chore data in the Sheet | Keep the address private. Data is checked and cleaned before the app shows it (`src/logic/clean.js`), so it can't inject code. Saves over 1 MB are refused. Undo damage with **File → Version history** in the Sheet. If the address leaks: in Apps Script, **Deploy → Manage deployments → Archive**, then make a **New deployment** and connect the phones to the new address. |
| Knows the PIN | Open the Dad screens on a phone | Choose a PIN Damien doesn't know. The PIN is a family lock, not bank security (it's stored with the data). |
| Reads the code on GitHub | Nothing useful | The code has no passwords or addresses in it. |

## Good habits
- Turn on 2-step verification for your Google and GitHub accounts.
- Don't share the Sheet with Damien (he doesn't need it; the app is enough).
- After changing `google/Code.gs`, redeploy (Deploy → Manage deployments → Edit → New version).
