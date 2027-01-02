/**
 * ?theme=dark for a dark page, for example on a stage or in a film. Whatever the system prefers does not matter, so that
 * a recording always looks the same. The colours are in global.css, and the timeline in space reads them from there.
 * Has to be imported before anything is mounted.
 */
export const isDark = new URLSearchParams(location.search).get('theme') === 'dark';
if (isDark) document.documentElement.dataset.theme = 'dark';
