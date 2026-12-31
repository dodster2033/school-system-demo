'use strict';
// Deadlines, bells and scheduled notices share the school clock.
const schoolClock = new Intl.DateTimeFormat('sv-SE', {
  timeZone:'Europe/Moscow', year:'numeric', month:'2-digit', day:'2-digit',
  hour:'2-digit', minute:'2-digit', hourCycle:'h23',
});
const schoolNow = (date = new Date()) => {
  const values = Object.fromEntries(schoolClock.formatToParts(date).map(x => [x.type, x.value]));
  return new Date(+values.year, +values.month - 1, +values.day, +values.hour, +values.minute);
};
const dateKey = (offset = 0) => {
  const d = schoolNow();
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
    ? submission.review.grade >= 50 ? 'Проверено' : 'На доработке'
    : submission
      ? 'На проверке'
      : task.due < dateKey()
        ? 'Просрочено'
        : 'К сдаче';
