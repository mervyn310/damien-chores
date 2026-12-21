// ─────────────────────────────────────────────────────────────
// THEME: light mode, dark mode, or Auto (follow the phone's setting).
// The choice is saved on this device only (each person picks their own).
// The colours themselves are in styles.css (:root and [data-theme="dark"]).
// ─────────────────────────────────────────────────────────────

const KEY = 'damien-chores-theme';
const phoneDark = window.matchMedia('(prefers-color-scheme: dark)');

/** 'auto' | 'light' | 'dark' */
export function getTheme() {
  return localStorage.getItem(KEY) || 'auto';
}

export function setTheme(theme) {
  localStorage.setItem(KEY, theme);
  applyTheme();
}

/** Puts data-theme="light" or "dark" on <html>, which switches the colours. */
export function applyTheme() {
  const choice = getTheme();
  const dark = choice === 'dark' || (choice === 'auto' && phoneDark.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', dark ? '#0E1430' : '#F3F3EF');
}

// When the phone switches between light and dark (e.g. at sunset), follow it.
phoneDark.addEventListener('change', applyTheme);
