'use strict';

const fivePoint = (n) => (n < 50 ? 2 : n < 66 ? 3 : n < 85 ? 4 : 5);
const scoreLabel = (n, legacy = false) =>
  legacy ? n + ' · прежняя шкала' : n == null ? 'Пропуск · точка' : n + ' из 100 · оценка ' + fivePoint(n);
const counted = (g) => !g.legacy && g.grade != null;
function meanScore(list) {
  const scores = list.filter(counted);
  return scores.length
    ? (scores.reduce((sum, g) => sum + g.grade, 0) / scores.length).toLocaleString('ru-RU', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 2,
      })
    : '—';
}
const lastScore = (s) => s?.score ?? s?.review?.grade;
const hasDot = (task, s) =>
  lastScore(s) != null ? lastScore(s) < 50 : s ? !!s.missed : task.due < dateKey();

function dotsFor(id) {
  const rows = [];
  const mine = new Map(data.submissions.filter((a) => a.studentId === id).map((a) => [a.taskId, a]));
  for (const task of data.tasks) {
    const s = mine.get(task.id);
    if (hasDot(task, s))
      rows.push({
        task: task.id,
        subject: task.subject,
        title: task.title,
        status: s && !s.review ? 'На проверке' : lastScore(s) == null ? 'Пропуск' : lastScore(s) + ' из 100',
      });
  }
  for (const g of data.marks) {
    if (g.studentId === id && !g.legacy && (g.grade == null || g.grade < 50))
      rows.push({ ...g, status: g.grade == null ? 'Пропуск' : g.grade + ' из 100' });
  }
  return rows;
}
function dotsPanel(id) {
  const dots = dotsFor(id);
  if (!dots.length) return '';
  return `<details class="school-panel"><summary>Точки · ${dots.length}</summary>
    <p class="hint">${teacher() ? 'Внеси результат пересдачи в ту же работу.' : 'Сдай пропущенную работу или исправь результат. Если работа была на уроке, договорись с учителем о пересдаче.'} Точка закроется от 50 баллов включительно.</p>
    ${dots
      .map(
        (g) => `<button class="school-line" ${g.task ? 'data-task' : 'data-mark'}="${e(g.task || g.id)}">
      <span><b>${e(g.title)}</b><small>${e(g.subject)} · ${g.task ? 'Задание' : 'На уроке'}</small></span>
      <strong>${e(g.status)}</strong></button>`,
      )
      .join('')}</details>`;
}

function parseWeek(text) {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((line) => line.trim());
  if (!lines.length || lines.length > 101 || text.length > 30000)
    throw Error('Вставь расписание на одну неделю, до 100 строк.');
  const sep = lines[0].includes('\t') ? '\t' : lines[0].includes(';') ? ';' : ',';
  const cells = (line) => {
    const result = [];
    let quoted = false,
      field = '';
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"' && quoted && line[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = !quoted;
      else if (c === sep && !quoted) {
        result.push(field.trim());
        field = '';
      } else field += c;
    }
    if (quoted) throw Error('Проверь кавычки. Один урок должен занимать одну строку.');
    return result.concat(field.trim());
  };
  const dayIndex = (raw) => {
    const s = raw.toLowerCase().replace(/\.$/, '');
    return ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'].findIndex(
      (d, i) => [d, week[i].toLowerCase(), String(i + 1)].includes(s),
    );
  };
  const header = cells(lines[0]);
  const matrix =
    header.length >= 2 && header.slice(1).every((v) => dayIndex(v) >= 0) && dayIndex(header[0]) < 0;
  const lessons = [],
    slots = new Set();
  const add = (day, raw, subject, room = '', line) => {
    const m = /^([01]?\d|2[0-3])[:.]([0-5]\d)(?:\s*[-–—]\s*\d{1,2}:\d\d)?$/.exec(raw);
    if (
      day < 0 ||
      !m ||
      /[\x00-\x1f\uFFFD]/.test(subject + room) ||
      !subject ||
      subject.length > 60 ||
      room.length > 40
    )
      throw Error(`Строка ${line}. Проверь день, время, предмет (до 60 знаков) и кабинет (до 40).`);
    const time = m[1].padStart(2, '0') + ':' + m[2];
    if (slots.has(day + time)) throw Error(`${week[day]}, ${time} · два урока в одно время.`);
    slots.add(day + time);
    lessons.push({ day, time, subject, room });
  };
  lines.forEach((line, i) => {
    if (!i && (matrix || /^(день|день недели|day)$/i.test(header[0]))) return;
    const r = cells(line);
    if (matrix) {
      if (r.length > header.length) throw Error('Лишний столбец в строке ' + (i + 1));
      r.slice(1).forEach((cell, j) => {
        if (cell && !/^[-–—]$/.test(cell)) add(dayIndex(header[j + 1]), r[0], cell, '', i + 1);
      });
    } else {
      if (r.length < 3 || r.length > 4) throw Error(`Строка ${i + 1}. Нужны три или четыре столбца.`);
      add(dayIndex(r[0]), r[1], r[2], r[3], i + 1);
    }
  });
  if (!lessons.length || lessons.length > 100) throw Error('В неделе должно быть от 1 до 100 уроков.');
  return lessons.sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));
}

function weekForm() {
  const lines = (list) =>
    list
      .map((l) =>
        [week[l.day], l.time, l.subject, l.room]
          .map((v) => (/["\t]/.test(v) ? '"' + v.replaceAll('"', '""') + '"' : v))
          .join('\t'),
      )
      .join('\n');
  show(`<h2 id="modal-title">Моя неделя</h2>
    <p class="hint">Скопируй ячейки из Google Таблиц или загрузи CSV или TSV. Публиковать таблицу не нужно.</p>
    <form id="personal-form">
      <label>День, время (мск), предмет и кабинет<textarea name="rows" rows="7" maxlength="30000" placeholder="Пн&#9;08:30&#9;Мышление&#9;207" required>${e(lines(data.lessons))}</textarea></label>
      <p class="hint">Разделяй столбцы табуляцией или точкой с запятой. Кабинет можно пропустить. Подойдёт и таблица с временем слева и днями недели в первой строке.</p>
      <label>Файл таблицы<input type="file" accept=".tsv,.csv,.txt" name="table"></label>
      <div class="actions"><button type="button" class="link" id="example-week">Пример</button>
        ${data.template?.length ? '<button type="button" class="link" id="template-week">Взять шаблон класса</button>' : ''}
        <button type="button" class="link" id="reset-week">Вернуть исходное</button></div>
      <div id="preview-week"></div><button class="btn">Проверить расписание</button>
    </form>`);
  const form = $('#personal-form'),
    box = form.elements.rows,
    preview = $('#preview-week');
  const submit = form.querySelector('.btn');
  const reset = () => {
    form.pending = null;
    preview.replaceChildren();
    submit.textContent = 'Проверить расписание';
    $('#error').textContent = '';
  };
  const set = (value) => {
    reset();
    box.value = value;
    form.elements.table.value = '';
  };
  box.oninput = reset;
  $('#example-week').onclick = () => set('Пн;08:30;Мышление;207\nВт;10:30;Физика;109');
  $('#reset-week').onclick = () => set(lines(data.lessons));
  if ($('#template-week')) $('#template-week').onclick = () => set(lines(data.template));
  form.elements.table.onchange = () =>
    guarded(async () => {
      const file = form.elements.table.files[0];
      if (!file) return;
      reset();
      if (file.size > 128000) throw Error('Выбери файл до 128 КБ.');
      box.value = await file.text();
      if (box.value.includes('\uFFFD')) throw Error('Сохрани файл в кодировке UTF-8.');
    });
  form.preview = () => {
    const lessons = parseWeek(box.value);
    preview.innerHTML = `<h3>Уроков за неделю · ${lessons.length}</h3>${lessons
      .map(
        (l) =>
          `<div class="school-line"><b>${week[l.day]} ${l.time}</b><span>${e(l.subject)} ${e(l.room)}</span></div>`,
      )
      .join('')}
      <p class="hint">Новая неделя заменит только твоё расписание. Занятия повторяются каждую неделю.</p>`;
    form.pending = lessons;
    submit.textContent = 'Сохранить мою неделю';
    preview.scrollIntoView({ block: 'start' });
  };
  form.revision = data.weekRevision ?? null;
}

const meetingInfo = (c) =>
  `${e(c.subject)} · ${dateLabel(c.day, { weekday: 'short', day: 'numeric', month: 'long' })}, ${e(c.bell)} мск · ${e(c.room)}`;
function meetingPanel() {
  const calls = data.meetings || [];
  const candidates = (data.candidates || []).filter(
    (x) => !calls.some((c) => c.studentId === x.studentId && c.subject === x.subject),
  );
  if (!calls.length && !candidates.length) return '';
  const name = (c) => e(data.students.find((x) => x.id === c.studentId)?.name || 'Ученик');
  return `<section class="school-panel"><h2>${admin() ? 'Вызовы к администратору' : 'К администратору'}</h2>
    ${calls
      .map(
        (c) => `<button class="school-line" data-meeting="${e(c.id)}"><span>
      ${admin() ? '<b>' + name(c) + '</b>' : ''}${meetingInfo(c)}</span>
      <strong>${c.explanation ? 'Объяснительная' : admin() ? 'Ожидает ответа' : 'Написать'}</strong></button>`,
      )
      .join('')}
    ${candidates
      .map(
        (c) => `<button class="school-line" data-candidate="${data.candidates.indexOf(c)}">
      <span><b>${name(c)}</b>${e(c.subject)} · ${c.score.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} из 100</span><strong>Назначить</strong></button>`,
      )
      .join('')}</section>`;
}
function meetingForm(c) {
  if (!c) return;
  const head = `<h2 id="modal-title">${admin() ? e(data.students.find((x) => x.id === c.studentId)?.name || 'Ученик') : 'Вызов к администратору'}</h2>`;
  if (admin()) {
    const candidate = data.candidates.find((x) => c.subject === x.subject && c.studentId === x.studentId);
    show(
      head +
        `<p class="detail-meta">${c.id ? meetingInfo(c) : e(c.subject)}</p>
      ${c.id ? `<h3>Объяснительная</h3><p class="prose">${e(c.explanation || 'Пока нет ответа.')}</p>` : ''}
      <form id="meeting-form">
        ${
          candidate
            ? `<p class="hint">Средний балл по предмету за всё время — ${candidate.score.toLocaleString('ru-RU')}. Выбери перемену, обычно во вторник или среду.</p>
          <label>Дата<input type="date" name="day" value="${e(c.day)}" required></label>
          <label>Начало перемены, мск<input type="time" name="bell" value="${e(c.bell)}" required></label>
          <label>Место встречи<input name="room" maxlength="60" value="${e(c.room)}" required></label>
          <button class="btn">${c.id ? 'Перенести встречу' : 'Назначить встречу'}</button>`
            : '<p class="hint">Балл больше не требует вызова или ученик сменил класс.</p>'
        }
        ${c.id ? '<button type="button" class="link" data-action="closeMeeting">Закрыть вызов</button>' : ''}
      </form>`,
    );
    $('#meeting-form').record = c;
  } else {
    show(
      head +
        `<p class="detail-meta">${meetingInfo(c)}</p><p class="hint">Заранее объясни, почему балл по предмету ниже 50. В назначенную перемену подойди к администратору.</p>
      <form id="explain-form"><label>Объяснительная<textarea name="explanation" rows="6" maxlength="4000" required>${e(c.explanation)}</textarea></label>
      <button class="btn">${c.explanation ? 'Обновить объяснительную' : 'Отправить администратору'}</button></form>`,
    );
    $('#explain-form').record = c;
  }
}
