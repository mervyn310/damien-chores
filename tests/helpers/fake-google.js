// Runs google/Code.gs in Node with a pretend Google Sheet, so the script can be tested
// without Google. Only the few Sheet functions Code.gs uses are imitated.
import fs from 'fs'; import vm from 'vm';
export function makeGas(codePath) {
  const sheets = {};
  function makeSheet(name) {
    const cells = {}; // "r,c" -> value
    const sh = {
      name, cells,
      getLastRow() { let m = 0; for (const k in cells) if (cells[k] !== '' && cells[k] != null) m = Math.max(m, +k.split(',')[0]); return m; },
      clearContents() { for (const k in cells) delete cells[k]; },
      getRange(a, b, nr = 1, nc = 1) {
        let r = a, c = b;
        if (typeof a === 'string') { const m = a.match(/([A-Z])(\d+)/); c = m[1].charCodeAt(0) - 64; r = +m[2]; }
        const rng = {
          getValue() { return cells[`${r},${c}`] ?? ''; },
          setValue(v) { cells[`${r},${c}`] = v; return rng; },
          getValues() { const out = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push(cells[`${r + i},${c + j}`] ?? ''); out.push(row); } return out; },
          setValues(v) { if (v.length !== nr || v[0].length !== nc) throw new Error('size mismatch'); v.forEach((row, i) => row.forEach((x, j) => { cells[`${r + i},${c + j}`] = x; })); return rng; },
          setNumberFormat() { return rng; }, setFontWeight() { return rng; },
        };
        return rng;
      },
      setFrozenRows() {},
    };
    return sh;
  }
  const ctx = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: (n) => sheets[n] || null, insertSheet: (n) => (sheets[n] = makeSheet(n)) }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: {
      // Only the two patterns Code.gs uses, in Amsterdam time.
      formatDate(date, tz, pattern) {
        const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short' }).formatToParts(date);
        const get = (t) => parts.find((p) => p.type === t).value;
        if (pattern === 'u') return String(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(get('weekday')) + 1);
        return `${get('year')}-${get('month')}-${get('day')}`;
      },
    },
    Date,
    ContentService: { MimeType: { JSON: 'json', TEXT: 'text' }, createTextOutput: (t) => ({ text: t, setMimeType() { return this; } }) },
    JSON, Number, String,
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(codePath, 'utf8') + '\nthis.doGet = doGet; this.doPost = doPost;', ctx);
  return { ctx, sheets };
}
