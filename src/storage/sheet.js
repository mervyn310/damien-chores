// ─────────────────────────────────────────────────────────────
// STORAGE (Google Sheet version): talks to the Apps Script web app in
// Dad's Google Sheet (google/Code.gs). Setup: docs/GOOGLE-SHEET-SETUP.md
//
// The web app address is saved on each device (localStorage), never in
// the code, because the code is public on GitHub. Keep that address
// private: anyone who has it can read and change the data.
//
// A copy of the last data is also kept on the device, so the app still
// opens without internet (changes are sent when the internet is back).
// ─────────────────────────────────────────────────────────────

const URL_KEY = 'damien-chores-sheet-url';
const CACHE_KEY = 'damien-chores-sheet-cache-v1';

export function getSheetUrl() {
  return localStorage.getItem(URL_KEY) || '';
}

export function setSheetUrl(url) {
  if (url) localStorage.setItem(URL_KEY, url.trim());
  else localStorage.removeItem(URL_KEY);
}

/** Looks like an Apps Script web app address? */
export function looksLikeSheetUrl(url) {
  return /^https:\/\/script\.google\.com\/.+\/exec$/.test(String(url).trim());
}

/** The last copy saved on this device: { version, data } or null. */
export function readCache() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY)); } catch { return null; }
}

export function writeCache(version, data) {
  localStorage.setItem(CACHE_KEY, JSON.stringify({ version, data }));
}

// Give up on Google after this long (it sometimes takes a while to wake up).
const TIMEOUT_MS = 20000;

/** fetch() that gives up after TIMEOUT_MS instead of waiting for ever. */
function fetchWithTimeout(url, options) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer));
}

/** Load from the Sheet. Returns { version, data } (data is null for a new Sheet). Throws if offline. */
export async function fetchSheet(url = getSheetUrl()) {
  const res = await fetchWithTimeout(url, { method: 'GET', cache: 'no-store' });
  if (!res.ok) throw new Error('Sheet answered ' + res.status);
  return res.json();
}

/**
 * Save to the Sheet.
 * Returns { ok: true, version } or { ok: false, conflict: true, version, data }.
 * Throws if offline.
 * (Sent as text/plain on purpose: Google Apps Script accepts that from a
 * web page without extra permission checks.)
 */
export async function pushSheet(baseVersion, data, summary, url = getSheetUrl()) {
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ baseVersion, data, summary }),
  });
  if (!res.ok) throw new Error('Sheet answered ' + res.status);
  return res.json();
}
