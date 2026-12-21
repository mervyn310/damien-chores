# Notes for Claude

- Read `docs/CODE-GUIDE.md` before changing code, and update it (and the
  README status table) when you change how things fit together.
- Rules source of truth: `docs/original-spec.md`, plus the "Rule decisions"
  list in the code guide.
- All amounts live in `src/settings.js`. Never hard-code money in logic or screens.
- Money maths lives only in `src/logic/calculate.js` and must stay pure and tested.
- Run `npm test` after every change (Node built-in runner, no install needed).
  It also tests `google/Code.gs` with a pretend Sheet (`tests/helpers/fake-google.js`).
- If you change `google/Code.gs`, tell Dad to redeploy it (Deploy → Manage
  deployments → Edit → New version); the phones need nothing.
- Data changes in `src/app.js` are `change('actionName', ...values)`; actions live in
  `ACTIONS` in `src/model.js` and must be safe to apply twice (see sync in the code guide).
- New app file? Add it to `FILES` in `sw.js` (offline copy).
- No build step, no dependencies: the site is served as-is by GitHub Pages.
- Damien is dyslexic: follow the design rules in the spec (big plain font,
  short words, icons, off-white background, calm positive tone).
- Dad (Mervyn) edits files on github.com, so keep code commented in plain English.
