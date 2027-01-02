/** Dark or light. How a page begins is in public/theme.js */
class Theme {
  isDark = $state(document.documentElement.dataset.theme === 'dark');

  toggle() {
    const name = this.isDark ? 'light' : 'dark';
    // First, because whoever follows isDark reads the colours from there
    document.documentElement.dataset.theme = name;
    this.isDark = name === 'dark';
    try {
      localStorage.setItem('giraflow-theme', name);
    } catch {
      // Then only until the page is closed
    }
    // Otherwise the address would bring the other one back with the next reload
    const url = new URL(location.href);
    if (!url.searchParams.has('theme')) return;
    url.searchParams.delete('theme');
    history.replaceState(history.state, '', url);
  }
}

export const theme = new Theme();
