'use strict';
// A complete in-memory class, active only on explicit demo entry. No API, account or file uploads.
function demoClassroom() {
  const names = [
    'Алгебра',
    'Русский язык',
    'Мышление',
    'Физика',
    'Биология',
    'Английский язык',
    'Литература',
    'История',
  ];
  const profile = (name, id, role, subject) => ({
    name,
    id,
    role,
    subject,
    revision: id,
    theme: 'system',
    accent: 'blue',
  });
  const pupils = [
    'Маша Иванова',
    'Лев Котов',
    'Ира Лескова',
    'Глеб Ветров',
    'Лиза Орлова',
    'Ваня Фомин',
    'Соня Белова',
    'Миша Волков',
  ].map((name, i) => ({
    ...profile(name, 'demo-s' + i, 'student'),
    notices: {
      enabled: true,
      quiet: true,
      from: '22:00',
      to: '08:00',
      tasks: true,
      lessons: true,
      grades: true,
      deadlines: true,
      debts: true,
    },
  }));
  const teachers = [
    'Анна Сергеевна',
    'Ольга Ильинична',
    'Андрей Олегович',
    'Сергей Петрович',
    'Елена Львовна',
    'Ирина Романовна',
    'Алексей Игоревич',
    'Нина Андреевна',
  ].map((name, i) => profile(name, 'demo-t' + i, 'teacher', names[i]));
  const people = [...pupils, ...teachers];
  let me = pupils[0],
    counter = 0;
  const id = () => 'lesson-demo-' + ++counter;
  const day = (offset) => dateKey(offset) + 'T11:30:00+03:00';
  const now = () => new Date().toISOString();
  const rooms = ['207', '305', 'Коворкинг', '109', '202', '301', '204', '302'];
  const times = ['08:30', '09:25', '10:30', '11:30', '12:35', '13:30'];
  const lessons = [
    [0, 1, 2, 3, 4, 5],
    [4, 0, 6, 5, 7, 2],
    [1, 2, 3, 4, 0, 6],
    [2, 7, 5, 6, 0, 3],
    [6, 4, 0, 1, 7, 5],
  ].flatMap((row, day) =>
    row.map((n, i) => ({
      day,
      time: times[i],
      subject: names[n],
      room: rooms[n],
      id: id(),
      revision: id(),
      // Stagger electives and free periods for each pupil.
      except: i === 0 ? [day + 1] : i === 5 ? [day, (day + 5) % 8] : i === 3 && day === 2 ? [6] : [],
    })),
  );
  const tasks = [
    [
      'Линейные уравнения',
      'Реши уравнение 3x + 5 = 20. Запиши проверку.',
      20,
      0,
      'x = 5. Проверка: 3 · 5 + 5 = 20.',
    ],
    [
      'Причастный оборот',
      'Составь два предложения с причастным оборотом.',
      15,
      1,
      'Книга, лежащая на столе, принадлежит мне. Снег, выпавший ночью, уже растаял.',
    ],
    [
      'Факт или мнение',
      'Запиши одно наблюдение о школе и одну его интерпретацию.',
      10,
      1,
      'В классе два окна. Мне кажется, что в классе светло.',
    ],
    [
      'Плотность вещества',
      'Определи плотность кубика массой 54 г и объёмом 20 см³.',
      20,
      -1,
      '54 / 20 = 2,7 г/см³.',
    ],
    [
      'Строение клетки',
      'Назови три части растительной клетки и их функции.',
      20,
      -2,
      'Оболочка защищает клетку, в цитоплазме идут реакции, ядро хранит ДНК.',
    ],
    [
      'My school day',
      'Опиши школьное утро двумя предложениями.',
      15,
      -1,
      'I go to school at eight. My first class is maths.',
    ],
    [
      'Портрет героя',
      'Охарактеризуй героя рассказа. Приведи пример его поступка.',
      25,
      -2,
      'Герой внимателен к друзьям. Он остался после уроков, чтобы помочь товарищу.',
    ],
    [
      'Средневековые города',
      'Назови две причины роста городов в Средние века.',
      15,
      -3,
      'Развитие торговли и ремёсел.',
    ],
  ];
  const work = tasks.map(([title, body, minutes, offset], n) => ({
    id: id(),
    revision: id(),
    title,
    body,
    minutes,
    due: dateKey(offset),
    authorName: teachers[n].name,
    authorId: teachers[n].id,
    subject: names[n],
    files: [],
  }));
  const marks = [],
    submissions = [];
  const reassess = (teacher, grade, comment, at = now()) => ({ name: teacher.name, grade, comment, at });
  for (const [i, pupil] of pupils.entries()) {
    const studentId = pupil.id,
      name = pupil.name;
    for (const [n, t] of work.entries()) {
      const score = [5, 4, 5, 3, 5, 4, 4, 5][(i + n) % 8];
      marks.push({
        id: id(),
        revision: id(),
        studentId,
        name,
        subject: t.subject,
        authorId: t.authorId,
        authorName: t.authorName,
        grade: score,
        day: dateKey(-n),
        title: ['Самостоятельная работа', 'Устный ответ', 'Практикум', 'Лабораторная работа'][n % 4],
        comment: score === 5 ? 'Отличная работа. Все этапы решения на месте.' : 'Повтори примеры из конспекта.',
      });
      if ((n < 3 && i % 3 !== 2) || (n === 7 && i % 2 === 0)) continue;
      const at = day(Math.min(0, tasks[n][3]));
      const redo = n === 5 && i % 3 === 0;
      const review =
        n === 3 || n < 3
          ? null
          : redo
            ? reassess(teachers[n], 2, 'Добавь ещё одно предложение о первом уроке.', at)
            : reassess(teachers[n], score, 'Зачтено. Ход рассуждений верный.', at);
      submissions.push({
        taskId: t.id,
        studentId,
        name,
        text: redo ? 'I go to school at eight.' : tasks[n][4],
        at,
        review,
        revision: id(),
        files: [],
      });
    }
  }
  const blobs = new Map();
  function attachments(files, old, clear) {
    if (!files.length && !clear) return old?.files || [];
    for (const file of old?.files || []) blobs.delete(file.id);
    return files.map((file) => {
      const key = id();
      blobs.set(key, file);
      return { id: key, name: file.name, size: file.size, type: file.type };
    });
  }
  function remove(list, item) {
    const i = list.indexOf(item);
    if (i < 0) throw Error('Обнови демо-класс.');
    list.splice(i, 1);
    for (const file of item.files || []) blobs.delete(file.id);
  }
  return {
    people,
    choose() {},
    switchProfile(key) {
      me = people.find((p) => p.id === key) || me;
    },
    async open() {
      const teacher = me.role === 'teacher';
      const assigned = teacher ? [me.subject] : names;
      const tasks = work.filter((t) => assigned.includes(t.subject));
      const mine = (x) => teacher || x.studentId === me.id;
      return {
        me: { ...me },
        classId: '7',
        classes: [{ name: '7', subjects: assigned }],
        students: teacher ? pupils.map(({ id, name }) => ({ id, name })) : [],
        lessons: lessons.filter((l) => teacher || !l.except?.includes(pupils.indexOf(me))),
        tasks,
        marks: marks.filter((g) => mine(g) && assigned.includes(g.subject)),
        submissions: submissions.filter((s) => mine(s) && tasks.some((t) => t.id === s.taskId)),
      };
    },
    async readFile(key) {
      return blobs.get(key);
    },
    async call(action, { payload }, files = []) {
      const p = JSON.parse(payload);
      if (action === 'settings') return Object.assign(me, p);
      if (action === 'notices') {
        me.notices = p;
        return;
      }
      const teacher = me.role === 'teacher';
      const task = work.find((t) => t.id === (p.taskId || p.id));
      const studentId = teacher ? p.studentId : me.id;
      const answer = submissions.find((a) => a.taskId === p.taskId && a.studentId === studentId);
      if (!teacher && task && ['send', 'withdraw'].includes(action)) {
        if (action === 'withdraw') return remove(submissions, answer);
        const row = {
          taskId: p.taskId,
          studentId,
          name: me.name,
          text: p.text,
          revision: id(),
          at: now(),
          review: null,
          files: attachments(files, answer, p.clearFiles),
        };
        if (answer) Object.assign(answer, row);
        else submissions.push(row);
        return;
      }
      if (!teacher) throw Error('Открой профиль учителя.');
      if (action === 'review' && answer && task?.subject === me.subject) {
        answer.review = reassess(me, p.grade, p.comment);
        answer.revision = id();
        return;
      }
      if (action === 'delete' && task?.subject === me.subject) {
        for (const a of submissions.filter((a) => a.taskId === p.id)) remove(submissions, a);
        return remove(work, task);
      }
      const list = { mark: marks, removeMark: marks, task: work, lesson: lessons, removeLesson: lessons }[
        action
      ];
      if (!list) throw Error('Действие недоступно в демо-классе.');
      const old = list.find((x) => x.id === p.id);
      if ((old && old.subject !== me.subject) || (p.subject && p.subject !== me.subject))
        throw Error('Выбери учителя этого предмета.');
      if (action.startsWith('remove')) return remove(list, old);
      const item = { ...p, id: old?.id || id(), revision: id(), authorId: me.id, authorName: me.name };
      if (list === work) item.files = attachments(files, old, p.clearFiles);
      if (list === marks) item.name = pupils.find((x) => x.id === studentId).name;
      if (old) Object.assign(old, item);
      else list.push(item);
    },
  };
}
