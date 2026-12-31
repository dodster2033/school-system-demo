'use strict';
// Student views share the signed-in diary, dialogs and submission workflow with app.js.
const student = (() => {
  const paths = {
    day: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
    tasks: '<rect x="4" y="4" width="16" height="17" rx="3"/><path d="M9 3h6v3H9zM8 13l3 3 5-6"/>',
    diary: '<path d="M4 20V10m8 10V4m8 16v-7" stroke-width="3"/>',
    edit: '<path d="m4 15.8 12.6-12.6a2.1 2.1 0 0 1 3 0l1.2 1.2a2.1 2.1 0 0 1 0 3L8.2 20 3 21zM14.4 5.4l4.2 4.2"/>',
    cancel: '<path d="m6 6 12 12M18 6 6 18"/>',
    save: '<path d="m4.5 12 5 5 10-10"/>',
    right: '<path d="m9 6 6 6-6 6"/>',
    left: '<path d="m15 6-6 6 6 6"/>',
    up: '<path d="m6 15 6-6 6 6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    remove: '<path d="M5 12h14"/><circle cx="12" cy="12" r="10"/>',
    grip: '<path d="M9 6h.1M9 12h.1M9 18h.1M15 6h.1M15 12h.1M15 18h.1" stroke-width="3"/>',
    pin: '<path d="M20 10q0 5-8 12-8-7-8-12a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="2.6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.8"/><path d="m16 16 5 5"/>',
    algebra: '<path d="M4 7h3l3 11 5-15h6m-6 9 6 7m0-7-6 7"/>',
    geometry: '<path d="M3 20h18V3zM15 20v-6h6M10 14l1.5 1.5M14 10l1.5 1.5"/>',
    physics: '<ellipse cx="12" cy="12" rx="10" ry="4.3" transform="rotate(45 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4.3" transform="rotate(-45 12 12)"/><circle cx="12" cy="12" r=".7"/>',
    language: '<path d="m3 19 5-14 5 14M5 14h6m5-4q5-2 5 2v7m0-5q-6-1-6 3t6 0"/>',
    biology: '<path d="M6 17C0 5 16 6 20 3c1 10-2 20-14 14Zm-3 4 11-11"/>',
    history: '<path d="M2 9h20L12 3zM3 21h18M6 12v6m6-6v6m6-6v6"/>',
    globe: '<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4" ry="9.5"/><path d="M3 12h18"/>',
  };
  const icon = (name) => `<svg class="s-icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name] || icons[name === 'book' ? 'diary' : name]}</svg>`;
  const subjectsUI = {
    Алгебра: ['algebra', '#2869d9'], Геометрия: ['geometry', '#198199'],
    'Русский язык': ['language', '#cc5714'], Биология: ['biology', '#16845a'],
    Физика: ['physics', '#3c59c9'], 'Английский язык': ['globe', '#b33468'],
    Литература: ['book', '#9c621b'], История: ['history', '#996134'],
  };
  function subjectIcon(name) {
    const [glyph, color] = Object.hasOwn(subjectsUI, name) ? subjectsUI[name] : ['book', 'var(--blue)'];
    return `<span class="s-subject" style="--subject:${color}">${icon(glyph)}</span>`;
  }
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const numberForm = new Intl.PluralRules('ru');
  const count = (n, one, few, many) => n + ' ' + ({ one, few, many })[numberForm.select(n)];
  const countTasks = (n) => count(n, 'задание', 'задания', 'заданий');
  const countLessons = (n) => count(n, 'урок', 'урока', 'уроков');
  const duration = (m) => m < 60 ? m + ' мин' : Math.floor(m / 60) + ' ч' + (m % 60 ? ' ' + m % 60 + ' мин' : '');
  const total = (list) => list.reduce((sum, t) => sum + t.minutes, 0);
  const shortDate = (d) => dateLabel(d, { day: 'numeric', month: 'short',
    year: d.slice(0, 4) === dateKey().slice(0, 4) ? undefined : 'numeric' }).replace(/\.$/, '');
  const longDate = (d) => cap(dateLabel(d, { weekday: 'long', month: 'long', day: 'numeric',
    year: d.slice(0, 4) === dateKey().slice(0, 4) ? undefined : 'numeric' }));
  const weekday = (d) => (new Date(d + 'T12:00:00').getDay() + 6) % 7;
  const localDay = (date) => [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((n, i) => String(n).padStart(i ? 2 : 4, '0')).join('-');
  const shift = (d, n) => {
    const date = new Date(d + 'T12:00:00');
    date.setDate(date.getDate() + n);
    return localDay(date);
  };
  const weekOf = (date) => week.map((_, i) => shift(date, i - weekday(date)));
  const segments = (name, choices, selected, title) =>
    `<div class="s-toggle" role="group" aria-label="${title}">${Object.entries(choices).map(([id, label]) =>
      `<button data-${name}="${id}" aria-pressed="${selected === id}">${label}</button>`).join('')}</div>`;
  const next = icon('right');
  function heading(title, actions = '', subtitle = '') {
    const name = data.me.name.trim();
    const initials = name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toLocaleUpperCase('ru');
    const label = e(name + ' · Профиль и настройки');
    return `<div class="s-heading">
      <div><h1>${title}</h1>${subtitle ? `<p>${subtitle}</p>` : ''}</div>
      <div class="s-user-actions">${actions}
        <button id="profile" type="button" aria-haspopup="dialog" aria-label="${label}" title="${label}">${e(initials)}</button>
      </div>
    </div>`;
  }
  let chosen = '', homeDate = '', view = 'day', work = 'todo', search = '', subject = '', month = '', journal = '';
  let mine, due, unfinished, grades;
  function collect() {
    mine = new Map(data.submissions.filter((s) => s.studentId === data.me.id).map((s) => [s.taskId, s]));
    due = new Map();
    unfinished = [];
    grades = [];
    for (const t of tasks()) {
      if (!due.has(t.due)) due.set(t.due, []);
      due.get(t.due).push(t);
      const submission = mine.get(t.id);
      if (needsWork(submission)) unfinished.push(t);
      if (lastScore(submission) != null) {
        const grade = lastScore(submission), at = submission.scoredAt || submission.review.at;
        const date = at.length === 10 ? new Date(at + 'T12:00') : schoolNow(new Date(at));
        grades.push({ subject: t.subject, grade, at, title: t.title, task: t.id, day: localDay(date) });
      }
    }
    for (const g of data.marks) if (g.studentId === data.me.id) grades.push({ ...g, at: g.day });
    grades.sort((a, b) => b.day.localeCompare(a.day) || b.at.localeCompare(a.at));
    unfinished.sort((a, b) => a.due.localeCompare(b.due));
  }
  const onDate = (d) => due.get(d) || [];
  const pending = () => tasks().filter((t) => mine.has(t.id) && !mine.get(t.id).review);
  const remaining = (d) => onDate(d).filter((t) => needsWork(mine.get(t.id)));

  // Weekly lessons only store their start. A shorter interval ends at the next bell.
  const lessonMinutes = 45;
  const clock = (m) => [Math.floor(m / 60) % 24, m % 60].map((n) => String(n).padStart(2, '0')).join(':');
  function agenda(date) {
    const items = classLessons(weekday(date));
    const now = date === dateKey() ? nowMinutes() : date > dateKey() ? -1 : Infinity;
    return items.map((item, index) => {
      const start = timeMinutes(item.time);
      const following = items[index + 1];
      const nextStart = following ? timeMinutes(following.time) : Infinity;
      const end = Math.min(start + lessonMinutes, nextStart);
      const previous = items[index - 1];
      const current = start <= now && now < end;
      const upcoming = now >= 0 && start > now && (!previous || timeMinutes(previous.time) + lessonMinutes <= now);
      const status = current ? 'Сейчас · ещё ' + duration(end - now)
        : upcoming ? (previous ? 'Перемена · ещё ' : 'Через ') + duration(start - now) : '';
      return { ...item, date, index, end, gap: nextStart - end, status, current, past: now >= end };
    });
  }
  function nextDay(date) {
    for (let i = 1; i <= 7; i++) {
      const d = shift(date, i);
      if (classLessons(weekday(d)).length) return d;
    }
  }
  function noLessons(date) {
    const d = nextDay(date);
    return `<div class="s-blank">${d ? `<p>В этот день уроков нет</p><button class="s-link" data-date="${d}">Ближайшие уроки · ${shortDate(d)}${next}</button>`
      : '<p>Личное расписание пока не заполнено</p><button class="s-link" data-action="personal">Добавить неделю</button>'}</div>`;
  }
  function days(date, mini = false) {
    return `<div class="s-dates" role="group" aria-label="Дни недели">${weekOf(date).map((d, i) => {
      const open = remaining(d);
      const title = longDate(d) + (open.length ? ' · ' + countTasks(open.length) + ' · ≈ ' + duration(total(open)) : '');
      return `<button data-date="${d}" aria-label="${title}" title="${title}" aria-pressed="${date === d}" ${d === dateKey() ? 'aria-current="date"' : ''}>
        <span>${week[i]}</span><b>${Number(d.slice(-2))}</b>${mini ? '' : `<i class="${open.length ? 's-has-work' : ''}"></i>`}</button>`;
    }).join('')}</div>`;
  }
  const room = (l) => !l.room ? '' : `<span class="s-room">${icon('pin')}<span>${/^\d/.test(l.room) ? 'Каб. ' : ''}${e(l.room)}</span></span>`;
  const lessonData = (l) => `data-period="${e(l.id)}" data-when="${l.date}"`;
  function lessonRows(date, preview) {
    const mini = !!preview;
    const items = preview || agenda(date);
    const assigned = new Set();
    const rows = items.map((l) => {
      const homework = onDate(date).filter((t) => t.subject === l.subject && !assigned.has(t.id));
      for (const t of homework) assigned.add(t.id);
      const breakLabel = l.gap > 0 && Number.isFinite(l.gap) ? `<span class="s-break">Перемена ${duration(l.gap)}</span>` : '';
      return `<div class="s-lesson ${l.status ? 'is-live' : l.past ? 'is-past' : ''}">
        <button class="s-period" ${lessonData(l)}>
          <span class="s-time"><time>${e(l.time)}</time><small>${clock(l.end)}</small></span>
          <i class="s-node" aria-hidden="true"></i>
          <span class="s-name"><b>${e(l.subject)}</b>${l.status ? `<small>${l.status}</small>` : ''}</span>
          ${room(l)}${mini ? '' : next}
        </button>
        ${!mini && homework.length ? `<div class="s-related">${homework.map(inlineTask).join('')}</div>` : ''}
        ${mini ? '' : breakLabel}
      </div>`;
    }).join('');
    const other = onDate(date).filter((t) => !assigned.has(t.id));
    return `<div class="s-lessons">${rows || noLessons(date)}</div>` +
      (!mini && other.length ? `<div class="s-other"><h3>${items.length ? 'Другие задания' : 'Задания'} к ${dateLabel(date)}</h3>
        ${other.map((t) => taskRow(t, 'date')).join('')}</div>` : '');
  }
  function inlineTask(t) {
    const s = mine.get(t.id);
    const info = s || t.due < dateKey() ? statusOf(t, s) : duration(t.minutes);
    return `<button class="s-inline" data-task="${e(t.id)}">${icon('tasks')}<span>${e(t.title)}</span><small>${info}</small>${next}</button>`;
  }
  function detail(id, date) {
    const items = agenda(date);
    const l = items.find((item) => item.id === id);
    if (!l) return;
    const after = items[l.index + 1];
    const list = onDate(date).filter((t) => t.subject === l.subject);
    const later = unfinished.filter((t) => t.subject === l.subject && t.due > date && t.due >= dateKey());
    show(`<p class="meta">${longDate(date)} · ${l.index + 1}-й урок</p>
      <h2 id="modal-title">${e(l.subject)}</h2>
      <div class="s-facts"><span>${icon('clock')}${e(l.time)}–${clock(l.end)}</span>${room(l)}</div>
      ${after ? `<p class="hint">${l.gap ? 'Перемена ' + duration(l.gap) + ' · ' : ''}Далее в ${e(after.time)} — ${e(after.subject)}</p>` : '<p class="hint">Последний урок в этот день</p>'}
      <h3>Задания к ${dateLabel(date)}</h3>${list.map((t) => taskRow(t, 'date')).join('') || '<p class="hint">Заданий по этому предмету нет.</p>'}
      ${later.length ? `<h3>Следующие задания</h3>${later.map((t) => taskRow(t)).join('')}` : ''}`);
  }

  function weekView(date) {
    const dates = weekOf(date);
    const shortWeek = dates.slice(5).every((d) => !classLessons(weekday(d)).length);
    const cards = dates.map((d) => {
      const lessons = agenda(d);
      const homework = onDate(d);
      const load = remaining(d);
      return `<section class="s-weekday ${lessons.length ? '' : 'no-school'}">
        <button class="s-weekhead" data-open-date="${d}" ${d === dateKey() ? 'aria-current="date"' : ''}>
          <b>${cap(dateLabel(d, { weekday: 'long' }))}</b><span>${shortDate(d)}${next}</span>
        </button>
        ${lessons.map((l) => `<button class="s-weeklesson ${l.status ? 'is-live' : ''}" ${lessonData(l)}>
          <time>${e(l.time)}</time><span>${e(l.subject)}</span><small>${e(l.room)}</small></button>`).join('') || '<p class="hint">Нет уроков</p>'}
        ${homework.length ? `<button class="s-weekdue" data-open-date="${d}">${icon('tasks')}${load.length ? countTasks(load.length) + ' · ≈ ' + duration(total(load)) : 'Всё сдано'}</button>` : ''}
      </section>`;
    });
    const weekends = shortWeek ? `<div class="s-weekends">${cards.splice(5).join('')}</div>` : '';
    return `<div class="s-week ${shortWeek ? 'five' : ''}">${cards.join('')}</div>${weekends}`;
  }
  function scheduleView() {
    const d = chosen || dateKey();
    const [mon, , , , , , sun] = weekOf(d);
    const weekMode = view === 'week';
    const title = weekMode ? (mon.slice(0, 7) === sun.slice(0, 7) ? Number(mon.slice(-2)) : shortDate(mon)) + ' – ' + shortDate(sun)
      : cap(dateLabel(d, { month: 'long', year: 'numeric' })).replace(/ г\.$/, '');
    const items = agenda(d);
    const load = remaining(d);
    const summary = items.length ? countLessons(items.length) + ' · до ' + clock(items.at(-1).end) : '';
    return `${heading('Расписание')}
      <div class="week-tools"><span>${data.lessons.length ? 'Личная неделя · мск' : 'Добавь своё расписание'}</span>
      <button class="link" data-action="personal">Импорт и правка</button></div>
      <div class="s-calendar">
        <div class="s-calendarbar">
          <button class="s-pick" data-s="pick" aria-label="Перейти к дате, ${title}">${title}${icon('down')}</button>
          ${segments('view', { day: 'День', week: 'Неделя' }, view, 'Вид расписания')}
          <div class="s-actions"><button class="s-arrow" data-shift="-7" aria-label="Предыдущая неделя">${icon('left')}</button>
          <button class="s-today" data-s="today">Сегодня</button>
          <button class="s-arrow" data-shift="7" aria-label="Следующая неделя">${next}</button></div>
        </div>
        ${weekMode ? weekView(d) : `${days(d)}
          <div class="s-dayhead"><h2>${longDate(d)}</h2><span>${summary}</span>
            ${load.length ? `<button class="s-load" data-due="${d}">${icon('tasks')}${countTasks(load.length)} · ≈ ${duration(total(load))}${next}</button>` : ''}</div>
          ${lessonRows(d)}`}
      </div>`;
  }
  function picker() {
    show(`<h2 id="modal-title">Перейти к дате</h2>
      <form id="s-picker"><label>Дата<input type="date" name="date" required min="0001-01-01" max="9999-12-31" value="${chosen || dateKey()}"></label>
      <button class="btn">Открыть день</button></form>`);
    $('#s-picker').addEventListener('submit', (event) => {
      event.preventDefault();
      event.stopPropagation();
      chosen = event.currentTarget.elements.date.value;
      view = 'day';
      $('#sheet').close();
      render();
    });
  }

  // The same row opens the real task, whether it came from a lesson, a widget or the inbox.
  function taskRow(t, context = 'summary') {
    const s = mine.get(t.id);
    const late = t.due < dateKey() && needsWork(s);
    const open = needsWork(s);
    const dueLabel = t.due === dateKey() ? 'Сегодня' : t.due === dateKey(1) ? 'Завтра' : shortDate(t.due);
    const detail = revise(s) ? 'Доработать' : late ? 'Просрочено' : open ? '' : statusOf(t, s);
    const meta = context === 'summary' ? dueLabel : '';
    const subtitle = context === 'sent' ? 'Сдано ' + shortDate(s.at) : open ? duration(t.minutes) : '';
    return `<button class="s-row" data-task="${e(t.id)}">${subjectIcon(t.subject)}
      <span class="s-text"><b>${e(t.title)}</b><small>${e(t.subject)}${subtitle ? ' · ' + subtitle : ''}</small></span>
      ${s?.review?.grade != null ? gradeNumber(s.review.grade) : `<span class="s-end ${late || revise(s) ? 's-late' : ''}">${meta}${detail && context !== 'sent' ? `<small>${detail}</small>` : ''}</span>`}
      ${next}</button>`;
  }
  function taskList() {
    const query = search.trim().toLocaleLowerCase('ru');
    const matches = (t) => (!subject || subject === t.subject) &&
      (!query || [t.title, t.body, t.subject].join(' ').toLocaleLowerCase('ru').includes(query));
    const groups = new Map();
    function add(key, t) {
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(t);
    }
    if (work !== 'sent') {
      for (const t of unfinished.filter(matches)) add(t.due, t);
    }
    if (work !== 'todo') {
      const sent = tasks().filter((t) => !needsWork(mine.get(t.id)) && matches(t))
        .sort((a, b) => mine.get(b.id).at.localeCompare(mine.get(a.id).at));
      for (const t of sent.filter((t) => !mine.get(t.id).review)) add('На проверке', t);
      for (const t of sent.filter((t) => mine.get(t.id).review)) add('Проверено', t);
    }
    if (!groups.size) {
      const filtered = query || subject;
      return `<div class="s-blank"><p>${filtered ? 'По этим условиям заданий нет' : work === 'todo' ? 'Нет заданий к сдаче' : work === 'sent' ? 'Сданных работ пока нет' : 'Заданий пока нет'}</p>
        ${filtered || (tasks().length && work !== 'all') ? '<button data-s="clear" class="s-link">Показать все задания</button>' : ''}</div>`;
    }
    return [...groups].map(([key, list]) => {
      const sent = !/^\d/.test(key);
      const title = sent ? key : key === dateKey() ? 'Сегодня, ' + dateLabel(key) : key === dateKey(1) ? 'Завтра, ' + dateLabel(key) : longDate(key);
      return `<section class="s-group"><div><h2>${title}</h2><span>${sent ? list.length : '≈ ' + duration(total(list))}</span></div>
        <div class="s-paper">${list.map((t) => taskRow(t, sent ? 'sent' : 'date')).join('')}</div></section>`;
    }).join('');
  }
  function tasksView() {
    return `${heading('Задания')}${dotsPanel(data.me.id)}
      <div class="s-tools">
        ${segments('work', { todo: 'К сдаче', sent: 'Сданы', all: 'Все' }, work, 'Статус заданий')}
        <label class="s-search">${icon('search')}<input type="search" aria-label="Поиск заданий" id="s-search" placeholder="Поиск заданий" value="${e(search)}"></label>
        ${chooseSubject('s-subject', subject)}</div>
      <div id="s-results">${taskList()}</div>`;
  }

  const gradeNumber = (n, legacy = false) =>
    `<b class="s-grade ${legacy ? '' : 'g' + fivePoint(n)}" aria-label="${scoreLabel(n,legacy)}">${legacy ? n + '/5' : n ?? 'Н'}</b>`;
  const gradeTarget = (g) => g.task ? `data-task="${e(g.task)}"` : `data-mark="${e(g.id)}"`;
  const mean = meanScore;
  function gradeRow(g) {
    return `<button class="s-row" ${gradeTarget(g)}>${gradeNumber(g.grade, g.legacy)}
      <span class="s-text"><b>${e(g.subject)}</b><small>${e(g.title)}</small></span><span class="s-end">${shortDate(g.day)}</span>${next}</button>`;
  }
  function journalView() {
    const months = [...new Set(grades.map((g) => g.day.slice(0, 7)))];
    if (!months.includes(month)) month = '';
    const visible = grades.filter((g) => (!journal || g.subject === journal) && g.day.startsWith(month));
    const dates = [...new Set(visible.map((g) => g.day))];
    const names = currentClass().subjects.filter((name) => !journal || name === journal);
    const rows = new Map(names.map((name) => [name, []]));
    for (const item of visible) rows.get(item.subject)?.push(item);
    const table = `<div class="s-table" tabindex="0" role="region" aria-label="Оценки по предметам и датам">
      <table><thead><tr><th scope="col">Предмет</th><th scope="col" title="Средний балл">Средний</th>
        ${dates.map((d) => `<th scope="col">${shortDate(d)}</th>`).join('')}</tr></thead>
      <tbody>${[...rows].map(([name, list]) => {
        const cells = new Map();
        for (const g of list) {
          const title = g.title + ' · ' + dateLabel(g.day) + ' · ' + scoreLabel(g.grade, g.legacy);
          const btn = `<button ${gradeTarget(g)} title="${e(title)}" aria-label="${e(name)}, ${e(title)}">${gradeNumber(g.grade, g.legacy)}</button>`;
          cells.set(g.day, (cells.get(g.day) || '') + btn);
        }
        return `<tr><th scope="row">${e(name)}</th><td>${mean(list)}</td>${dates.map((d) => `<td>${cells.get(d) || ''}</td>`).join('')}</tr>`;
      }).join('')}</tbody></table></div>`;
    return `${heading('Журнал')}
      ${meetingPanel()}${dotsPanel(data.me.id)}
      <div class="s-tools">${chooseSubject('s-journal', journal)}
        <select id="s-month" aria-label="Период"><option value="">Всё время</option>
        ${months.map((m) => `<option value="${m}" ${m === month ? 'selected' : ''}>${cap(dateLabel(m + '-01', { month: 'long', year: 'numeric' }))}</option>`).join('')}</select>
        <div class="s-average">Средний балл <strong>${mean(visible)}</strong></div>
      </div>
      <p class="score-key">Из 100 · до 50 — 2 · от 50 — 3 · от 66 — 4 · от 85 — 5${visible.some(g => !counted(g)) ? '<br>Пропуски (Н) и прежние оценки (/5) не входят в среднее.' : ''}</p>
      ${visible.length ? table : '<div class="s-blank">За этот период оценок пока нет</div>'}`;
  }

  const widgets = {
    schedule: ['Расписание', 'schedule', 'Уроки и кабинеты на выбранный день'],
    tasks: ['К сдаче', 'tasks', 'Работы с ближайшими сроками'],
    grades: ['Последние оценки', 'diary', 'Оценки и отзывы учителей'],
    load: ['Нагрузка', 'schedule', 'Время на задания по дням недели'],
    pending: ['На проверке', 'clock', 'Сданные работы без оценки'],
    average: ['Средний балл', 'diary', 'Средние оценки по предметам'],
  };
  const widgetLimit = 4;
  const initial = ['schedule', 'tasks', 'grades'];
  const layoutKey = () => 'school:widgets:v1:' + data.me.id;
  let layout, draft, drag;
  function savedLayout() {
    try {
      const value = JSON.parse(localStorage.getItem(layoutKey()));
      if (Array.isArray(value)) {
        const ids = [...new Set(value.filter((id) => typeof id === 'string' && Object.hasOwn(widgets, id)))];
        if (ids.length) return ids.slice(0, widgetLimit);
      }
    } catch {}
    return [...initial];
  }
  function widgetHead(id, info = '') {
    return `<div class="s-cardhead"><h2><button data-widget-link="${id}">${widgets[id][0]}${next}</button></h2>${info ? `<span>${info}</span>` : ''}</div>`;
  }
  // The card has a fixed area in the dashboard. Render only whole rows, including the live lesson.
  function widget(id, height) {
    const space = height - (height < 148 ? 34 : 44);
    const limit = Math.max(1, Math.floor(space / (space < 150 ? 48 : 60)));
    if (id === 'schedule') {
      const d = homeDate || dateKey();
      const items = agenda(d);
      const done = items.length && items.at(-1).past;
      const following = done && nextDay(d);
      const withDates = space >= 336;
      const withFoot = withDates && (items.length || d !== dateKey());
      const capacity = Math.max(1, Math.floor((space - (withDates ? 84 : 0) - (withFoot ? 44 : 0)) / 48));
      const live = items.findIndex((l) => !l.past);
      const start = Math.max(0, Math.min(live < 0 ? items.length : live, items.length - capacity));
      const visible = items.slice(start, start + capacity);
      const info = d !== dateKey() ? shortDate(d) : done && !withFoot ? 'Уроки окончены' : items.length ? countLessons(items.length) : '';
      return widgetHead(id, info) + (withDates ? days(d, true) : '') + lessonRows(d, visible) +
        (withFoot ? `<div class="s-cardfoot">
          <span>${!items.length ? '' : done ? 'Уроки закончились' : 'До ' + clock(items.at(-1).end)}</span>
          ${d !== dateKey() ? '<button data-s="home-today">Сегодня</button>' : following ?
            `<button data-open-date="${following}">Уроки ${shortDate(following)}${next}</button>` :
            `<button data-s="home-week">Вся неделя${next}</button>`}</div>` : '');
    }
    if (id === 'tasks' || id === 'pending') {
      const list = id === 'tasks' ? unfinished : pending();
      return widgetHead(id, list.length ? countTasks(list.length) : '') + (list.slice(0, limit).map((t) =>
        taskRow(t, id === 'pending' ? 'sent' : 'summary')).join('') ||
        empty(id === 'tasks' ? 'Нет заданий к сдаче' : 'Нет работ на проверке'));
    }
    if (id === 'grades')
      return widgetHead(id) + (grades.slice(0, limit).map(gradeRow).join('') || empty('Оценок пока нет'));
    if (id === 'average') {
      const names = [...new Set(grades.map((g) => g.subject))].slice(0, limit);
      return widgetHead(id, mean(grades)) + (names.map((name) =>
        `<button class="s-row" data-avg="${e(name)}">${subjectIcon(name)}<span class="s-text">${e(name)}</span>
          <b>${mean(grades.filter((g) => g.subject === name))}</b>${next}</button>`).join('') || empty('Оценок пока нет'));
    }
    const dates = weekOf(dateKey());
    const minutes = dates.map((d) => total(remaining(d)));
    const max = Math.max(1, ...minutes);
    return widgetHead(id, '≈ ' + duration(minutes.reduce((a, b) => a + b, 0))) +
      `<div class="s-chart">${dates.map((d, i) => `<button data-open-date="${d}" aria-label="${longDate(d)}, ${minutes[i]} мин">
        <small>${minutes[i] || '–'}</small><i style="--load:${minutes[i] / max}"></i>${week[i]}</button>`).join('')}</div>
        ${space >= 180 ? '<p class="hint">Минуты на несданные задания за неделю</p>' : ''}`;
  }
  function fitWidget(target, size) {
    const height = Math.floor(size);
    if (!target.isConnected || !height || target.dataset.height === String(height)) return;
    const focused = target.contains(document.activeElement) ? document.activeElement : null;
    target.dataset.height = height;
    target.innerHTML = widget(target.parentElement.dataset.widget, height);
    if (focused) {
      const key = Object.keys(focused.dataset)[0];
      const same = [...target.querySelectorAll('button')].find((b) => b.dataset[key] === focused.dataset[key]);
      (same || target.querySelector('button')).focus({ preventScroll: true });
    }
  }
  const fitWidgets = new ResizeObserver((entries) => {
    for (const { target, contentRect } of entries) fitWidget(target, contentRect.height);
  });
  function home() {
    if (demoMode && !homeDate && !classLessons(todayIndex()).length) homeDate = nextDay(dateKey()) || dateKey();
    layout ??= savedLayout();
    const list = draft || layout;
    const editing = !!draft;
    const full = list.length === widgetLimit;
    const edit = `<button class="s-pencil" data-s="edit" aria-label="Изменить дашборд" title="Изменить дашборд">${icon('edit')}<span>Виджеты</span></button>`;
    const controls = `<div class="s-actions"><button class="s-button" data-s="cancel" aria-label="Отмена">${icon('cancel')}<span>Отмена</span></button>
        <button class="btn" data-s="save" aria-label="Готово" ${list.length ? '' : 'disabled'}>${icon('save')}<span>Готово</span></button></div>`;
    return `${heading('Мой день', editing ? controls : edit, longDate(dateKey()))}
      ${!editing && data.meetings?.length ? `<a class="call-link" href="#diary">К администратору · ${meetingInfo(data.meetings[0])} ›</a>` : ''}
      ${editing ? `<div class="s-editbar"><button class="s-button" data-s="add">
        ${full ? 'Заменить виджет' : icon('plus') + 'Добавить виджет'}</button>
        <span class="hint" role="status">${list.length} из ${widgetLimit}</span><button class="s-link" data-s="default">Сбросить</button></div>` : ''}
      <div class="s-board ${editing ? 'editing' : ''}" data-count="${list.length}">
      ${list.map((id, i) => `<section class="s-paper s-widget" aria-label="${widgets[id][0]}" data-widget="${id}">
        ${editing ? `<div class="s-handles">
          <span class="s-grip" title="Перетащить" aria-hidden="true">${icon('grip')}<b>${widgets[id][0]}</b></span>
          <button data-move="-1" aria-label="Переместить выше · ${widgets[id][0]}" ${i === 0 ? 'disabled' : ''}>${icon('up')}</button>
          <button data-move="1" aria-label="Переместить ниже · ${widgets[id][0]}" ${i === list.length - 1 ? 'disabled' : ''}>${icon('down')}</button>
          <button data-remove="${id}" aria-label="Убрать · ${widgets[id][0]}">${icon('remove')}</button>
        </div>` : '<div class="s-content"></div>'}</section>`).join('')}
      </div>${!list.length ? '<div class="s-blank">Добавь хотя бы один виджет</div>' : ''}`;
  }
  function catalog(replace = '') {
    if (draft.length === widgetLimit && !replace) {
      return show(`<h2 id="modal-title">Какой виджет заменить?</h2>
        <p class="hint">На главной есть место для четырёх виджетов.</p>
        ${draft.map((id) => `<button class="s-row" data-replace="${id}">${icon(widgets[id][1])}
          <span class="s-text">${widgets[id][0]}</span>${next}</button>`).join('')}`);
    }
    show(`<h2 id="modal-title">${replace ? 'Вместо «' + widgets[replace][0] + '»' : 'Добавить виджет'}</h2>${Object.entries(widgets).filter(([id]) => !draft.includes(id))
      .map(([id, [name, glyph, desc]]) => `<button class="s-row" data-add="${id}" data-slot="${replace}">${icon(glyph)}
        <span class="s-text"><b>${name}</b><small>${desc}</small></span>${icon('plus')}</button>`).join('')}`);
  }
  function move(from, to) {
    if (!draft || from === to || to < 0 || from < 0 || to >= draft.length) return;
    const [id] = draft.splice(from, 1);
    draft.splice(to, 0, id);
    render();
    const focus = $('[data-widget="' + id + '"] [data-move]:enabled');
    focus?.focus({ preventScroll: true });
    focus?.scrollIntoView({ block: 'nearest' });
  }
  // Pointer capture works with a finger or a mouse. The arrow controls use the same ordering.
  function stopDrag() {
    if (!drag) return;
    cancelAnimationFrame(drag.frame);
    drag.source.classList.remove('moving');
    drag.target?.classList.remove('drop');
    drag.badge.remove();
    drag = null;
  }
  function track() {
    const { x, y, badge, target, source } = drag;
    const edge = innerWidth <= 760 ? 120 : 56;
    if (y < 58 || y > innerHeight - edge) window.scrollBy(0, y < 58 ? -10 : 10);
    const over = document.elementFromPoint(x, y)?.closest('[data-widget]');
    if (over !== target) {
      target?.classList.remove('drop');
      drag.target = over;
      if (over !== source) over?.classList.add('drop');
    }
    badge.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    drag.frame = requestAnimationFrame(track);
  }
  document.addEventListener('pointerdown', (ev) => {
    if (!draft || !ev.target.closest('.s-grip') || ev.button !== 0 || drag) return;
    const source = ev.target.closest('[data-widget]');
    const badge = document.createElement('span');
    badge.className = 's-dragging';
    badge.textContent = widgets[source.dataset.widget][0];
    document.body.append(badge);
    source.classList.add('moving');
    drag = { source, badge, pointer: ev.pointerId, x: ev.clientX, y: ev.clientY };
    source.setPointerCapture(ev.pointerId);
    track();
  });
  document.addEventListener('pointermove', (ev) => {
    if (ev.pointerId === drag?.pointer) Object.assign(drag, { x: ev.clientX, y: ev.clientY });
  });
  document.addEventListener('pointerup', (ev) => {
    if (ev.pointerId !== drag?.pointer) return;
    const to = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-widget]');
    const from = draft.indexOf(drag.source.dataset.widget);
    stopDrag();
    if (to) move(from, draft.indexOf(to.dataset.widget));
  });
  document.addEventListener('lostpointercapture', stopDrag);
  window.addEventListener('blur', stopDrag);
  document.addEventListener('keydown', (ev) => {
    const activeDate = ev.target.dataset?.date;
    if (activeDate && ev.target.closest('.s-dates') && !ev.altKey && !ev.metaKey && !ev.ctrlKey) {
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[ev.key];
      if (step) {
        ev.preventDefault();
        const nextDate = shift(activeDate, step);
        if (page() === 'day') homeDate = nextDate;
        else chosen = nextDate;
        render();
        $('.s-dates [aria-pressed=true]').focus({ preventScroll: true });
        return;
      }
    }
    if (ev.key === 'Escape' && draft && !$('#sheet').open) {
      if (drag) return stopDrag();
      draft = null;
      render();
    }
  });

  function openSchedule(date, mode = 'day') {
    chosen = date;
    view = mode;
    if (page() === 'schedule') render();
    else location.hash = 'schedule';
  }
  function click(b) {
    const { date, shift: delta, openDate, period, move: by, remove, add, widgetLink, avg, s } = b.dataset;
    if (period) detail(period, b.dataset.when);
    else if (b.dataset.due) {
      const list = remaining(b.dataset.due);
      show(`<p class="meta">К сдаче · ≈ ${duration(total(list))}</p><h2 id="modal-title">${longDate(b.dataset.due)}</h2>
        ${list.map((t) => taskRow(t, 'date')).join('')}`);
    }
    else if (openDate) openSchedule(openDate);
    else if (avg || widgetLink) {
      if (avg || ['grades', 'average'].includes(widgetLink)) {
        journal = avg || '';
        month = '';
        location.hash = 'diary';
      } else if (widgetLink === 'tasks' || widgetLink === 'pending') {
        work = widgetLink === 'tasks' ? 'todo' : 'sent';
        subject = search = '';
        location.hash = 'tasks';
      } else openSchedule(widgetLink === 'load' ? dateKey() : homeDate || dateKey(), widgetLink === 'load' ? 'week' : 'day');
    } else if (by) {
      const i = draft.indexOf(b.closest('[data-widget]').dataset.widget);
      move(i, i + Number(by));
    } else if (s === 'pick') picker();
    else if (s === 'add') catalog();
    else if (b.dataset.replace) catalog(b.dataset.replace);
    else if (s === 'home-week') openSchedule(homeDate || dateKey(), 'week');
    else {
      if (date && page() === 'day') homeDate = date;
      else if (date) chosen = date;
      else if (delta) chosen = shift(chosen || dateKey(), Number(delta));
      else if (b.dataset.view) view = b.dataset.view;
      else if (b.dataset.work) work = b.dataset.work;
      else if (s === 'today') chosen = '';
      else if (s === 'home-today') homeDate = dateKey();
      else if (s === 'clear') {
        subject = search = '';
        work = 'all';
      } else if (s === 'edit') draft = [...layout];
      else if (s === 'default') draft = [...initial];
      else if (s === 'cancel') draft = null;
      else if (s === 'save' && draft?.length) {
        layout = draft;
        draft = null;
        try {
          localStorage.setItem(layoutKey(), JSON.stringify(layout));
          notify('Виджеты сохранены');
        } catch {
          notify('Нет доступа к хранилищу. Виджеты сохранятся только до перезагрузки.');
        }
      } else if (remove) draft = draft.filter((id) => id !== remove);
      else if (add && draft && Object.hasOwn(widgets, add) && !draft.includes(add)) {
        const slot = draft.indexOf(b.dataset.slot);
        if (slot !== -1) draft[slot] = add;
        else if (draft.length < widgetLimit) draft.push(add);
        else return true;
        $('#sheet').close();
      } else return false;
      render();
      if (add) $('[data-widget="' + add + '"]').scrollIntoView({ block: 'nearest' });
      if (s === 'save' || s === 'cancel') $('[data-s="edit"]').focus();
      if (s === 'edit') $('[data-s="add"]:enabled, [data-s="default"]').focus({ preventScroll: true });
    }
    return true;
  }
  document.addEventListener('change', ({ target }) => {
    if (target.id === 's-subject') subject = target.value;
    else if (target.id === 's-journal') journal = target.value;
    else if (target.id === 's-month') month = target.value;
    else return;
    render();
  });
  document.addEventListener('input', ({ target }) => {
    if (target.id !== 's-search') return;
    search = target.value;
    $('#s-results').innerHTML = taskList();
  });

  function leavePage() {
    stopDrag();
    fitWidgets.disconnect();
    draft = null;
  }
  function reset() {
    leavePage();
    layout = mine = due = unfinished = grades = null;
    chosen = homeDate = search = subject = month = journal = '';
    view = 'day';
    work = 'todo';
  }
  const menu = { day: 'Главная', schedule: 'Расписание', tasks: 'Задания', diary: 'Журнал' };
  const views = { day: home, schedule: scheduleView, tasks: tasksView, diary: journalView };
  let lastDay, lastMinute;
  function renderStudent(current) {
    stopDrag();
    collect();
    lastDay = dateKey();
    lastMinute = nowMinutes();
    if (!currentClass().subjects.includes(subject)) subject = '';
    if (!currentClass().subjects.includes(journal)) journal = '';
    const focus = document.activeElement;
    const keepFocus = focus.closest('main') && focus !== $('#main');
    document.title = menu[current] + ' · School System';
    $('nav').innerHTML = Object.entries(menu).map(([key, name]) =>
      `<a href="#${key}" ${key === current ? 'aria-current="page"' : ''}>${icon(key)}<span>${name}</span>
      ${key === 'tasks' && unfinished.length ? `<small>${unfinished.length}</small>` : ''}</a>`).join('');
    const table = $('.s-table');
    const scroll = table && [table.scrollLeft, table.scrollTop];
    fitWidgets.disconnect();
    $('#main').innerHTML = views[current]();
    const cards = [...document.querySelectorAll('.s-board .s-content')];
    const heights = cards.map((node) => node.getBoundingClientRect().height);
    cards.forEach((node, i) => {
      fitWidget(node, heights[i]);
      fitWidgets.observe(node);
    });
    if (scroll && !focus.matches('#s-journal,#s-month')) $('.s-table')?.scrollTo(...scroll);
    if (keepFocus) {
      const key = Object.keys(focus.dataset)[0];
      const match = focus.id ? document.getElementById(focus.id) :
        key && [...document.querySelectorAll('main button')].find((b) => b.dataset[key] === focus.dataset[key]);
      match?.focus({ preventScroll: true });
      if (match?.type === 'search') match.setSelectionRange(focus.selectionStart, focus.selectionEnd);
    }
  }
  function tick() {
    if (!isStudent() || document.hidden || drag || $('#sheet').open || busy) return;
    if (dateKey() !== lastDay) {
      if (chosen === lastDay) chosen = '';
      homeDate = '';
      render();
    } else if (lastMinute !== nowMinutes() && ['day', 'schedule'].includes(page())) render();
  }
  setInterval(tick, 5000);
  document.addEventListener('visibilitychange', tick);
  document.querySelector('#sheet').addEventListener('close', tick);
  return { render: renderStudent, click, reset, leavePage };
})();
