'use strict';
(() => {
  const key = 'polya-theme';
  const system = matchMedia('(prefers-color-scheme: dark)');
  const root = document.documentElement;
  let preference;
  try { preference = localStorage.getItem(key); } catch {}
  const active = () => preference === 'dark' || preference === 'light' ? preference : system.matches ? 'dark' : 'light';
  function apply() {
    const dark = active() === 'dark';
    root.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]').content = dark ? '#151821' : '#f8f9fc';
    const button = document.querySelector('#theme-toggle');
    if (!button) return;
    button.setAttribute('aria-pressed', String(dark));
    button.dataset.mode = dark ? 'dark' : 'light';
  }
  apply();
  document.addEventListener('DOMContentLoaded', () => {
    apply();
    document.querySelector('#theme-toggle').addEventListener('click', () => {
      preference = active() === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(key, preference); } catch {}
      apply();
    });
  });
  system.addEventListener('change', apply);
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) {
      preference = event.newValue;
      apply();
    }
  });
})();
