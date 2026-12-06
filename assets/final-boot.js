(() => {
  const root = document.documentElement;
  const url = new URL(location.href);
  const localeSwitch = url.searchParams.get('view') === 'locale';
  if (localeSwitch) {
    url.searchParams.delete('view');
    try { history.replaceState(history.state, '', url); }
    catch { /* The locale page still loads. */ }
  }
  try {
    const theme = localStorage.getItem('portfolio.theme');
    if (theme === 'light' || theme === 'dark') root.dataset.theme = theme;
    const lang = localStorage.getItem('portfolio.locale');
    if (!localeSwitch && !location.hash && location.pathname.endsWith('/') && ['kk','ru'].includes(lang)) {
      location.replace(new URL(lang + '.html', location.href));
      return;
    }
  } catch {
    // Preferences are optional.
  }
  if (!localeSwitch && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    root.classList.add('intro-running');
    setTimeout(() => root.classList.remove('intro-running', 'intro-leaving'), 4300);
  }
})();
