'use strict';
const dateKey = (offset = 0) => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
};
const subjects = {
  Геометрия: '#243ea6',
  'Русский язык': '#a64231',
  Биология: '#318258',
  Физика: '#cd8d25',
  'Английский язык': '#8569a5',
  Литература: '#917358',
  Алгебра: '#54658b',
  История: '#885744',
};

const statusOf = (task, submission) =>
  submission?.review
    ? submission.review.grade === 2
      ? 'На доработке'
      : submission.review.grade
        ? 'Проверено'
        : 'На доработке'
    : submission
      ? 'На проверке'
      : task.due < dateKey()
        ? 'Просрочено'
        : 'К сдаче';
