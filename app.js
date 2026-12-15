'use strict';
const $ = (s) => document.querySelector(s);
const escapeText = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const e = escapeText;
const dateLabel = (v, options = { day: 'numeric', month: 'long' }) =>
  new Date(v.length === 10 ? v + 'T12:00:00' : v).toLocaleDateString('ru-RU', options);
const prettyDate = (v) => (v === dateKey() ? 'сегодня' : v === dateKey(1) ? 'завтра' : dateLabel(v));
const tabs = { day: 'Сегодня', tasks: 'Задания', schedule: 'Расписание', diary: 'Дневник' };
const icons = {
  day: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4m8-4v4M4 10h16"/>',
  tasks: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/>',
  schedule:
    '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4m8-4v4M4 10h16m-11 4h1m4 0h1m-6 3h1m4 0h1"/>',
  diary:
    '<path d="M12 6.5C9.3 4.2 6 4 3.5 5.2v13.2c3-1.2 6-1 8.5 1.3 2.5-2.3 5.5-2.5 8.5-1.3V5.2C18 4 14.7 4.2 12 6.5Zm0 0v13.2"/>',
};
const week = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const todayIndex = () => (new Date().getDay() + 6) % 7;
let data,
  studentId = '',
  filter = 'Все',
  selectedDay = todayIndex() > 4 ? 0 : todayIndex(),
  messageTimer,
  opened = null,
  edit = false,
  busy = false;
const roles = {
  pending: 'Ожидает роли',
  student: 'Ученик',
  teacher: 'Учитель',
  admin: 'Администратор',
  blocked: 'Доступ закрыт',
};
const admin = () => data?.me?.role === 'admin';
const teacher = () => admin() || data?.me?.role === 'teacher';
const page = () =>
  admin() && location.hash === '#admin'
    ? 'admin'
    : Object.hasOwn(tabs, location.hash.slice(1))
      ? location.hash.slice(1)
      : 'day';
const tasks = () => data.tasks.filter((t) => t.classId === '7А').sort((a, b) => a.due.localeCompare(b.due));
const answers = (id) => data.submissions.filter((s) => s.taskId === id);
const sub = (id) => answers(id).find((s) => s.studentId === (teacher() ? studentId : data.me.id));
const label = (t) => {
  if (!teacher() || page() === 'diary') return statusOf(t, sub(t.id));
  const all = answers(t.id);
  return all.some((s) => !s.review) ? 'На проверке' : all.length ? 'Проверено' : statusOf(t);
};
function notify(text) {
  $('.toast').textContent = text;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => ($('.toast').textContent = ''), 3500);
}
function row(t, grade = false) {
  const s = sub(t.id),
    status = label(t);
  const tone = { 'К сдаче': 'open', Просрочено: 'late', 'На проверке': 'pending', Проверено: 'done' }[status];
  return `<button class="row" data-task="${e(t.id)}"><span class="subject-icon" aria-hidden="true" style="--subject:${subjects[t.subject] || '#65687d'}">${e(t.subject.slice(0, 1))}</span><span class="row-body"><small>${e(t.subject)}</small><strong>${e(t.title)}</strong></span><span class="status" data-tone="${tone}">${grade ? `<b class="grade">${e(s.review.grade)}</b>` : `<span>${status}${teacher() && answers(t.id).length ? ' · ' + answers(t.id).filter((s) => !!s.review === (status === 'Проверено')).length : ''}</span>`}<small>${grade ? dateLabel(s.review.at) : 'до ' + dateLabel(t.due)}</small></span></button>`;
}
const empty = (s) => `<p class="empty">${s}</p>`;
let weekShift = todayIndex() > 4 ? 1 : 0;
const selectedDate = (day) => dateKey(weekShift * 7 + day - todayIndex());
const dayLoad = (day) =>
  tasks()
    .filter((t) => t.due === selectedDate(day) && (teacher() || !sub(t.id)))
    .reduce((n, t) => n + (t.minutes || 20), 0);
function weekStrip() {
  const m = selectedDate(0),
    sun = selectedDate(6);
  const title = (m.slice(0, 7) === sun.slice(0, 7) ? Number(m.slice(-2)) : dateLabel(m)) + ' — ' + dateLabel(sun);
  return `<div class="week-title"><b>${title}</b><div><button data-week="-1" aria-label="Предыдущая неделя">‹</button><button data-week="1" aria-label="Следующая неделя">›</button></div></div>
    <div class="days">${week
      .map((name, i) => {
        const date = selectedDate(i),
          minutes = dayLoad(i);
        return `<button class="daybutton" data-day="${i}" aria-pressed="${i === selectedDay}" aria-label="${dateLabel(date)}, ДЗ ${minutes} мин" ${date === dateKey() ? 'aria-current="date"' : ''}><span>${name}</span><b>${Number(date.slice(-2))}</b><i class="${!minutes ? 'zero' : minutes > 60 ? 'heavy' : ''}" style="width:${minutes ? Math.min(31, 6 + minutes / 3) : 6}px"></i></button>`;
      })
      .join('')}</div>
    <div class="load-label">ДЗ к этой дате <b>${dayLoad(selectedDay) ? '≈ ' + dayLoad(selectedDay) + ' мин' : 'нет заданий'}</b></div>`;
}
const classLessons = (day) =>
  data.lessons.filter((l) => l.day === day && l.classId === '7А').sort((a, b) => a.time.localeCompare(b.time));
const timeMinutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const nowMinutes = () => new Date().getHours() * 60 + new Date().getMinutes();
function lessonList(day) {
  const items = classLessons(day);
  const today = selectedDate(day) === dateKey();
  const current = today ? items.find((l) => timeMinutes(l.time) + 45 > nowMinutes()) : null;
  return items.length
    ? items
        .map((l) => {
          const active = current === l,
            past = selectedDate(day) < dateKey() || (today && timeMinutes(l.time) + 45 <= nowMinutes());
          return `<div class="lesson ${active ? 'current' : past ? 'past' : ''}"><time>${e(l.time)}</time><i aria-hidden="true"></i><b>${e(l.subject)}${active ? '<em>' + (timeMinutes(l.time) > nowMinutes() ? 'Следующий урок' : 'Идёт урок') + '</em>' : ''}</b><small>каб. ${e(l.room)}</small>${teacher() && page() === 'schedule' ? `<button class="link" data-lesson="${e(l.id)}" aria-label="Изменить урок ${e(l.subject)} в ${e(l.time)}">Изменить</button>` : ''}</div>`;
        })
        .join('')
    : empty('В этот день уроков нет.');
}
function dayView() {
  const open = tasks().filter((t) => !sub(t.id)),
    pending = tasks().filter((t) => label(t) === 'На проверке');
  const weekend = todayIndex() > 4;
  const beforeEnd = classLessons(todayIndex()).some((l) => timeMinutes(l.time) + 45 > nowMinutes());
  const firstSchedule = !teacher() && (weekend || beforeEnd);
  const list = teacher() ? pending : open;
  const heading = admin()
    ? 'Мой класс'
    : teacher()
      ? 'День учителя'
      : weekend
        ? 'Планы на неделю'
        : beforeEnd
          ? 'Мой день'
          : 'После уроков';
  const date = selectedDate(selectedDay);
  const agenda = `<section class="schedule-panel"><div class="sectionhead"><h2>Расписание</h2><a href="#schedule">Подробнее</a></div>${weekStrip()}<h3>Уроки · ${prettyDate(date)}</h3>${lessonList(selectedDay)}</section>`;
  const due = tasks().filter((t) => t.due === date && (teacher() || !sub(t.id)));
  const others = list.filter((t) => teacher() || t.due !== date);
  const homework = `<section class="homework">
    <div class="sectionhead"><h2>${teacher() ? 'На проверке' : 'Задания'}</h2><a href="#tasks">Все задания</a></div>
    ${!teacher() && due.length ? `<h3>К сроку · ${prettyDate(date)}</h3>${due.map((t) => row(t)).join('')}` : ''}
    ${!teacher() && others.length ? `<h3>${due.length ? 'Остальные задания' : 'Ближайшие сроки'}</h3>` : ''}
    ${others
      .slice(0, 5)
      .map((t) => row(t))
      .join('')}${!list.length ? empty(teacher() ? 'Все работы проверены.' : 'Все задания сданы.') : ''}
    ${teacher() ? '<button class="btn issue" data-action="create">Выдать задание</button>' : ''}
    ${
      !teacher() && pending.length
        ? `<h3>На проверке</h3>${pending
            .slice(0, 2)
            .map((t) => row(t))
            .join('')}`
        : ''
    }</section>`;
  return `<h1>${heading}</h1><p class="lead date-lead">${dateLabel(dateKey(), { weekday: 'long', day: 'numeric', month: 'long' })} · ${e(data.me.name)} · 7А</p><div class="columns">${firstSchedule ? agenda + homework : homework + agenda}</div>`;
}
function scheduleView() {
  const due = tasks().filter((t) => t.due === selectedDate(selectedDay) && (teacher() || !sub(t.id)));
  return `<div class="titlebar"><h1>Расписание</h1>${teacher() ? '<button class="btn" data-action="lesson">Добавить урок</button>' : ''}</div><p class="lead">7А класс · уроки повторяются каждую неделю</p>
  <div class="columns"><section class="schedule-panel">${weekStrip()}<h3>Уроки · ${prettyDate(selectedDate(selectedDay))}</h3>${lessonList(selectedDay)}</section>
  <section class="homework"><h2>К ${dateLabel(selectedDate(selectedDay))}</h2><p class="lead">Полоски под датами показывают примерное время ${teacher() ? 'на все задания' : 'на несданные задания'}. Оранжевая — больше часа.</p>${due.map((t) => row(t)).join('') || empty('Все задания на эту дату закрыты или ещё не выданы.')}</section></div>`;
}

function tasksView() {
  const items = tasks().filter((t) => filter === 'Все' || label(t) === filter);
  return `<div class="titlebar"><h1>Задания</h1>${teacher() ? '<button class="btn" data-action="create">Выдать задание</button>' : ''}</div><p class="lead">7А класс</p><div class="filters" aria-label="Статус работы">${['Все', 'К сдаче', 'Просрочено', 'На проверке', 'Проверено'].map((k) => `<button data-filter="${k}" aria-pressed="${filter === k}">${k}</button>`).join('')}</div>${items.map((t) => row(t)).join('') || empty('Заданий с таким статусом пока нет.')}`;
}
function diaryView() {
  const pupils = [...data.students];
  for (const s of data.submissions)
    if (!pupils.some((p) => p.id === s.studentId)) pupils.push({ id: s.studentId, name: s.name });
  if (teacher() && !pupils.some((p) => p.id === studentId)) studentId = pupils[0]?.id || '';
  const student = teacher()
    ? '<label class="picker">Ученик<select id="pupil">' +
      pupils
        .map((p) => `<option value="${e(p.id)}" ${p.id === studentId ? 'selected' : ''}>${e(p.name)}</option>`)
        .join('') +
      '</select></label>'
    : e(data.me.name);
  if (teacher() && !pupils.length) return '<h1>Журнал</h1>' + empty('В классе пока нет учеников.');

  const graded = tasks()
    .filter((t) => sub(t.id)?.review)
    .sort((a, b) => sub(b.id).review.at.localeCompare(sub(a.id).review.at));
  const avg = graded.length
    ? (graded.reduce((acc, t) => acc + sub(t.id).review.grade, 0) / graded.length).toLocaleString('ru-RU', {
        maximumFractionDigits: 2,
      })
    : '—';
  return `<h1>${teacher() ? 'Журнал' : 'Дневник'}</h1><div class="lead">${student}</div><p class="summary">Средний балл за все работы &nbsp;<strong>${avg}</strong></p>${graded.map((t) => row(t, true)).join('') || empty('После проверки здесь появится первая оценка.')}`;
}
function render() {
  if (!data) return;
  if (!data.tasks) return waiting();
  document.body.classList.remove('gate');
  $('#manage').hidden = !admin();
  $('.class-label').textContent = '7А класс · ' + roles[data.me.role];
  $('.rail-note').textContent = data.me.name;
  if (page() === 'admin') {
    document.title = 'Участники · School System';
    $('#main').innerHTML = adminView();
    if (!$('nav').childElementCount) $('nav').innerHTML = '<a href="#day">К дневнику</a>';
    else $('nav [aria-current]')?.removeAttribute('aria-current');
    return;
  }

  const current = page();
  document.title = (teacher() && current === 'diary' ? 'Журнал' : tabs[current]) + ' · School System';
  $('nav').innerHTML = Object.entries(tabs)
    .map(
      ([k, v]) =>
        `<a href="#${k}" ${k === current ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${icons[k]}</svg><span>${teacher() && k === 'diary' ? 'Журнал' : v}</span></a>`,
    )
    .join('');
  $('#main').innerHTML = { day: dayView, tasks: tasksView, schedule: scheduleView, diary: diaryView }[current]();
}
function show(html) {
  $('#error').textContent = '';
  $('#inside').innerHTML = html;
  if (!$('#sheet').open) $('#sheet').showModal();
}
const opts = Object.keys(subjects)
  .map((s) => `<option>${s}</option>`)
  .join('');
function createForm(lesson = false, existing = null) {
  if (!teacher()) return;
  opened = null;
  show(
    `<p class="detail-meta">7А класс</p><h2 id="modal-title">${existing ? 'Изменить урок' : lesson ? 'Новый урок' : 'Новое задание'}</h2><form id="${lesson ? 'lesson-form' : 'task-form'}"><label>Предмет<select name="subject">${opts}</select></label>${lesson ? `<label>День недели<select name="day">${week.map((s, i) => `<option value="${i}" ${selectedDay === i ? 'selected' : ''}>${s}</option>`).join('')}</select></label><label>Начало<input required type="time" name="time"></label><label>Кабинет<input required maxlength="20" name="room"></label>` : `<label>Название<input required maxlength="120" name="title"></label><label>Что нужно сделать<textarea required maxlength="8000" name="body"></textarea></label><label>Примерное время на задание, мин<input name="minutes" type="number" min="1" max="360" required value="20"></label><label>Сдать до конца дня<input required type="date" name="due" value="${dateKey(1)}"></label>`}<button class="btn">${existing ? 'Сохранить урок' : lesson ? 'Добавить урок' : 'Выдать задание'}</button></form>`,
  );
  if (existing) {
    const form = $('#lesson-form');
    form.dataset.editId = existing.id;
    form.dataset.revision = existing.revision;
    form.insertAdjacentHTML(
      'beforeend',
      ' <button type="button" class="link danger" data-action="removeLesson">Удалить урок</button>',
    );
    for (const k of ['subject', 'day', 'room', 'time']) form.elements[k].value = existing[k];
  }
}
function taskDetail(id, editing = false, selected = '') {
  const group = answers(id);
  if (teacher())
    studentId =
      selected ||
      (page() === 'diary' && sub(id) ? studentId : (group.find((x) => !x.review) || group[0])?.studentId || '');
  const t = tasks().find((x) => x.id === id);
  if (!t) return;
  opened = id;
  edit = editing;
  const s = sub(id),
    r = s?.review,
    files = s?.files || [];
  const attachmentList = files
    .map(
      (f) =>
        `<button class="file" data-file="${e(f.id)}">Скачать · ${e(f.name)} (${Math.max(1, Math.round(f.size / 1024))} КБ)</button>`,
    )
    .join('');
  let content = `<p class="meta">${e(t.subject)} · 7А</p><h2 id="modal-title">${e(t.title)}</h2><p class="detail-meta">${label(t)} · до ${dateLabel(t.due)}, 23:59 · ≈ ${e(t.minutes || 20)} мин</p><p class="prose">${e(t.body)}</p>`;
  if (teacher() && group.length)
    content += `<label>Ответы · ${group.length}<select id="answer">${group.map((x) => `<option value="${e(x.studentId)}" ${x.studentId === studentId ? 'selected' : ''}>${e(x.name)} · ${x.review ? 'оценка ' + x.review.grade : 'на проверке'}</option>`).join('')}</select></label>`;
  if (s && !editing)
    content += `<h3>${teacher() ? 'Работа · ' + e(s.name) : 'Твоя работа'}</h3><small class="detail-meta">Сдано ${dateLabel(s.at, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</small><p class="prose">${e(s.text)}</p>${attachmentList}`;
  if (r)
    content += `<div class="feedback"><strong>Оценка · ${e(r.grade)}</strong><p class="prose">${e(r.comment)}</p><small>${e(r.name || 'Учитель')} · ${dateLabel(r.at)}</small></div>`;
  if (!teacher() && !r && (!s || editing))
    content += `<form id="send-form"><label>Твой ответ<textarea name="text" maxlength="8000" placeholder="Напиши решение или приложи файл">${e(s?.text || '')}</textarea></label><label>Прикрепить файлы<input name="attachments" type="file" multiple accept="image/jpeg,image/png,image/webp,image/heic,image/heif,video/mp4,video/webm,video/quicktime,audio/*"></label><p class="hint">Фото, видео или аудио. До 3 файлов, каждый до 15 МБ.${editing && files.length ? ' Новые файлы заменят предыдущие. Без выбора файлов сохранятся прежние.' : ''}</p><div class="actions"><button class="btn">${editing ? 'Сохранить ответ' : 'Сдать работу'}</button>${editing ? '<button type="button" class="link" data-action="cancel-edit">Отмена</button>' : ''}</div></form>`;
  if (!teacher() && s && !r && !editing)
    content +=
      '<div class="actions"><button class="btn secondary" data-action="edit">Изменить ответ</button><button class="link danger" data-action="withdraw">Отозвать работу</button></div>';
  if (teacher() && s && !r && s.studentId !== data.me.id)
    content +=
      '<form id="review-form"><label>Оценка<select name="grade" required><option value="">Выбери оценку</option><option>5</option><option>4</option><option>3</option><option>2</option></select></label><label>Комментарий ученику<textarea required maxlength="4000" name="comment"></textarea></label><button class="btn">Вернуть с оценкой</button></form>';
  if (teacher() && s && !r && s.studentId === data.me.id)
    content += empty('Проверить эту работу может другой учитель.');
  if (teacher() && !s) content += empty('Пока нет ответов.');
  if (teacher() && (admin() || t.authorId === data.me.id))
    content +=
      '<div class="actions"><button class="link danger" data-action="delete">Удалить задание</button></div>';
  show(content);
}
const bot =
  '<a href="https://t.me/school_system_diary_bot" target="_blank" rel="noopener noreferrer">@school_system_diary_bot</a>';
const codeForm = (
  pair,
) => `<p class="prose">Отправь команду <b>/${pair ? 'connect' : 'login'}</b> боту ${bot}. Код действует пять минут. Вводи только код из своего чата с ботом.</p>
  <form id="${pair ? 'pair' : 'login'}-form"><label>Код из Telegram<input name="code" required autocomplete="one-time-code" autocapitalize="characters" maxlength="12" minlength="12" spellcheck="false"></label><button class="btn">${pair ? 'Связать аккаунты' : 'Войти'}</button></form>`;
function gate(title, body) {
  document.body.classList.add('gate');
  document.title = title + ' · School System';
  $('nav').innerHTML = '';
  $('#manage').hidden = true;
  $('#main').innerHTML =
    `<section class="signin"><img width="58" height="58" alt="" src="icon.svg"><div class="brand">School System<span>.</span></div><h1>${title}</h1>${body}<p class="danger" id="gate-error" role="alert"></p></section>`;
}
async function welcome() {
  gate(
    'Вход в дневник',
    `<p class="lead">Расписание, задания и оценки</p>
    <div id="google">Загружаем вход через Google…</div>
    <button class="btn secondary" data-action="login">Войти через Telegram</button>
    <p class="hint">После первого входа администратор назначит тебе роль.</p>
    <button class="link" data-action="privacy">Какие данные сохраняются</button>`,
  );
  const target = $('#google');
  const fallback = () =>
    (target.innerHTML =
      '<p class="hint">Не удалось загрузить вход через Google. <button class="link" data-action="retry">Повторить</button></p>');
  try {
    const { googleClient } = await cloud.call('config');
    if (!googleClient) return fallback();
    if (!window.google?.accounts?.id)
      await new Promise((resolve, reject) => {
        const sdk = document.createElement('script');
        sdk.onload = resolve;
        sdk.onerror = reject;
        sdk.src = 'https://accounts.google.com/gsi/client';
        document.head.append(sdk);
        setTimeout(reject, 12000);
      });
    if (!target.isConnected) return;
    target.textContent = '';
    google.accounts.id.initialize({
      client_id: googleClient,
      auto_select: false,
      callback: (r) =>
        guarded(async () => {
          await cloud.login('google', { credential: r.credential });
          await start();
        }),
    });
    let lastWidth = 0;
    new ResizeObserver(() => {
      const width = Math.min(340, target.clientWidth);
      if (!width || lastWidth === width) return;
      lastWidth = width;
      target.replaceChildren();
      google.accounts.id.renderButton(target, {
        type: 'standard',
        size: 'large',
        theme: 'outline',
        text: 'signin_with',
        locale: 'ru',
        width,
      });
    }).observe(target);
  } catch {
    fallback();
  }
}
function waiting() {
  if (data.unlinked)
    return gate(
      'Первый вход',
      `<p class="lead">Если ты входишь через Google, открой настройки на сайте и свяжи аккаунты командой /connect.</p>
    <button class="btn" data-action="site">Открыть сайт</button><button class="btn secondary" data-action="refresh">Проверить привязку</button>
    <p class="hint">Или создай отдельный профиль Telegram для этого класса.</p><button class="link" data-action="join">Запросить роль через Telegram</button>`,
    );
  const blocked = data.me.role === 'blocked';
  gate(
    blocked ? 'Доступ закрыт' : 'Заявка отправлена',
    `<p class="lead">${e(data.me.name)} · 7А</p><p>${blocked ? 'Обратись к администратору класса.' : 'Администратор назначит тебе роль. Дневник откроется автоматически.'}</p>
    <button class="btn" data-action="refresh">Проверить доступ</button>${!insideTelegram ? '<button class="link" data-action="logout">Выйти</button>' : ''}`,
  );
}
function adminView() {
  const pending = data.members.filter((p) => p.role === 'pending').length;
  return `<div class="titlebar"><h1>Участники</h1><button class="btn secondary" data-action="refresh">Обновить</button></div>
    <p class="lead">7А класс · Всего ${data.members.length} · Ждут назначения ${pending}</p>
    <p class="hint">До выдачи роли сверь с участником почту или код профиля из настроек. Учителя видят ответы всего класса.</p>
    <div class="members">${data.members
      .map(
        (p) => `<div class="member"><div><strong>${e(p.name)}${p.id === data.me.id ? ' · Вы' : ''}</strong>
      <small>${e(p.email || 'Telegram')}${p.email && p.linked ? ' · Telegram' : ''} · ${e(p.id.slice(0, 8))}</small></div>
      ${p.owner || p.id === data.me.id ? '<span>Администратор</span>' : `<button class="btn secondary" data-person="${e(p.id)}">${roles[p.role]} ›</button>`}</div>`,
      )
      .join('')}</div>`;
}
function roleForm(p) {
  show(`<h2 id="modal-title">Роль участника</h2><p class="prose">${e(p.name)} · ${e(p.email || 'Telegram')}</p>
    <form id="role-form" data-id="${p.id}" data-previous="${p.role}"><label>Доступ к дневнику<select name="role">${Object.entries(
      roles,
    )
      .map(([k, v]) => `<option value="${k}" ${k === p.role ? 'selected' : ''}>${v}</option>`)
      .join('')}</select></label>
    <p class="hint">Администратор может проверять работы и менять права других участников. Закрытие доступа сохранит работы и оценки.</p>
    <div class="actions"><button class="btn">Сохранить роль</button></div></form>`);
}
let preview = null;
function settingsForm() {
  const me = data?.me;
  preview = appearance.value;
  show(`<h2 id="modal-title">Настройки</h2>${me ? `<p class="detail-meta">${e(me.name)} · ${roles[me.role]}</p>` : ''}
    <form id="settings-form">
      <fieldset><legend>Тема</legend><div class="modes">${Object.entries(appearance.modes)
        .map(
          ([k, v]) => `<label>
      <input type="radio" name="theme" value="${k}" ${k === preview.theme ? 'checked' : ''}><i class="mini ${k}"></i>${v}</label>`,
        )
        .join('')}</div></fieldset>
      <fieldset><legend>Цвет акцента</legend><div class="swatches">${Object.entries(appearance.palette)
        .map(
          ([k, v]) =>
            `<label title="${v[0]}"><input type="radio" aria-label="${v[0]}" name="accent" value="${k}" ${k === preview.accent ? 'checked' : ''}><i style="--swatch:${v[1]}"></i></label>`,
        )
        .join('')}</div></fieldset>
      <div class="actions"><button class="btn">Сохранить</button><button type="button" class="link" data-action="reset">Сбросить</button></div>
    </form>
    ${
      online && me
        ? `<div class="account"><p>${e(me.email || 'Telegram')} · ${e(me.id.slice(0, 8))}</p>
    ${me.source === 'google' && me.role !== 'blocked' ? `<button class="link" data-action="${me.linked ? 'unpair' : 'pair'}">${me.linked ? 'Отвязать Telegram' : 'Связать с Telegram'}</button>` : ''}
    ${!insideTelegram ? '<button class="link danger" data-action="logout">Выйти</button>' : ''}</div>`
        : ''
    }`);
}
function cancelPreview() {
  if (preview) {
    appearance.apply(preview);
    preview = null;
  }
}
$('#sheet').addEventListener('close', cancelPreview);
document.addEventListener('change', (ev) => {
  const b = ev.target;
  if (b.form?.id === 'settings-form') appearance.apply(Object.fromEntries(new FormData(b.form)));
  if (b.id === 'pupil') {
    studentId = b.value;
    render();
  }
  if (b.id === 'answer') taskDetail(opened, false, b.value);
});
function accept(next) {
  data = next;
  if (data.me && online) appearance.apply(data.me, true);
  $('#pair').hidden = !online || data.me?.source !== 'google' || data.me?.linked;
  $('#sync').textContent = !online
    ? 'Локальный пример'
    : insideTelegram
      ? 'Telegram · уведомления через /notify'
      : 'Синхронизировано';
  render();
}
async function loadDiary() {
  const d = await repository.open();
  if (!online) Object.assign(d, { me: { name: 'Маша Иванова', role: 'student', id: 'masha' }, students: [] });
  accept(d);
}
async function commit(action, payload, notice, files = []) {
  if (online) {
    await cloud.call(action, { payload: JSON.stringify(payload) }, files);
    $('#sheet').close();
    try {
      await loadDiary();
    } catch {
      notify('Сохранено. Обнови страницу для синхронизации.');
      return;
    }
  } else {
    const old = sub(opened);
    const add = files.map((blob) => ({ id: uid(), blob }));
    const metadata = add.length
      ? add.map(({ id, blob }) => ({ id, name: blob.name, size: blob.size, type: blob.type }))
      : old?.files || [];
    await localRepository.save(
      data.rev,
      (d) => {
        d.submissions = d.submissions.filter((s) => s.taskId !== opened);
        if (action === 'send')
          d.submissions.push({
            taskId: opened,
            studentId: 'masha',
            text: payload.text,
            files: metadata,
            at: new Date().toISOString(),
            review: null,
          });
      },
      add,
      add.length || action === 'withdraw' ? old?.files.map((f) => f.id) || [] : [],
    );
    $('#sheet').close();
    await loadDiary();
  }
  notify(notice);
}
async function handleSubmit(form) {
  const fd = new FormData(form),
    get = (k) => String(fd.get(k) || '').trim();
  if (form.id === 'login-form') {
    await cloud.login('login', { code: get('code') });
    $('#sheet').close();
    return start();
  }
  if (form.id === 'pair-form') {
    await cloud.call('pair', { code: get('code') });
    $('#sheet').close();
    await loadDiary();
    notify('Telegram подключён');
    return;
  }
  if (form.id === 'settings-form') {
    const p = { theme: get('theme'), accent: get('accent') };
    if (online && data?.me) {
      await cloud.call('settings', { payload: JSON.stringify(p) });
      Object.assign(data.me, p);
    }
    preview = null;
    appearance.apply(p, true);
    $('#sheet').close();
    notify('Оформление сохранено');
    return;
  }
  if (form.id === 'role-form' && admin()) {
    if (
      get('role') === 'admin' &&
      form.dataset.previous !== 'admin' &&
      !confirm('Дать участнику право управлять ролями всего класса?')
    )
      return;
    return commit(
      'role',
      { id: form.dataset.id, previous: form.dataset.previous, role: get('role') },
      'Роль сохранена',
    );
  }
  if (form.id === 'task-form' && teacher()) {
    if (!get('title') || !get('body')) throw Error('Заполни название и условие.');
    filter = 'Все';
    return commit(
      'task',
      {
        subject: get('subject'),
        title: get('title'),
        body: get('body'),
        due: get('due'),
        minutes: Number(get('minutes')),
      },
      'Задание выдано классу',
    );
  }
  if (form.id === 'lesson-form' && teacher()) {
    const lesson = {
      id: form.dataset.editId,
      revision: form.dataset.revision,
      day: Number(get('day')),
      time: get('time'),
      room: get('room'),
      subject: get('subject'),
    };
    if (!lesson.room) throw Error('Укажи кабинет.');
    if (data.lessons.some((l) => l.id !== lesson.id && l.day === lesson.day && l.time === lesson.time))
      throw Error('На это время уже назначен урок.');
    selectedDay = lesson.day;
    return commit('lesson', lesson, lesson.id ? 'Урок изменён' : 'Урок добавлен');
  }
  const taskId = opened,
    s = sub(taskId),
    revision = s?.revision;
  if (form.id === 'send-form' && !teacher() && !s?.review) {
    const files = [...form.elements.attachments.files],
      text = get('text');
    if (files.length > 3 || files.some((f) => f.size > 15 * 1024 * 1024))
      throw Error('Выбери до трёх файлов размером не больше 15 МБ каждый.');
    if (
      files.some(
        (f) =>
          !f.size ||
          !/^(image\/(jpeg|png|webp|heic|heif)|video\/(mp4|webm|quicktime)|audio\/[a-z0-9.+-]+)$/i.test(f.type),
      )
    )
      throw Error('Выбери непустой файл фото, видео или аудио поддерживаемого формата.');
    if (!text && !files.length && !s?.files.length) throw Error('Напиши ответ или прикрепи файл.');
    return commit('send', { taskId, revision, text }, 'Работа отправлена на проверку', files);
  }
  if (form.id === 'review-form' && teacher() && s && !s.review) {
    const grade = Number(get('grade')),
      comment = get('comment');
    if (![2, 3, 4, 5].includes(grade) || !comment) throw Error('Выбери оценку и напиши комментарий.');
    return commit(
      'review',
      { taskId, studentId: s.studentId, revision, grade, comment },
      'Оценка и комментарий в дневнике',
    );
  }
}
let refreshing = false;
async function guarded(fn) {
  if (busy) return;
  busy = true;
  $('#error').textContent = '';
  const dialog = $('#sheet');
  dialog.setAttribute('aria-busy', 'true');
  try {
    await fn();
  } catch (err) {
    if (err.status === 401 && data && !insideTelegram) {
      location.reload();
      return;
    }
    const msg = err.message || 'Попробуй ещё раз.';
    if (dialog.open) $('#error').textContent = msg;
    else if ($('#gate-error')) $('#gate-error').textContent = msg;
    else notify(msg);
    if ([403, 409].includes(err.status)) {
      try {
        await loadDiary();
      } catch {}
      dialog.querySelectorAll('form button,.danger').forEach((b) => (b.disabled = true));
    }
  } finally {
    busy = false;
    dialog.removeAttribute('aria-busy');
  }
}
document.addEventListener('submit', (ev) => {
  ev.preventDefault();
  guarded(() => handleSubmit(ev.target));
});
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('button');
  if (!b || busy) return;
  const { filter: nextFilter, day, task, action, file, person } = b.dataset;
  if (b.matches('.x')) return $('#sheet').close();
  if (b.id === 'settings') return settingsForm();
  if (action === 'retry') return location.reload();
  if (action === 'reset') {
    const form = $('#settings-form');
    form.elements.theme.value = 'system';
    form.elements.accent.value = 'blue';
    return appearance.apply({ theme: 'system', accent: 'blue' });
  }
  if (action === 'privacy')
    return show(
      `<h2 id="modal-title">Данные дневника</h2><p class="prose">При входе Google передаёт имя, адрес почты и идентификатор аккаунта. При входе через Telegram сохраняются имя и идентификатор для связи с ботом.</p><p class="prose">Профиль, настройки, задания, ответы, файлы и оценки хранятся в Supabase в Европе. Администратор видит список участников и назначает роли. Ответы видят их автор, учителя и администраторы.</p><p class="prose">Для апробации используй учебные примеры без личных документов. Запросить удаление данных можно у администратора класса.</p>`,
    );
  if (action === 'login') return show('<h2 id="modal-title">Вход через Telegram</h2>' + codeForm(false));
  if (action === 'logout') return guarded(() => cloud.logout());
  if (!data) return;
  if (action === 'site') {
    const url = 'https://dodster2033.github.io/school-system-demo/';
    if (window.Telegram?.WebApp) return Telegram.WebApp.openLink(url);
    return window.open(url, '_blank', 'noopener');
  }
  if (action === 'refresh')
    return guarded(async () => {
      await loadDiary();
      notify('Данные обновлены');
    });
  if (action === 'join')
    return guarded(async () => {
      await cloud.call('join');
      await loadDiary();
    });
  if (person && admin()) return roleForm(data.members.find((m) => m.id === person));
  if (nextFilter) {
    filter = nextFilter;
    render();
    return;
  }
  if (b.dataset.week) {
    weekShift += Number(b.dataset.week);
    render();
    return;
  }
  if (b.dataset.lesson && teacher())
    return createForm(
      true,
      data.lessons.find((l) => l.id === b.dataset.lesson),
    );
  if (day !== undefined) {
    selectedDay = Number(day);
    render();
    return;
  }
  if (task) return taskDetail(task);
  if (action === 'pair' && online && !insideTelegram) {
    cancelPreview();
    return show('<h2 id="modal-title">Связать с Telegram</h2>' + codeForm(true));
  }
  if (action === 'unpair' && confirm('Отвязать Telegram и завершить вход через него?')) {
    cancelPreview();
    return guarded(() => commit('unpair', {}, 'Telegram отключён'));
  }
  if (action === 'create' || action === 'lesson') return createForm(action === 'lesson');
  if (action === 'edit' || action === 'cancel-edit') return taskDetail(opened, action === 'edit');
  if (file)
    return guarded(async () => {
      const blob = await repository.readFile(file);
      if (!blob) throw Error('Вложение недоступно.');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = sub(opened).files.find((f) => f.id === file).name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    });
  if (action === 'removeLesson' && teacher() && confirm('Удалить урок из еженедельного расписания?')) {
    const { editId: id, revision } = $('#lesson-form').dataset;
    return guarded(() => commit(action, { id, revision }, 'Урок удалён'));
  }
  if (action === 'delete' && teacher() && confirm('Удалить задание вместе с ответами и оценками?'))
    return guarded(() => commit(action, { id: opened }, 'Задание удалено'));
  if (
    action === 'withdraw' &&
    !teacher() &&
    sub(opened) &&
    !sub(opened).review &&
    confirm('Отозвать ответ и удалить его вложения?')
  )
    return guarded(() => commit(action, { taskId: opened, revision: sub(opened).revision }, 'Ответ отозван'));
});
$('.skip').addEventListener('click', (ev) => {
  ev.preventDefault();
  $('#main').focus();
});
window.addEventListener('hashchange', () => {
  if (data) {
    $('#sheet').close();
    render();
    window.scrollTo(0, 0);
  }
});
async function syncDiary() {
  if (!online || refreshing || document.hidden || busy || !data) return;
  refreshing = true;
  const before = data;
  try {
    const next = await cloud.open();
    if (data !== before || busy) return;
    const changed = next.me?.role !== data.me?.role;
    if (changed) $('#sheet').close();
    if ((changed || !$('#sheet').open) && JSON.stringify(data) !== JSON.stringify(next)) accept(next);
    if ($('#sync').textContent === 'Нет связи с сервером') $('#sync').textContent = 'Синхронизировано';
  } catch (err) {
    if (err.status === 401) {
      $('#sheet').close();
      data = null;
      if (!insideTelegram) location.reload();
      else gate('Сеанс завершён', 'Открой дневник заново из меню бота.');
    } else $('#sync').textContent = 'Нет связи с сервером';
  } finally {
    refreshing = false;
  }
}
$('#sheet').addEventListener('cancel', (ev) => {
  if (busy) ev.preventDefault();
});
async function start() {
  if (online && !cloud.authenticated) return welcome();
  try {
    await loadDiary();
    if (online) {
      setInterval(syncDiary, 25000);
      document.addEventListener('visibilitychange', syncDiary);
      window.addEventListener('online', syncDiary);
      window.addEventListener('focus', syncDiary);
    }
  } catch (err) {
    if (online && !cloud.authenticated) return welcome();
    gate(
      'Дневник недоступен',
      `<p class="lead">${e(err.message)}</p><button class="btn" data-action="retry">Повторить</button>`,
    );
  }
}
initMiniApp().then(start);
