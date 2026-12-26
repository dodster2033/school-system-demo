'use strict';
// Capture Telegram's launch parameters before the app starts hash navigation.
const launch = new URLSearchParams(location.hash.slice(1));
let telegramInit = launch.get('tgWebAppData') || '';
try {
  if (telegramInit) sessionStorage.setItem('school:mini', telegramInit);
  else if (performance.getEntriesByType('navigation')[0]?.type === 'reload')
    telegramInit = sessionStorage.getItem('school:mini') || '';
  else sessionStorage.removeItem('school:mini');
} catch {}
const insideTelegram = !!telegramInit || launch.has('tgWebAppVersion');
function initMiniApp() {
  if (!insideTelegram) return Promise.resolve();
  return new Promise((resolve) => {
    const sdk = document.createElement('script');
    const finish = () => {
      if (location.hash.includes('tgWebApp')) history.replaceState(null, '', location.pathname + location.search);
      resolve();
    };
    sdk.src = 'https://telegram.org/js/telegram-web-app.js';
    sdk.onload = () => {
      const app = window.Telegram?.WebApp;
      if (app) {
        app.ready();
        app.expand();
        if (app.isVersionAtLeast('6.1')) {
          const sheet = document.getElementById('sheet');
          app.BackButton.onClick(() => {
            if (sheet.open && !sheet.hasAttribute('aria-busy')) sheet.close();
          });
          new MutationObserver(() => (sheet.open ? app.BackButton.show() : app.BackButton.hide())).observe(sheet, {
            attributes: true,
            attributeFilter: ['open'],
          });
        }
      }
      finish();
    };
    sdk.onerror = finish;
    document.head.append(sdk);
    setTimeout(finish, 2600);
  });
}
const demoMode = new URLSearchParams(location.search).get('demo') === '1';
const online = !demoMode &&
  (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1');
const cloud = (() => {
  if (demoMode) return demoClassroom();
  if (location.protocol === 'file:' && typeof studentDemo === 'function') return studentDemo();
  const endpoint = 'https://kxintufdzdvzgxojggix.supabase.co/functions/v1/school';
  let classId = '';
  const store = 'school-system:session';
  let key = '';
  if (online && !insideTelegram)
    try {
      key = localStorage.getItem(store) || '';
    } catch {}
  function remember(value) {
    key = value;
    try {
      if (key) localStorage.setItem(store, key);
      else localStorage.removeItem(store);
    } catch {}
  }
  async function call(action, params = {}, files = []) {
    const body = new FormData();
    body.set('action', action);
    if (classId) body.set('classId', classId);
    if (insideTelegram) body.set('init', telegramInit);
    else if (key) body.set('key', key);
    for (const [name, value] of Object.entries(params)) body.set(name, value);
    for (const file of files) body.append('attachments', file, file.name);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), files.length || action === 'file' ? 120000 : 20000);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        body,
        signal: ctrl.signal,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      });
      if (!response.ok) {
        const reason = await response.json().catch(() => ({}));
        const err = Error(reason.error || 'Сервис временно недоступен. Повтори попытку.');
        err.status = response.status;
        if (err.status === 401 && !insideTelegram) remember('');
        throw err;
      }
      return action === 'file' ? await response.blob() : await response.json();
    } catch (err) {
      if (err.status) throw err;
      throw Error('Связь прервалась. Проверь интернет и обнови дневник.');
    } finally {
      clearTimeout(timer);
    }
  }
  window.addEventListener('storage', (ev) => {
    if (ev.key === store && !insideTelegram) location.reload();
  });
  return {
    call,
    remember,
    get authenticated() {
      return !!key || insideTelegram;
    },
    open: (group = classId) => call('read', { classId: group }),
    choose: (group) => {
      classId = group || '';
    },
    readFile: (file) => call('file', { file }),
    async login(method, params) {
      remember((await call(method, params)).key);
    },
    async logout() {
      try {
        await call('logout');
      } finally {
        remember('');
        location.replace(location.pathname);
        location.reload();
      }
    },
  };
})();
