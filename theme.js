'use strict';
const appearance = (() => {
  const system = matchMedia('(prefers-color-scheme: dark)');
  const modes = { system: 'Системная', light: 'Светлая', dark: 'Тёмная' };
  const palette = {
    blue: ['Синий', '#294fe1', '#a8b5ff'],
    green: ['Зелёный', '#22683d', '#89dca7'],
    rose: ['Ягодный', '#aa305e', '#ff9fc6'],
    orange: ['Медный', '#a84614', '#ffb17a'],
    teal: ['Бирюзовый', '#006c79', '#78d8da'],
    graphite: ['Графит', '#3d4658', '#c3cbda'],
  };
  let theme = 'system',
    accent = 'blue';
  function apply(p, save = false) {
    if (Object.hasOwn(modes, p.theme)) theme = p.theme;
    if (Object.hasOwn(palette, p.accent)) accent = p.accent;
    const dark = theme === 'dark' || (theme === 'system' && system.matches);
    const root = document.documentElement;
    root.dataset.theme = dark ? 'dark' : 'light';
    root.style.setProperty('--blue', palette[accent][dark ? 2 : 1]);
    document.querySelector('meta[name=theme-color]').content = dark ? '#151821' : '#f5f7fb';
    if (save)
      try {
        localStorage.setItem('polya-theme', theme);
        localStorage.setItem('polya-accent', accent);
      } catch {}
  }
  try {
    apply({ theme: localStorage.getItem('polya-theme'), accent: localStorage.getItem('polya-accent') });
  } catch {
    apply({});
  }
  system.addEventListener('change', () => apply({}));
  return {
    modes,
    palette,
    apply,
    get value() {
      return { theme, accent };
    },
  };
})();
