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
const todayIndex = () => (schoolNow().getDay() + 6) % 7;
let data,
  studentId = '',
  filter = 'Все',
  selectedDay = todayIndex(),
  messageTimer,
  opened = null,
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
const isStudent = () => data?.me?.role === 'student' && !!data.tasks;
const page = () =>
  admin() && !demoMode && location.hash === '#admin'
    ? 'admin'
    : Object.hasOwn(tabs, location.hash.slice(1))
      ? location.hash.slice(1)
      : 'day';
let subjectFilter = '',
  journalSubject = '',
  memberSearch = '',
  taskSearch = '';
const tasks = () => data.tasks;
const currentClass = () => data.classes.find((c) => c.name === data.classId);
const canTeach = (subject) => teacher() && currentClass().subjects.includes(subject);
const classLabel = () => e(data.classId) + ' класс';
const revise = (s) => s?.review && !(s.review.grade >= 50);
const needsWork = (s) => !s || revise(s);
const canEdit = (t) => admin() || t.authorId === data.me.id;
const options = (items, selected) =>
  items.map((s) => `<option value="${e(s)}" ${selected === s ? 'selected' : ''}>${e(s)}</option>`).join('');
const chooseSubject = (id, value) =>
  `<select id="${id}" aria-label="Предмет"><option value="">Все предметы</option>${options(currentClass().subjects, value)}</select>`;
const answers = (id) => data.submissions.filter((s) => s.taskId === id);
const sub = (id) => answers(id).find((s) => s.studentId === (teacher() ? studentId : data.me.id));
const label = (t) => {
  if (!teacher() || page() === 'diary') return statusOf(t, sub(t.id));
  const all = answers(t.id);
  if (all.some((s) => !s.review)) return 'На проверке';
  if (all.some(revise)) return 'На доработке';
  if (!all.length || data.students.some((p) => !all.some((s) => s.studentId === p.id))) return statusOf(t);
  return 'Проверено';
};
function notify(text) {
  $('.toast').textContent = text;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => ($('.toast').textContent = ''), 3500);
}
function row(t, grade = false) {
  const s = sub(t.id),
    status = label(t);
  const tone = {
    'К сдаче': 'open',
    Просрочено: 'late',
    'На проверке': 'pending',
    'На доработке': 'late',
    Проверено: 'done',
  }[status];
  return `<button class="row" data-task="${e(t.id)}"><span class="subject-icon" aria-hidden="true" style="--subject:${Object.hasOwn(subjects, t.subject) ? subjects[t.subject] : '#65687d'}">${e(t.subject.slice(0, 1))}</span><span class="row-body"><small>${e(t.subject)}${teacher() && !grade ? ' · сдали ' + data.students.filter((p) => answers(t.id).some((a) => a.studentId === p.id)).length + ' из ' + data.students.length : ''}</small><strong>${e(t.title)}</strong></span><span class="status" data-tone="${tone}">${grade ? `<b class="grade">${e(lastScore(s))}</b>` : `<span>${status}${teacher() && status === 'На проверке' ? ' · ' + answers(t.id).filter((x) => !x.review).length : ''}</span>`}<small>${grade ? dateLabel(s.scoredAt || s.review.at) : 'до ' + dateLabel(t.due)}</small></span></button>`;
}
const empty = (s) => `<p class="empty">${s}</p>`;
let weekShift = 0;
const selectedDate = (day) => dateKey(weekShift * 7 + day - todayIndex());
const dayLoad = (day) =>
  tasks()
    .filter((t) => t.due === selectedDate(day) && (teacher() || needsWork(sub(t.id))))
    .reduce((n, t) => n + (t.minutes || 20), 0);
function weekStrip() {
  const m = selectedDate(0),
    sun = selectedDate(6);
  const title =
    (m.slice(0, 7) === sun.slice(0, 7) ? Number(m.slice(-2)) : dateLabel(m)) + ' — ' + dateLabel(sun);
  return `<div class="week-title"><b>${title}</b><div><button data-week="-1" aria-label="Предыдущая неделя">‹</button><button data-week="1" aria-label="Следующая неделя">›</button></div></div>
    <div class="days">${week
      .map((name, i) => {
        const date = selectedDate(i),
          minutes = dayLoad(i);
        return `<button class="daybutton" data-day="${i}" aria-pressed="${i === selectedDay}" aria-label="${dateLabel(date)}, ДЗ ${minutes} мин" ${date === dateKey() ? 'aria-current="date"' : ''}><span>${name}</span><b>${Number(date.slice(-2))}</b><i class="${!minutes ? 'zero' : minutes > 60 ? 'heavy' : ''}" style="width:${minutes ? Math.min(31, 6 + minutes / 3) : 6}px"></i></button>`;
      })
      .join('')}</div>
    <div class="load-label">Задания на ${dateLabel(selectedDate(selectedDay))} <b>${dayLoad(selectedDay) ? '≈ ' + dayLoad(selectedDay) + ' мин' : 'нет заданий'}</b></div>`;
}
const classLessons = (day) =>
  data.lessons.filter((l) => l.day === day).sort((a, b) => a.time.localeCompare(b.time));
const timeMinutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const nowMinutes = () => schoolNow().getHours() * 60 + schoolNow().getMinutes();
function lessonList(day) {
  const items = classLessons(day);
  const today = selectedDate(day) === dateKey();
  const current = today ? items.find((l) => timeMinutes(l.time) + 45 > nowMinutes()) : null;
  return items.length
    ? items
        .map((l) => {
          const active = current === l,
            past = selectedDate(day) < dateKey() || (today && timeMinutes(l.time) + 45 <= nowMinutes());
          return `<div class="lesson ${active ? 'current' : past ? 'past' : ''}"><time>${e(l.time)}</time><i aria-hidden="true"></i><b>${e(l.subject)}${active ? '<em>' + (timeMinutes(l.time) > nowMinutes() ? 'Следующий урок' : 'Идёт урок') + '</em>' : ''}</b><small>каб. ${e(l.room)}</small>${canTeach(l.subject) && page() === 'schedule' ? `<button class="link" data-lesson="${e(l.id)}" aria-label="Изменить урок ${e(l.subject)} в ${e(l.time)}">Изменить</button>` : ''}</div>`;
        })
        .join('')
    : empty('В этот день уроков нет.');
}
function setupGuide() {
  if (!teacher() || (data.tasks.length && data.lessons.length && data.students.length)) return '';
  const actions = [];
  if (admin() && !data.students.length) actions.push('<a href="#admin">Назначить участников</a>');
  if (!data.lessons.length) actions.push('<button class="link" data-action="lesson">Добавить урок</button>');

  return actions.length
    ? `<section class="setup"><h2>Начало работы · ${e(data.classId)}</h2><p class="hint">${admin() ? 'Ученики и учителя входят на сайте или через бота. Назначь им класс и предметы в разделе «Участники».' : 'Доступные предметы · ' + e(currentClass().subjects.join(', '))}</p><div class="actions">${actions.join('')}</div></section>`
    : '';
}
function dayView() {
  const open = tasks().filter((t) => needsWork(sub(t.id))),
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
  const agenda = `<section class="schedule-panel"><div class="sectionhead"><h2>Шаблон недели</h2><a href="#schedule">Подробнее</a></div>${weekStrip()}<h3>Уроки · ${prettyDate(date)}</h3>${lessonList(selectedDay)}</section>`;
  const due = tasks().filter((t) => t.due === date && (teacher() || needsWork(sub(t.id))));
  const others = list.filter((t) => teacher() || t.due !== date);
  const homework = `<section class="homework">
    <div class="sectionhead"><h2>${teacher() ? 'На проверке' : 'Задания'}</h2><a href="#tasks">Все задания</a></div>
    ${!teacher() && due.length ? `<h3>К сроку · ${prettyDate(date)}</h3>${due.map((t) => row(t)).join('')}` : ''}
    ${!teacher() && others.length ? `<h3>${due.length ? 'Остальные задания' : 'Ближайшие сроки'}</h3>` : ''}
    ${others
      .slice(0, 5)
      .map((t) => row(t))
      .join(
        '',
      )}${!list.length ? empty(teacher() ? 'Нет работ на проверке.' : tasks().length ? 'Все задания сданы.' : 'Новых заданий пока нет.') : ''}
    ${teacher() ? '<button class="btn issue" data-action="create">Выдать задание</button>' : ''}
    ${
      !teacher() && pending.length
        ? `<h3>На проверке</h3>${pending
            .slice(0, 2)
            .map((t) => row(t))
            .join('')}`
        : ''
    }</section>`;
  return `<h1>${heading}</h1><p class="lead date-lead">${dateLabel(dateKey(), { weekday: 'long', day: 'numeric', month: 'long' })} · ${e(data.me.name)} · ${e(data.classId)}</p>${setupGuide()}<div class="columns">${firstSchedule ? agenda + homework : homework + agenda}</div>`;
}
function scheduleView() {
  const due = tasks().filter((t) => t.due === selectedDate(selectedDay) && (teacher() || needsWork(sub(t.id))));
  return `<div class="titlebar"><h1>Расписание</h1>${teacher() ? '<button class="btn" data-action="lesson">Добавить урок</button>' : ''}</div><p class="lead">${classLabel()} · шаблон недели. Ученик может скопировать его в личное расписание</p>
  <div class="columns"><section class="schedule-panel">${weekStrip()}<h3>Уроки · ${prettyDate(selectedDate(selectedDay))}</h3>${lessonList(selectedDay)}</section>
  <section class="homework"><h2>Задания на ${dateLabel(selectedDate(selectedDay))}</h2>${due.map((t) => row(t)).join('') || empty('Заданий на этот день нет.')}</section></div>`;
}

function tasksView() {
  const statuses = ['Все', 'К сдаче', 'Просрочено', 'На проверке', 'На доработке', 'Проверено'];
  const items = tasks().filter(
    (t) => (!subjectFilter || t.subject === subjectFilter) && (filter === 'Все' || label(t) === filter),
  );
  return `<div class="titlebar"><h1>Задания</h1>${teacher() ? '<button class="btn" data-action="create">Выдать задание</button>' : ''}</div>
    <div class="tools">${chooseSubject('subject-filter', subjectFilter)}<input type="search" aria-label="Поиск заданий" id="task-search" placeholder="Поиск по названию или условию" value="${e(taskSearch)}"></div>
    <div class="filters" aria-label="Статус работы">${statuses.map((k) => `<button data-filter="${k}" aria-pressed="${filter === k}">${k}</button>`).join('')}</div>
    <div id="task-rows">${items.map((t) => row(t)).join('')}</div><p id="no-tasks" class="empty" hidden>Подходящих заданий пока нет.</p>`;
}
function searchRows() {
  const matches = (text, query) => text.toLocaleLowerCase('ru').includes(query.trim().toLocaleLowerCase('ru'));
  if ($('#task-rows')) {
    const byId = new Map(tasks().map((t) => [t.id, t]));
    for (const b of document.querySelectorAll('#task-rows .row')) {
      const t = byId.get(b.dataset.task);
      b.hidden = !matches([t.title, t.body, t.subject].join(' '), taskSearch);
    }
    $('#no-tasks').hidden = !!$('#task-rows .row:not([hidden])');
  }
  if ($('#member-search')) {
    for (const item of document.querySelectorAll('.member'))
      item.hidden = !matches(item.textContent, memberSearch);
    $('#no-members').hidden = !!$('.member:not([hidden])');
  }
}
function diaryView() {
  const pupils = [...data.students];
  for (const s of [...data.submissions, ...data.marks])
    if (!pupils.some((p) => p.id === s.studentId)) pupils.push({ id: s.studentId, name: s.name });
  if (teacher() && !pupils.some((p) => p.id === studentId)) studentId = pupils[0]?.id || '';
  if (teacher() && !pupils.length) return '<h1>Журнал</h1>' + empty('В классе пока нет учеников.');
  const pupil = teacher()
    ? `<label>Ученик<select id="pupil">${pupils.map((p) => `<option value="${e(p.id)}" ${p.id === studentId ? 'selected' : ''}>${e(p.name)}</option>`).join('')}</select></label>`
    : e(data.me.name);
  const entries = tasks()
    .filter((t) => lastScore(sub(t.id)) != null)
    .map((t) => ({
      subject: t.subject,
      grade: lastScore(sub(t.id)),
      at: sub(t.id).scoredAt || sub(t.id).review.at,
      html: row(t, true),
    }));
  for (const g of data.marks.filter((g) => g.studentId === (teacher() ? studentId : data.me.id))) {
    entries.push({
      subject: g.subject,
      grade: g.grade, legacy: g.legacy,
      at: g.day,
      html: `<button class="row" data-mark="${e(g.id)}"><span class="row-body"><small>${e(g.subject)} · На уроке</small><strong>${e(g.title)}</strong></span><span class="status"><b class="grade">${g.legacy ? g.grade + '/5' : g.grade ?? 'Н'}</b><small>${dateLabel(g.day)}</small></span></button>`,
    });
  }
  const visible = entries
    .filter((item) => !journalSubject || item.subject === journalSubject)
    .sort((a, b) => b.at.localeCompare(a.at));
  const avg = meanScore(visible);
  return `<div class="titlebar"><h1>${teacher() ? 'Журнал' : 'Дневник'}</h1>${teacher() && data.students.some((p) => p.id === studentId) ? '<button class="btn" data-action="newMark">Поставить оценку</button>' : ''}</div>
    <div class="tools">${pupil}<label>Предмет${chooseSubject('journal-subject', journalSubject)}</label></div>
    <p class="summary">Средний балл &nbsp;<strong>${avg}</strong> · Оценок ${visible.filter(counted).length}</p>
    ${admin() ? meetingPanel() : ''}${dotsPanel(studentId)}
    ${visible.map((v) => v.html).join('') || empty('По выбранным предметам ещё нет оценок.')}`;
}
function render() {
  if (!data) return;
  if (!data.tasks) return waiting();
  document.body.classList.remove('gate');
  document.body.classList.toggle('student', isStudent());
  $('#manage').hidden = !admin() || demoMode;
  $('.class-label').textContent = data.classId + ' класс · ' + roles[data.me.role];
  $('.rail-note').textContent = data.me.name;
  $('#classbar').hidden = !teacher();
  $('#classbar').innerHTML = teacher()
    ? `<label>Класс<select id="class-switch">${options(
        data.classes.map((c) => c.name),
        data.classId,
      )}</select></label><span>${admin() ? 'Все предметы' : e(currentClass().subjects.join(' · '))}</span>${admin() && !demoMode ? '<button class="link" data-action="newClass">Добавить класс</button>' : ''}`
    : '';
  const current = page();
  if (isStudent()) return student.render(current);
  document.title =
    current === 'admin'
      ? 'Участники · School System'
      : (teacher() && current === 'diary' ? 'Журнал' : tabs[current]) + ' · School System';
  $('nav').innerHTML = Object.entries(tabs)
    .map(
      ([k, v]) =>
        `<a href="#${k}" ${k === current ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${icons[k]}</svg><span>${teacher() && k === 'diary' ? 'Журнал' : v}</span></a>`,
    )
    .join('');
  $('#main').innerHTML = {
    admin: adminView,
    day: dayView,
    tasks: tasksView,
    schedule: scheduleView,
    diary: diaryView,
  }[current]();
  searchRows();
}
function show(html) {
  $('#error').textContent = '';
  clearMedia();
  $('#inside').innerHTML = html;
  if (!$('#sheet').open) $('#sheet').showModal();
  $('#sheet').scrollTop = 0;
}
const gradeSelect = (value, allowRedo = false) =>
  `<label>Результат<select name="result">
    <option value="score">Баллы</option>
    <option value="none" ${value === null ? 'selected' : ''}>${allowRedo ? 'Вернуть без новой оценки' : 'Пропуск работы'}</option>
  </select></label>
  <label class="score-field" ${value === null ? 'hidden' : ''}>Баллы из 100
    <input type="number" name="grade" min="0" max="100" step="1" inputmode="numeric" value="${e(value)}" required ${value === null ? 'disabled' : ''}></label>
  <p class="hint">0–49 → 2 · 50–65 → 3 · 66–84 → 4 · 85–100 → 5</p>`;
document.addEventListener('change', ({target}) => {
  if (target.name !== 'result') return;
  const input = target.form.elements.grade;
  input.disabled = input.closest('label').hidden = target.value !== 'score';
});
function markForm(g = null) {
  const pupil = g?.name || data.students.find((p) => p.id === studentId)?.name;
  const info = `<p class="meta">${classLabel()} · ${e(pupil)}</p>`;
  if (g && (!teacher() || !canEdit(g)))
    return show(
      info +
        `<h2 id="modal-title">${e(g.title)}</h2><p class="detail-meta">${e(g.subject)} · ${dateLabel(g.day)}</p><div class="feedback"><strong>${scoreLabel(g.grade, g.legacy)}</strong><p class="prose">${e(g.comment)}</p><small>${e(g.authorName)}</small></div>`,
    );
  show(
    info +
      `<h2 id="modal-title">${g ? 'Изменить оценку' : 'Оценка за урок'}</h2><form id="mark-form" data-id="${e(g?.id)}">
 <label>Предмет<select name="subject">${options(g ? [g.subject] : currentClass().subjects, g?.subject || journalSubject)}</select></label>
 <label>Дата урока<input type="date" name="day" required value="${e(g?.day || dateKey())}"></label>
 <label>За что оценка<input name="title" maxlength="120" required placeholder="Например, устный ответ" value="${e(g?.title)}"></label>
 ${g?.legacy ? `<p class="hint">Прежняя оценка · ${g.grade} из 5. При сохранении её заменит новый результат.</p>` : ''}${gradeSelect(g?.legacy ? undefined : g?.grade)}<label>Комментарий<textarea name="comment" maxlength="4000">${e(g?.comment)}</textarea></label>
 <div class="actions"><button class="btn">Сохранить оценку</button>${g ? '<button class="link danger" type="button" data-action="removeMark">Удалить оценку</button>' : ''}</div></form>`,
  );
}
function attachmentFields(previous = []) {
  return `<label>Прикрепить файлы<input name="attachments" type="file" multiple accept="application/pdf,image/jpeg,image/png,image/webp,image/heic,image/heif,video/mp4,video/webm,video/quicktime,audio/*"></label>
 <p class="hint">PDF, фото, видео или аудио. До трёх файлов по 15 МБ.</p>
 ${previous.length ? `<p class="hint">Новые файлы заменят прежние. Сейчас прикреплены ${previous.map((f) => e(f.name)).join(', ')}.</p><label class="check"><input name="clearFiles" type="checkbox">Убрать прежние файлы</label>` : ''}`;
}
const mediaURLs = new Set();
function clearMedia() {
  for (const url of mediaURLs) URL.revokeObjectURL(url);
  mediaURLs.clear();
}
$('#sheet').addEventListener('close', clearMedia);
const fileButtons = (files) =>
  files
    .map(
      (f) =>
        `<button class="file" type="button" data-file="${e(f.id)}">Скачать · ${e(f.name)} (${Math.max(1, Math.round(f.size / 1024))} КБ)</button>${/^(image|audio|video)\//.test(f.type) ? `<button type="button" class="link preview" data-preview="${e(f.id)}">Посмотреть в дневнике</button>` : ''}`,
    )
    .join('');
function createForm(lesson = false, existing = null) {
  if (!teacher()) return;
  const allowed = currentClass().subjects;
  const heading = lesson
    ? existing
      ? 'Изменить урок'
      : 'Новый урок'
    : existing
      ? 'Изменить задание'
      : 'Новое задание';
  show(`<p class="detail-meta">${classLabel()}</p><h2 id="modal-title">${heading}</h2>
  <form id="${lesson ? 'lesson' : 'task'}-form">
    <label>Предмет<select name="subject">${options(existing && !lesson ? [existing.subject] : allowed, existing?.subject || subjectFilter)}</select></label>
    ${
      lesson
        ? `<label>День недели<select name="day">${week.map((s, i) => `<option value="${i}" ${selectedDay === i ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
    <label>Начало<input required type="time" name="time"></label><label>Кабинет<input required maxlength="20" name="room"></label>`
        : `<label>Название<input required maxlength="120" name="title"></label><label>Что нужно сделать<textarea required maxlength="8000" name="body"></textarea></label>
    <label>Примерное время на задание, мин<input name="minutes" type="number" min="1" max="360" required value="20"></label>
    <label>Сдать до конца дня по Москве<input required type="date" name="due" value="${dateKey(1)}"></label>${attachmentFields(existing?.files)}`
    }
    <div class="actions"><button class="btn">${existing ? 'Сохранить изменения' : lesson ? 'Добавить урок' : 'Выдать задание'}</button>
    ${existing && lesson ? '<button type="button" class="link danger" data-action="removeLesson">Удалить урок</button>' : ''}</div></form>`);
  if (existing) {
    const form = $('#inside form');
    form.dataset.editId = existing.id;
    form.dataset.revision = existing.revision;
    for (const k of lesson ? ['day', 'room', 'time'] : ['title', 'body', 'minutes', 'due'])
      form.elements[k].value = existing[k];
  }
}
function taskDetail(id, editing = false, selected = '') {
  const t = tasks().find((x) => x.id === id);
  if (!t) return;
  const group = answers(id);
  if (teacher())
    studentId =
      selected ||
      (page() === 'diary' && sub(id) ? studentId : (group.find((x) => !x.review) || group[0])?.studentId || '');
  opened = id;
  const s = sub(id),
    r = s?.review;
  let content = `<p class="meta">${e(t.subject)} · ${e(data.classId)} · ${e(t.authorName)}</p>
    <h2 id="modal-title">${e(t.title)}</h2><p class="detail-meta">${label(t)} · до ${dateLabel(t.due)}, 23:59 мск · ≈ ${t.minutes} мин</p>
    <p class="prose">${e(t.body)}</p>${fileButtons(t.files)}`;
  if (teacher()) {
    const missing = data.students.filter((p) => !group.some((x) => x.studentId === p.id));
    content += `<p class="hint">Сдали ${data.students.length - missing.length} из ${data.students.length} · На проверке ${group.filter((x) => !x.review).length}</p>`;
    if (missing.length)
      content += `<details><summary>Ещё не сдали · ${missing.length}</summary><p class="prose">${missing.map((p) => e(p.name)).join(', ')}</p></details>`;
    if (group.length)
      content += `<label>Ответы · ${group.length}<select id="answer">${group.map((x) => `<option value="${e(x.studentId)}" ${x.studentId === studentId ? 'selected' : ''}>${e(x.name)} · ${x.review?.grade != null ? scoreLabel(x.review.grade) : statusOf(t, x).toLowerCase()}</option>`).join('')}</select></label>`;
  }
  if (s && !editing)
    content += `<h3>${teacher() ? 'Работа · ' + e(s.name) : 'Твоя работа'}</h3>
    <small class="detail-meta">Сдано ${dateLabel(s.at, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</small><p class="prose">${e(s.text)}</p>${fileButtons(s.files)}`;
  if (r)
    content += `<div class="feedback"><strong>${r.grade != null ? scoreLabel(r.grade) : 'На доработке'}</strong><p class="prose">${e(r.comment)}</p><small>${e(r.name)} · ${dateLabel(r.at)}</small></div>`;
  if (s && hasDot(t,s))
    content += `<p class="hint">Точка · ${!r ? 'На проверке.' : 'Нужна пересдача.'} Для зачёта нужно минимум 50 баллов.</p>`;
  if (!teacher() && needsWork(s) && !s && t.due < dateKey())
    content += '<p class="hint">Точка · Срок прошёл. Работу ещё можно сдать.</p>';
  if (!teacher() && (!r || revise(s)) && (!s || editing)) {
    content += `<form id="send-form"><label>Твой ответ<textarea name="text" maxlength="8000" placeholder="Напиши решение или приложи файл">${e(s?.text)}</textarea></label>
    ${attachmentFields(s?.files)}<div class="actions"><button class="btn">${r ? 'Сдать повторно' : editing ? 'Сохранить ответ' : 'Сдать работу'}</button>
    ${editing ? '<button type="button" class="link" data-action="cancel-edit">Отмена</button>' : ''}</div></form>`;
  } else if (!teacher() && s && (!r || revise(s)))
    content += `<div class="actions"><button class="btn secondary" data-action="edit">${r ? 'Доработать ответ' : 'Изменить ответ'}</button>${!r && lastScore(s) == null ? '<button class="link danger" data-action="withdraw">Отозвать работу</button>' : ''}</div>`;
  if (teacher() && s && s.studentId !== data.me.id) {
    if (r && !editing) content += '<button class="link" data-action="edit">Изменить проверку</button>';
    else
      content += `<form id="review-form">${gradeSelect(r?.grade, true)}<label>Комментарий ученику<textarea required maxlength="4000" name="comment">${e(r?.comment)}</textarea></label><button class="btn">Отправить результат</button></form>`;
  }
  if (teacher() && !s) content += empty('Пока нет ответов.');
  if (teacher() && canEdit(t))
    content +=
      '<div class="actions"><button class="link" data-action="editTask">Изменить задание</button><button class="link danger" data-action="delete">Удалить задание</button></div>';
  show(content);
}
const bot =
  '<a href="https://t.me/school_system_diary_bot" target="_blank" rel="noopener noreferrer">@school_system_diary_bot</a>';
const codeForm = (
  pair,
) => `<p class="prose">Отправь команду <b>/${pair ? 'connect' : 'login'}</b> боту ${bot}. Код действует пять минут. Вводи только код из своего чата с ботом.</p>
  <form id="${pair ? 'pair' : 'login'}-form"><label>Код из Telegram<input name="code" required autocomplete="one-time-code" autocapitalize="characters" maxlength="12" minlength="12" spellcheck="false"></label><button class="btn">${pair ? 'Связать аккаунты' : 'Войти'}</button></form>`;
function gate(title, body) {
  document.body.classList.remove('student');
  document.body.classList.add('gate');
  document.title = title + ' · School System';
  $('nav').innerHTML = '';
  $('#manage').hidden = true;
  $('#classbar').hidden = true;
  $('#classbar').replaceChildren();
  $('#main').innerHTML =
    `<section class="signin"><img width="58" height="58" alt="" src="icon.svg"><div class="brand">School System<span>.</span></div><h1>${title}</h1>${body}<p class="danger" id="gate-error" role="alert"></p>
    ${demoMode ? '' : '<button type="button" class="demo-entry" data-action="demo">Посмотреть демо-класс <span aria-hidden="true">↗</span></button>'}</section>`;
}
async function welcome() {
  gate(
    'Вход в дневник',
    `<p class="lead">Расписание, задания и оценки</p>
    <div id="google">Загружаем вход через Google…</div>
    <button class="btn secondary" data-action="login">Войти через Telegram</button>
    <p class="hint">При первом входе выбери роль. Администратор подтвердит доступ.</p>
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
let changingRequest = false;
function waiting() {
  const choice = data.me?.requestedRole;
  const logout = insideTelegram ? '' : '<button class="link" data-action="logout">Выйти</button>';
  if (data.unlinked || (data.me.role === 'pending' && (!choice || changingRequest)))
    return gate(
      'Выбери роль',
      `
      <p class="lead">Администратор проверит заявку и откроет доступ.</p>
      <div class="role-options">${['student', 'teacher']
        .map(
          (role, i) => `
        <button class="role-choice" data-request="${role}">
          <svg viewBox="0 0 24 24" aria-hidden="true">${i ? '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21l2-4m6 4-2-4M7 9h10M7 12h5"/>' : '<path d="M2 9l10-5 10 5-10 5zM6 11v5q6 5 12 0v-5M22 9v7"/>'}</svg>
          ${roles[role]}<span aria-hidden="true">›</span>
        </button>`,
        )
        .join('')}</div>
      ${data.unlinked ? '<details class="already"><summary>Уже входишь через Google?</summary><p class="hint">Свяжи аккаунты в настройках сайта командой /connect, чтобы сохранить свой дневник.</p><button class="link" data-action="site">Открыть сайт</button> <button class="link" data-action="refresh">Проверить</button></details>' : logout}
      ${choice ? '<button class="link" data-action="changeRequest">Отмена</button>' : ''}`,
    );
  const blocked = data.me.role === 'blocked';
  gate(
    blocked ? 'Доступ закрыт' : 'Заявка отправлена',
    `${
      blocked
        ? '<p class="lead">Обратись к администратору школы.</p>'
        : `<p class="request-status"><strong>${e(roles[choice])}</strong> · Ожидает подтверждения</p>
      <p>Когда администратор подтвердит заявку, дневник откроется автоматически.</p>`
    }
    <p class="hint">${e(data.me.name)} · код профиля ${e(data.me.id.slice(0, 8))}</p>
    <button class="btn" data-action="refresh">Проверить доступ</button>${blocked ? '' : '<button class="link" data-action="changeRequest">Изменить роль в заявке</button>'}${logout}`,
  );
}
function identity(p) {
  return [p.name, p.telegramName !== p.name && p.telegramName, p.email, 'Код ' + p.id.slice(0, 8)]
    .filter(Boolean)
    .map(e)
    .join(' · ');
}
function adminView() {
  const pending = data.members.filter((p) => p.role === 'pending' && p.requestedRole).length;
  return `<div class="titlebar"><h1>Участники</h1><button class="btn secondary" data-action="refresh">Обновить</button></div>
 <p class="lead">Всего ${data.members.length} · Заявок на рассмотрении ${pending}</p>${meetingPanel()}
 <section class="setup"><div class="sectionhead"><h2>${classLabel()}</h2><button class="link" data-action="editClass">Изменить предметы</button></div>
 <p>${e(currentClass().subjects.join(' · '))}</p><p class="hint">Учеников в классе · ${data.students.length}</p></section>
 <h2>Все классы</h2><p class="hint">Отправь участникам <a href="https://dodster2033.github.io/school-system-demo/">ссылку на дневник</a> или адрес бота ${bot}. После входа сверь почту или код профиля и назначь доступ.</p>
 <div class="tools"><input type="search" aria-label="Поиск участников" placeholder="Имя, @username, почта, код или класс" id="member-search" value="${e(memberSearch)}"></div>
 <div class="members">${data.members
   .map(
     (p) => `<div class="member"><div><strong>${e(p.name)}${p.id === data.me.id ? ' · Вы' : ''}</strong>
 <small>${[p.telegramName !== p.name && p.telegramName, p.email, p.id.slice(0, 8)].filter(Boolean).map(e).join(' · ')}</small>
 ${p.role === 'pending' ? `<small class="role-request">${p.requestedRole ? 'Заявка · ' + e(roles[p.requestedRole]) : 'Роль ещё не выбрана'}</small>` : ''}
 ${p.access.map((a) => `<small>${e(a.name)} ${e(a.subjects.join(', '))}</small>`).join('')}</div>
 ${p.owner || p.id === data.me.id ? '<span>Администратор</span>' : `<button class="btn secondary" data-person="${e(p.id)}">${p.requestedRole ? 'Рассмотреть' : roles[p.role]} ›</button>`}</div>`,
   )
   .join('')}</div>
 <p id="no-members" class="empty" hidden>Никого не нашли.</p>`;
}
function classForm(existing) {
  show(`<h2 id="modal-title">${existing ? 'Предметы · ' + e(data.classId) : 'Новый класс'}</h2><form id="class-form" data-edit="${existing}">
 ${existing ? '' : '<label>Класс<select required name="name"><option value="">Выбери класс</option>' + options(Array.from({ length: 11 }, (_, i) => String(i + 1)).filter((n) => !data.classes.some((c) => c.name === n))) + '</select></label>'}
 <label>Предметы, по одному на строке<textarea name="subjects" required rows="9">${e(currentClass().subjects.join('\n'))}</textarea></label>
 <p class="hint">Используй буквы, цифры, пробелы, точку, скобки и дефис. Нельзя убрать предмет, если по нему есть записи или назначен учитель.</p>
 <button class="btn">${existing ? 'Сохранить предметы' : 'Создать класс'}</button></form>`);
}
function renderAccess() {
  const role = $('#role-form').elements.role.value;
  $('#student-access').hidden = role !== 'student';
  $('#teacher-access').hidden = role !== 'teacher';
  $('#student-access select').required = role === 'student';
}
function roleForm(p) {
  const requested = p.role === 'pending' && p.requestedRole;
  show(`<h2 id="modal-title">${requested ? 'Заявка · ' + e(roles[requested]) : 'Роль участника'}</h2><p class="prose">${identity(p)}</p>
 <form id="role-form" data-id="${p.id}" data-previous="${p.role}">
 <label>Доступ к дневнику<select name="role">${Object.entries(roles)
   .map(([k, v]) => `<option value="${k}" ${k === (requested || p.role) ? 'selected' : ''}>${v}</option>`)
   .join('')}</select></label>
 <label id="student-access">Класс ученика<select name="className"><option value="">Выбери класс</option>${options(
   data.classes.map((c) => c.name),
   p.role === 'student' ? p.access[0]?.name : '',
 )}</select></label>
 <div id="teacher-access"><p class="hint">Отметь предметы отдельно для каждого класса. Учитель видит шаблоны расписания своих классов и только работы по отмеченным предметам.</p>
 ${data.classes
   .map((c, i) => {
     const assigned = p.access.find((a) => a.name === c.name)?.subjects || [];
     return `<details ${assigned.length || data.classId === c.name ? 'open' : ''}><summary>${e(c.name)} класс</summary>
   <div class="checks">${c.subjects.map((s) => `<label class="check"><input type="checkbox" name="group${i}" value="${e(s)}" ${assigned.includes(s) ? 'checked' : ''}>${e(s)}</label>`).join('')}</div></details>`;
   })
   .join('')}</div>
 <p class="hint">Администратор управляет всеми классами и правами. При закрытии доступа работы и оценки сохраняются.</p>
 <button class="btn">${requested ? 'Подтвердить решение' : 'Сохранить роль'}</button></form>`);
  renderAccess();
}
let preview = null;
const noticeLabels = {
  tasks: 'Новые и изменённые задания',
  lessons: 'Изменения шаблона расписания',
  grades: 'Оценки и комментарии',
  deadlines: 'Напоминание о сдаче в 17:00',
  debts: 'Точки и пропущенные работы',
};
function noticeForm() {
  cancelPreview();
  const p = data.me.notices;
  const toggle = (name, label) => `<label class="notice-row"><span>${label}</span>
    <input type="checkbox" role="switch" name="${name}" ${p[name] ? 'checked' : ''}></label>`;
  const linked = data.me.linked || demoMode;
  show(`<h2 id="modal-title">Уведомления</h2>
    <p class="hint">${
      demoMode
        ? 'В демо сообщения не отправляются.'
        : !linked
          ? 'Свяжи профиль с Telegram в настройках, чтобы получать сообщения.'
          : !insideTelegram && !p.enabled
            ? 'Для первого подключения отправь /notify боту ' + bot + '.'
            : 'Сообщения от бота в Telegram'
    }</p>
    <form id="notices-form">
      <fieldset ${linked ? '' : 'disabled'}>${toggle('enabled', 'Получать в Telegram')}</fieldset>
      <fieldset><legend>События</legend>${Object.entries(noticeLabels)
        .map(([k, v]) => toggle(k, v))
        .join('')}</fieldset>
      <fieldset>${toggle('quiet', 'Не беспокоить')}
        <div id="quiet-time" ${p.quiet ? '' : 'hidden'}>
          <div class="quiet-clock">${['from', 'to'].map((k, i) => `<label>${i ? 'До' : 'С'}<input type="time" required name="${k}" value="${e(p[k])}"></label>`).join('')}</div>
          <p class="hint">Указано московское время. После паузы бот пришлёт сводку изменений.</p>
        </div>
      </fieldset>
      <div class="actions"><button class="btn">Сохранить</button><button type="button" class="link" data-action="backSettings">Назад</button></div>
    </form>`);
}
function settingsForm() {
  const me = data?.me;
  preview = appearance.value;
  show(`<h2 id="modal-title">Настройки</h2>${me ? `<p class="detail-meta">${e(me.name)} · ${roles[me.role]}${isStudent() ? ' · ' + classLabel() : ''}</p>` : ''}
    ${isStudent() && me.notices ? `<button class="settings-item" data-action="notices">Уведомления <small>${me.notices.enabled ? 'Вкл.' : 'Выкл.'} ›</small></button>` : ''}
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
    }
    ${online ? '<button class="settings-item" data-action="demo">Открыть демо-класс <small>8 учеников · 8 учителей · администратор ›</small></button>' : ''}
    ${demoMode ? '<button class="settings-item" data-action="leaveDemo">Выйти из демо-класса <small>›</small></button>' : ''}`);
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
  if (b.form?.id === 'notices-form' && b.name === 'quiet') $('#quiet-time').hidden = !b.checked;
  if (b.id === 'demo-profile' && demoMode) {
    if (busy) {
      b.value = data.me.id;
      return;
    }
    cloud.switchProfile(b.value);
    weekShift = 0;
    selectedDay = todayIndex();
    return guarded(() => loadDiary());
  }
  if (b.id === 'class-switch') {
    const next = b.value;
    b.value = data.classId;
    if (!busy) guarded(() => loadDiary(next));
    return;
  }
  if (b.id === 'subject-filter') {
    subjectFilter = b.value;
    render();
  }
  if (b.id === 'journal-subject') {
    journalSubject = b.value;
    render();
  }
  if (b.form?.id === 'role-form' && b.name === 'role') renderAccess();
  if (b.form?.id === 'settings-form') appearance.apply(Object.fromEntries(new FormData(b.form)));
  if (b.id === 'pupil') {
    studentId = b.value;
    render();
  }
  if (b.id === 'answer') taskDetail(opened, false, b.value);
});
document.addEventListener('input', (ev) => {
  if (ev.target.id === 'task-search') taskSearch = ev.target.value;
  else if (ev.target.id === 'member-search') memberSearch = ev.target.value;
  else return;
  searchRows();
});
function accept(next) {
  if (data?.me?.id !== next.me?.id || data?.classId !== next.classId || data?.me?.role !== next.me?.role)
    student.reset();
  if (data?.classId !== next.classId || data?.me?.revision !== next.me?.revision) {
    subjectFilter = journalSubject = studentId = taskSearch = '';
    filter = 'Все';
    opened = null;
    if ($('#sheet').open) $('#sheet').close();
  }
  data = next;
  if (demoMode) {
    const bar = $('#demo-bar');
    bar.hidden = false;
    bar.innerHTML = `<strong>Демо</strong><select id="demo-profile" aria-label="Профиль демо-класса">
      ${['student', 'teacher', 'admin']
        .map(
          (role) => `<optgroup label="${role === 'student' ? 'Ученики' : role === 'teacher' ? 'Учителя' : 'Администратор'}">
      ${cloud.people
        .filter((p) => p.role === role)
        .map(
          (p) =>
            `<option value="${p.id}" ${data.me.id === p.id ? 'selected' : ''}>${e(p.name)} · ${e(p.subject || 'Ученик')}</option>`,
        )
        .join('')}</optgroup>`,
        )
        .join('')}</select>
      <button class="link" data-action="leaveDemo" aria-label="Выйти из демо-класса">Выйти</button>`;
  }
  cloud.choose(data.classId);
  if (!demoMode)
    try {
      if (data.classId) sessionStorage.setItem('school:class', data.classId);
      else sessionStorage.removeItem('school:class');
    } catch {}
  if (data.me) appearance.apply(data.me, !demoMode);
  $('#pair').hidden = data.me?.source !== 'google' || data.me?.linked;
  $('#sync').textContent = demoMode
    ? 'Демо · изменения до перезагрузки'
    : !online
      ? 'Демо на этом устройстве'
      : 'Синхронизировано';
  render();
}
async function loadDiary(group) {
  accept(await cloud.open(group));
}
async function commit(action, payload, notice, files = []) {
  await cloud.call(action, { payload: JSON.stringify(payload) }, files);
  $('#sheet').close();
  try {
    await loadDiary(action === 'class' ? payload.name : undefined);
    notify(notice);
  } catch {
    $('#sync').textContent = 'Нет связи с сервером';
    notify('Сохранено. Обнови страницу для синхронизации.');
  }
}
function validateFiles(form) {
  const files = [...form.elements.attachments.files];
  if (files.length > 3 || files.some((f) => f.size > 15 * 1024 * 1024))
    throw Error('Выбери до трёх файлов размером не больше 15 МБ каждый.');
  if (
    files.some(
      (f) =>
        !f.size ||
        !/^(application\/pdf|image\/(jpeg|png|webp|heic|heif)|video\/(mp4|webm|quicktime)|audio\/[a-z0-9.+-]+)$/i.test(
          f.type,
        ),
    )
  )
    throw Error('Выбери непустой PDF, фото, видео или аудио поддерживаемого формата.');
  return files;
}
async function handleSubmit(form) {
  const fd = new FormData(form),
    get = (k) => String(fd.get(k) || '').trim();
  if (form.id === 'personal-form' && isStudent()) {
    if (!form.pending) return form.preview();
    return commit('personal', { lessons: form.pending, revision: form.revision }, 'Личное расписание обновлено');
  }
  if (form.id === 'meeting-form' && admin()) {
    const {id, revision, studentId, subject} = form.record;
    return commit('meeting', { id, revision, studentId, subject, day:get('day'), bell:get('bell'), room:get('room') }, 'Встреча назначена');
  }
  if (form.id === 'explain-form' && isStudent()) {
    const {id, revision} = form.record;
    if (!get('explanation')) throw Error('Напиши объяснительную.');
    return commit('explain', {id,revision,explanation:get('explanation')}, 'Объяснительная отправлена');
  }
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
  if (form.id === 'notices-form') {
    const settings = Object.fromEntries(
      ['enabled', 'quiet', ...Object.keys(noticeLabels)].map((k) => [k, fd.has(k)]),
    );
    if (settings.quiet && get('from') === get('to')) throw Error('Выбери разное время начала и окончания.');
    return commit(
      'notices',
      { ...settings, from: get('from'), to: get('to') },
      'Настройки уведомлений сохранены',
    );
  }
  if (form.id === 'settings-form') {
    const p = { theme: get('theme'), accent: get('accent') };
    if ((online || demoMode) && data?.me) {
      await cloud.call('settings', { payload: JSON.stringify(p) });
      Object.assign(data.me, p);
    }
    preview = null;
    appearance.apply(p, !demoMode);
    $('#sheet').close();
    notify('Оформление сохранено');
    return;
  }
  if (form.id === 'class-form' && admin()) {
    const edit = form.dataset.edit === 'true';
    const name = edit ? data.classId : get('name').replace(/\s+/g, ' ');
    const list = get('subjects')
      .split('\n')
      .map((s) => s.trim().replace(/\s+/g, ' '))
      .filter(Boolean);
    if (!list.length || list.length > 80 || new Set(list.map((s) => s.toLowerCase())).size !== list.length)
      throw Error('Укажи от 1 до 80 разных предметов.');
    return commit(
      'class',
      { name, subjects: list, edit, previous: currentClass().subjects },
      edit ? 'Предметы обновлены' : 'Класс создан',
    );
  }
  if (form.id === 'role-form' && admin()) {
    const p = data.members.find((m) => m.id === form.dataset.id),
      role = get('role');
    if (
      role === 'admin' &&
      p.role !== 'admin' &&
      !confirm('Разрешить управление всеми классами и правами участников?')
    )
      return;
    const access =
      role === 'student'
        ? [{ name: get('className'), subjects: [] }]
        : role === 'teacher'
          ? data.classes
              .map((c, i) => ({ name: c.name, subjects: fd.getAll('group' + i) }))
              .filter((c) => c.subjects.length)
          : [];
    if (role === 'teacher' && !access.length) throw Error('Выбери хотя бы один предмет в классе.');
    return commit(
      'role',
      { id: p.id, previous: p.role, revision: p.revision, role, access },
      'Доступ обновлён',
    );
  }
  if (form.id === 'mark-form' && teacher()) {
    const g = data.marks.find((m) => m.id === form.dataset.id);
    if (!get('title')) throw Error('Укажи, за что поставлена оценка.');
    journalSubject = '';
    return commit(
      'mark',
      {
        id: g?.id,
        revision: g?.revision,
        studentId: g?.studentId || studentId,
        subject: get('subject'),
        title: get('title'),
        scale: 100, grade: get('result') === 'none' ? null : Number(get('grade')),
        day: get('day'),
        comment: get('comment'),
      },
      'Оценка сохранена',
    );
  }
  if (form.id === 'task-form' && teacher()) {
    if (!get('title') || !get('body')) throw Error('Заполни название и условие.');
    const files = validateFiles(form);
    filter = 'Все';
    subjectFilter = taskSearch = '';
    return commit(
      'task',
      {
        id: form.dataset.editId,
        revision: form.dataset.revision,
        subject: get('subject'),
        title: get('title'),
        body: get('body'),
        due: get('due'),
        minutes: Number(get('minutes')),
        clearFiles: fd.has('clearFiles'),
      },
      form.dataset.editId ? 'Задание изменено' : 'Задание выдано классу',
      files,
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
  if (form.id === 'send-form' && !teacher() && (!s?.review || revise(s))) {
    const files = validateFiles(form),
      text = get('text'),
      clearFiles = fd.has('clearFiles');
    if (!text && !files.length && (!s?.files.length || clearFiles))
      throw Error('Напиши ответ или прикрепи файл.');
    return commit(
      'send',
      { taskId, taskRevision: tasks().find((t) => t.id === taskId).revision, revision, text, clearFiles },
      demoMode
        ? 'Ответ передан учителю демо-класса'
        : online
          ? 'Работа отправлена на проверку'
          : 'Пробный ответ сохранён на устройстве',
      files,
    );
  }
  if (form.id === 'review-form' && teacher() && s) {
    const grade = get('result') === 'none' ? null : Number(get('grade')),
      comment = get('comment');
    if ((grade !== null && (!Number.isInteger(grade) || grade < 0 || grade > 100)) || !comment) throw Error('Выбери результат и напиши комментарий.');
    return commit(
      'review',
      { taskId, studentId: s.studentId, revision, scale: 100, grade, comment },
      grade !== null ? 'Оценка и комментарий в дневнике' : 'Работа возвращена на доработку',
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
  if (action === 'demo' || action === 'leaveDemo') {
    // A reload preserves Telegram launch data in this tab, without putting it into a URL.
    const url = new URL(location.href);
    if (action === 'demo') url.searchParams.set('demo', '1');
    else url.searchParams.delete('demo');
    url.hash = '';
    history.replaceState(null, '', url);
    return location.reload();
  }
  if (action === 'notices' && isStudent()) return noticeForm();
  if (action === 'backSettings') return settingsForm();
  if (action === 'changeRequest') {
    changingRequest = !changingRequest;
    return waiting();
  }
  if (b.dataset.request)
    return guarded(async () => {
      changingRequest = false;
      await commit('requestRole', { role: b.dataset.request }, 'Заявка отправлена');
    });
  if (b.id === 'settings' || b.id === 'profile') return settingsForm();
  if (action === 'personal' && isStudent()) return weekForm();
  if (b.dataset.meeting) return meetingForm(data.meetings.find(c => c.id === b.dataset.meeting));
  if (b.dataset.candidate && admin()) return meetingForm(data.candidates[b.dataset.candidate]);
  if (action === 'closeMeeting' && admin()) {
    const {id, revision} = $('#meeting-form').record;
    return guarded(() => commit(action, {id,revision}, 'Вызов закрыт'));
  }
  if (isStudent() && student.click(b)) return;
  if (action === 'retry') return location.reload();
  if (action === 'reset') {
    const form = $('#settings-form');
    form.elements.theme.value = 'system';
    form.elements.accent.value = 'blue';
    return appearance.apply({ theme: 'system', accent: 'blue' });
  }
  if (action === 'privacy')
    return show(
      `<h2 id="modal-title">Данные дневника</h2><p class="prose">При входе Google передаёт имя, адрес почты и идентификатор аккаунта. При входе через Telegram сохраняются имя и идентификатор для связи с ботом.</p><p class="prose">Профиль, настройки, задания, ответы, файлы, личное расписание, объяснительные и оценки хранятся в Supabase в Европе. Объяснительные доступны ученику и администраторам. Администратор видит список участников и назначает роли. Ответы видят их автор, учителя назначенного предмета в этом классе и администраторы.</p><p class="prose">Не загружай личные документы. Запросить удаление данных можно у администратора класса.</p>`,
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
  if (action === 'newClass' && admin()) return classForm(false);
  if (action === 'editClass' && admin()) return classForm(true);
  if (action === 'editTask' && teacher())
    return createForm(
      false,
      tasks().find((t) => t.id === opened),
    );
  if (action === 'newMark' && teacher()) return markForm();
  if (b.dataset.mark) return markForm(data.marks.find((g) => g.id === b.dataset.mark));
  if (action === 'removeMark' && teacher() && confirm('Удалить оценку за урок?')) {
    const g = data.marks.find((g) => g.id === $('#mark-form').dataset.id);
    return guarded(() => commit(action, { id: g.id, revision: g.revision }, 'Оценка удалена'));
  }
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
  if (action === 'edit' || action === 'cancel-edit') return taskDetail(opened, action === 'edit', studentId);
  if (b.dataset.preview)
    return guarded(async () => {
      const f = [...tasks().find((t) => t.id === opened).files, ...(sub(opened)?.files || [])].find(
        (x) => x.id === b.dataset.preview,
      );
      const media = document.createElement(
        f.type.startsWith('image/') ? 'img' : f.type.startsWith('audio/') ? 'audio' : 'video',
      );
      const blob = await cloud.readFile(f.id);
      if (!b.isConnected) return;
      media.src = URL.createObjectURL(blob.slice(0, blob.size, f.type));
      mediaURLs.add(media.src);
      media.alt = f.name;
      media.controls = true;
      media.playsInline = true;
      media.className = 'attachment';
      media.onerror = () => {
        media.replaceWith('Предпросмотр недоступен. Скачай файл для просмотра.');
      };
      b.replaceWith(media);
    });
  if (file)
    return guarded(async () => {
      const blob = await cloud.readFile(file);
      if (!blob) throw Error('Вложение недоступно.');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = [...tasks().find((t) => t.id === opened).files, ...(sub(opened)?.files || [])].find(
        (f) => f.id === file,
      ).name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    });
  if (action === 'removeLesson' && teacher() && confirm('Удалить урок из еженедельного расписания?')) {
    const { editId: id, revision } = $('#lesson-form').dataset;
    return guarded(() => commit(action, { id, revision }, 'Урок удалён'));
  }
  if (action === 'delete' && teacher() && confirm('Удалить задание вместе с ответами и оценками?'))
    return guarded(() =>
      commit(
        action,
        { id: opened, revision: tasks().find((t) => t.id === opened).revision },
        'Задание удалено',
      ),
    );
  if (
    action === 'withdraw' &&
    !teacher() &&
    sub(opened) &&
    !sub(opened).review &&
    confirm('Отозвать ответ и удалить его вложения?')
  )
    return guarded(() =>
      commit(
        action,
        {
          taskId: opened,
          taskRevision: tasks().find((t) => t.id === opened).revision,
          revision: sub(opened).revision,
        },
        'Ответ отозван',
      ),
    );
});
$('.skip').addEventListener('click', (ev) => {
  ev.preventDefault();
  $('#main').focus();
});
window.addEventListener('hashchange', () => {
  if (data) {
    if (isStudent()) student.leavePage();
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
    const changed = next.me?.revision !== data.me?.revision || next.classId !== data.classId;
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
  if (demoMode) return guarded(() => loadDiary());
  if (!online && location.protocol === 'file:' && typeof studentDemo === 'function')
    return guarded(() => loadDiary());
  if (!online) {
    return gate(
      'Школьный дневник',
      '<p class="lead">Для входа и синхронизации нужен интернет.</p><a class="btn" href="https://dodster2033.github.io/school-system-demo/">Открыть дневник</a>',
    );
  }
  if (!cloud.authenticated) return welcome();
  try {
    let lastClass;
    try {
      lastClass = sessionStorage.getItem('school:class') || undefined;
    } catch {}
    await loadDiary(lastClass);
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
