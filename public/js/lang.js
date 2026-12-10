// Loaded in <head> before the page draws, so a Burmese page does not flash English first (see app.css).
// The choice is kept per device. Translation itself happens in i18n.js.
try {
  if (localStorage.getItem('pos_lang') === 'my') document.documentElement.lang = 'my';
} catch {}
