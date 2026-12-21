// ─────────────────────────────────────────────────────────────
// STORAGE (local version): keeps all data on this one device,
// in the browser's localStorage.
//
// Step 4 adds a Google Sheet version with the SAME two functions
// (loadData and saveData), so the screens don't need to change.
//
// Saved data looks like this:
//   {
//     weeks:   { '2026-12-21': week, … },   // see docs/CODE-GUIDE.md
//     reports: [ report, … ],
//     settings: { … },                       // Dad's changes to the defaults
//   }
// ─────────────────────────────────────────────────────────────

const KEY = 'damien-chores-data-v1';

export function emptyData() {
  return { weeks: {}, reports: [], settings: {} };
}

export async function loadData() {
  try {
    const text = localStorage.getItem(KEY);
    return text ? { ...emptyData(), ...JSON.parse(text) } : emptyData();
  } catch {
    return emptyData();
  }
}

export async function saveData(data) {
  localStorage.setItem(KEY, JSON.stringify(data));
}
