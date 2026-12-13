'use strict';
const $=s=>document.querySelector(s);
const escapeText=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const e=escapeText;
const dateLabel=(v,options={day:'numeric',month:'long'})=>new Date(v.length===10?v+'T12:00:00':v).toLocaleDateString('ru-RU',options);
const prettyDate=v=>v===dateKey()?'сегодня':v===dateKey(1)?'завтра':dateLabel(v);
const tabs={day:'Сегодня',tasks:'Задания',schedule:'Расписание',diary:'Дневник'};
const icons={
  day:'<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4m8-4v4M4 10h16"/>',
  tasks:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/>',
  schedule:'<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4m8-4v4M4 10h16m-11 4h1m4 0h1m-6 3h1m4 0h1"/>',
  diary:'<path d="M12 6.5C9.3 4.2 6 4 3.5 5.2v13.2c3-1.2 6-1 8.5 1.3 2.5-2.3 5.5-2.5 8.5-1.3V5.2C18 4 14.7 4.2 12 6.5Zm0 0v13.2"/>'
};
const week=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
const todayIndex=()=> (new Date().getDay()+6)%7;
let data,role='student',filter='Все',selectedDay=todayIndex()>4?0:todayIndex(),messageTimer,opened=null,edit=false,busy=false;
try{role=localStorage.getItem('polya-role')==='teacher'?'teacher':'student'}catch{}
const teacher=()=>role==='teacher';
const page=()=>Object.hasOwn(tabs,location.hash.slice(1))?location.hash.slice(1):'day';
const tasks=()=>data.tasks.filter(t=>t.classId==='7А').sort((a,b)=>a.due.localeCompare(b.due));
const sub=id=>data.submissions.find(s=>s.taskId===id && s.studentId==='masha');
const label=t=>statusOf(t,sub(t.id));
function notify(text){$('.toast').textContent=text;clearTimeout(messageTimer);messageTimer=setTimeout(()=>$('.toast').textContent='',3500)}
function row(t,grade=false){
  const s=sub(t.id),status=label(t);
  const tone = {'К сдаче':'open','Просрочено':'late','На проверке':'pending','Проверено':'done'}[status];
  return `<button class="row" data-task="${e(t.id)}"><span class="subject-icon" aria-hidden="true" style="--subject:${subjects[t.subject]||'#65687d'}">${e(t.subject.slice(0,1))}</span><span class="row-body"><small>${e(t.subject)}</small><strong>${e(t.title)}</strong></span><span class="status" data-tone="${tone}">${grade?`<b class="grade">${e(s.review.grade)}</b>`:`<span>${status}</span>`}<small>${grade?dateLabel(s.review.at):'до '+dateLabel(t.due)}</small></span></button>`;
}
const empty=s=>`<p class="empty">${s}</p>`;
let weekShift=todayIndex()>4?1:0;
const selectedDate=day=>dateKey(weekShift*7+day-todayIndex());
const dayLoad=day=>tasks().filter(t=>t.due===selectedDate(day)&&!sub(t.id)).reduce((n,t)=>n+(t.minutes||20),0);
function weekStrip(){
  const m=selectedDate(0),sun=selectedDate(6);
  const title=(m.slice(0,7)===sun.slice(0,7)?Number(m.slice(-2)):dateLabel(m))+' — '+dateLabel(sun);
  return `<div class="week-title"><b>${title}</b><div><button data-week="-1" aria-label="Предыдущая неделя">‹</button><button data-week="1" aria-label="Следующая неделя">›</button></div></div>
    <div class="days">${week.map((name,i)=>{
      const date=selectedDate(i), minutes=dayLoad(i);
      return `<button class="daybutton" data-day="${i}" aria-pressed="${i===selectedDay}" aria-label="${dateLabel(date)}, ДЗ ${minutes} мин" ${date===dateKey()?'aria-current="date"':''}><span>${name}</span><b>${Number(date.slice(-2))}</b><i class="${!minutes?'zero':minutes>60?'heavy':''}" style="width:${minutes?Math.min(31,6+minutes/3):6}px"></i></button>`;
    }).join('')}</div>
    <div class="load-label">ДЗ к этой дате <b>${dayLoad(selectedDay)?'≈ '+dayLoad(selectedDay)+' мин':'нет несданных работ'}</b></div>`;
}
const classLessons=day=>data.lessons.filter(l=>l.day===day&&l.classId==='7А').sort((a,b)=>a.time.localeCompare(b.time));
const timeMinutes=time=>Number(time.slice(0,2))*60+Number(time.slice(3,5));
const nowMinutes=()=>new Date().getHours()*60+new Date().getMinutes();
function lessonList(day){
  const items=classLessons(day);
  const today=selectedDate(day)===dateKey();
  const current=today?items.find(l=>timeMinutes(l.time)+45>nowMinutes()):null;
  return items.length?items.map(l=>{
    const active=current===l, past=selectedDate(day)<dateKey()||(today&&timeMinutes(l.time)+45<=nowMinutes());
    return `<div class="lesson ${active?'current':past?'past':''}"><time>${e(l.time)}</time><i aria-hidden="true"></i><b>${e(l.subject)}${active?'<em>'+(timeMinutes(l.time)>nowMinutes()?'Следующий урок':'Идёт урок')+'</em>':''}</b><small>каб. ${e(l.room)}</small>${teacher()&&page()==='schedule'?`<button class="link" data-lesson="${e(l.id)}" aria-label="Изменить урок ${e(l.subject)} в ${e(l.time)}">Изменить</button>`:''}</div>`;
  }).join(''):empty('В этот день уроков нет.');
}
function dayView(){
  const open=tasks().filter(t=>!sub(t.id)),pending=tasks().filter(t=>label(t)==='На проверке');
  const weekend=todayIndex()>4;
  const beforeEnd=classLessons(todayIndex()).some(l=>timeMinutes(l.time)+45>nowMinutes());
  const firstSchedule=!teacher()&&(weekend||beforeEnd);
  const list=teacher()?pending:open;
  const heading=teacher()?'День учителя':weekend?'Планы на неделю':beforeEnd?'Мой день':'После уроков';
  const date=selectedDate(selectedDay);
  const agenda=`<section class="schedule-panel"><div class="sectionhead"><h2>Расписание</h2><a href="#schedule">Подробнее</a></div>${weekStrip()}<h3>Уроки · ${prettyDate(date)}</h3>${lessonList(selectedDay)}</section>`;
  const due=tasks().filter(t=>t.due===date&&!sub(t.id));
  const others=list.filter(t=>teacher()||t.due!==date);
  const homework=`<section class="homework">
    <div class="sectionhead"><h2>${teacher()?'На проверке':'Задания'}</h2><a href="#tasks">Все задания</a></div>
    ${!teacher()&&due.length?`<h3>К сроку · ${prettyDate(date)}</h3>${due.map(t=>row(t)).join('')}`:''}
    ${!teacher()&&others.length?`<h3>${due.length?'Остальные задания':'Ближайшие сроки'}</h3>`:''}
    ${others.slice(0,5).map(t=>row(t)).join('')}${!list.length?empty(teacher()?'Все работы проверены.':'Все задания сданы.'):''}
    ${teacher()?'<button class="btn issue" data-action="create">Выдать задание</button>':''}
    ${!teacher()&&pending.length?`<h3>На проверке</h3>${pending.slice(0,2).map(t=>row(t)).join('')}`:''}</section>`;
  return `<h1>${heading}</h1><p class="lead date-lead">${dateLabel(dateKey(),{weekday:'long',day:'numeric',month:'long'})} · ${teacher()?'Анна Кузнецова':'Маша Иванова'} · 7А</p><div class="columns">${firstSchedule?agenda+homework:homework+agenda}</div>`;
}
function scheduleView(){
  const due=tasks().filter(t=>t.due===selectedDate(selectedDay)&&!sub(t.id));
  return `<div class="titlebar"><h1>Расписание</h1>${teacher()?'<button class="btn" data-action="lesson">Добавить урок</button>':''}</div><p class="lead">7А класс · уроки повторяются каждую неделю</p>
  <div class="columns"><section class="schedule-panel">${weekStrip()}<h3>Уроки · ${prettyDate(selectedDate(selectedDay))}</h3>${lessonList(selectedDay)}</section>
  <section class="homework"><h2>К ${dateLabel(selectedDate(selectedDay))}</h2><p class="lead">Полоски под датами показывают примерное время на несданные задания. Оранжевая — больше часа.</p>${due.map(t=>row(t)).join('')||empty('Все задания на эту дату закрыты или ещё не выданы.')}</section></div>`;
}

function tasksView(){
  const items=tasks().filter(t=>filter==='Все'||label(t)===filter);
  return `<div class="titlebar"><h1>Задания</h1>${teacher()?'<button class="btn" data-action="create">Выдать задание</button>':''}</div><p class="lead">7А класс</p><div class="filters" aria-label="Статус работы">${['Все','К сдаче','Просрочено','На проверке','Проверено'].map(k=>`<button data-filter="${k}" aria-pressed="${filter===k}">${k}</button>`).join('')}</div>${items.map(t=>row(t)).join('')||empty('Заданий с таким статусом пока нет.')}`;
}
function diaryView(){
  const graded=tasks().filter(t=>sub(t.id)?.review).sort((a,b)=>sub(b.id).review.at.localeCompare(sub(a.id).review.at));
  const avg=graded.length?(graded.reduce((acc,t)=>acc+sub(t.id).review.grade,0)/graded.length).toLocaleString('ru-RU',{maximumFractionDigits:2}):'—';
  return `<h1>${teacher()?'Журнал':'Дневник'}</h1><p class="lead">Маша Иванова · 7А класс</p><p class="summary">Средний балл за все работы &nbsp;<strong>${avg}</strong></p>${graded.map(t=>row(t,true)).join('')||empty('После проверки здесь появится первая оценка.')}`;
}
function render(){
  const current=page();document.title=(teacher()&&current==='diary'?'Журнал':tabs[current])+' · School System';
  $('nav').innerHTML=Object.entries(tabs).map(([k,v])=>`<a href="#${k}" ${k===current?'aria-current="page"':''}><svg viewBox="0 0 24 24" aria-hidden="true">${icons[k]}</svg><span>${teacher()&&k==='diary'?'Журнал':v}</span></a>`).join('');
  document.querySelectorAll('[data-role]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.role===role)));
  $('#main').innerHTML=({day:dayView,tasks:tasksView,schedule:scheduleView,diary:diaryView})[current]();
}
function show(html){
  $('#error').textContent='';$('#inside').innerHTML=html;
  if(!$('#sheet').open)$('#sheet').showModal();
}
const opts=Object.keys(subjects).map(s=>`<option>${s}</option>`).join('');
function createForm(lesson=false,existing=null){
  if(!teacher())return;
  opened=null;
  show(`<p class="detail-meta">7А класс</p><h2 id="modal-title">${existing?'Изменить урок':lesson?'Новый урок':'Новое задание'}</h2><form id="${lesson?'lesson-form':'task-form'}"><label>Предмет<select name="subject">${opts}</select></label>${lesson?`<label>День недели<select name="day">${week.map((s,i)=>`<option value="${i}" ${selectedDay===i?'selected':''}>${s}</option>`).join('')}</select></label><label>Начало<input required type="time" name="time"></label><label>Кабинет<input required maxlength="20" name="room"></label>`:`<label>Название<input required maxlength="120" name="title"></label><label>Что нужно сделать<textarea required maxlength="8000" name="body"></textarea></label><label>Примерное время на задание, мин<input name="minutes" type="number" min="1" max="360" required value="20"></label><label>Сдать до конца дня<input required type="date" name="due" value="${dateKey(1)}"></label>`}<button class="btn">${existing?'Сохранить урок':lesson?'Добавить урок':'Выдать задание'}</button></form>`);
  if(existing){
    const form=$('#lesson-form');
    form.dataset.editId=existing.id;
    for(const k of ['subject','day','room','time'])form.elements[k].value=existing[k];
  }
}
function taskDetail(id,editing=false){
  const t=tasks().find(x=>x.id===id);if(!t)return;
  opened=id;edit=editing;
  const s=sub(id),r=s?.review, files=s?.files||[];
  const attachmentList=files.map(f=>`<button class="file" data-file="${e(f.id)}">Скачать · ${e(f.name)} (${Math.max(1,Math.round(f.size/1024))} КБ)</button>`).join('');
  let content=`<p class="meta">${e(t.subject)} · 7А</p><h2 id="modal-title">${e(t.title)}</h2><p class="detail-meta">${label(t)} · до ${dateLabel(t.due)}, 23:59 · ≈ ${e(t.minutes||20)} мин</p><p class="prose">${e(t.body)}</p>`;
  if(s&&!editing)content+=`<h3>${teacher()?'Работа Маши Ивановой':'Твоя работа'}</h3><small class="detail-meta">Сдано ${dateLabel(s.at,{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})}</small><p class="prose">${e(s.text)}</p>${attachmentList}`;
  if(r)content+=`<div class="feedback"><strong>Оценка · ${e(r.grade)}</strong><p class="prose">${e(r.comment)}</p><small>Анна Кузнецова · ${dateLabel(r.at)}</small></div>`;
  if(!teacher()&&!r&&(!s||editing))content+=`<form id="send-form"><label>Твой ответ<textarea name="text" maxlength="8000" placeholder="Напиши решение или приложи файл">${e(s?.text||'')}</textarea></label><label>Прикрепить файлы<input name="attachments" type="file" multiple accept="image/jpeg,image/png,image/webp,image/heic,image/heif,video/mp4,video/webm,video/quicktime,audio/*"></label><p class="hint">Фото, видео или аудио. До 3 файлов, каждый до 15 МБ.${editing&&files.length?' Новые файлы заменят предыдущие. Без выбора файлов сохранятся прежние.':''}</p><div class="actions"><button class="btn">${editing?'Сохранить ответ':'Сдать работу'}</button>${editing?'<button type="button" class="link" data-action="cancel-edit">Отмена</button>':''}</div></form>`;
  if(!teacher()&&s&&!r&&!editing)content+='<div class="actions"><button class="btn secondary" data-action="edit">Изменить ответ</button><button class="link danger" data-action="withdraw">Отозвать работу</button></div>';
  if(teacher()&&s&&!r)content+='<form id="review-form"><label>Оценка<select name="grade" required><option value="">Выбери оценку</option><option>5</option><option>4</option><option>3</option><option>2</option></select></label><label>Комментарий ученику<textarea required maxlength="4000" name="comment"></textarea></label><button class="btn">Вернуть с оценкой</button></form>';
  if(teacher()&&!s)content+=empty('Маша пока не сдала работу.');
  if(teacher())content+='<div class="actions"><button class="link danger" data-action="delete">Удалить задание</button></div>';
  show(content);
}
async function commit(change,notice,add=[],remove=[]){
  data=await repository.save(data.rev,change,add,remove);$('#sheet').close();render();notify(notice);
}
function report(err){$('#error').textContent=err.name==='QuotaExceededError'?'Память браузера заполнена. Выбери файл меньшего размера.':err.message||'Не удалось сохранить. Попробуй ещё раз.'}
async function handleSubmit(form){
  const fd=new FormData(form),get=k=>String(fd.get(k)||'').trim();
  if(form.id==='pair-form')return cloud.pair(get('code'));
  if(form.id==='task-form'&&teacher()){
    if(!get('title')||!get('body'))throw Error('Заполни название и условие.');
    await commit(d=>d.tasks.push({id:uid(),classId:'7А',subject:get('subject'),title:get('title'),body:get('body'),due:get('due'),minutes:Number(get('minutes')),authorId:'teacher'}),'Задание выдано классу');filter='Все';render();return;
  }
  if(form.id==='lesson-form'&&teacher()){
    const lesson={id:form.dataset.editId||uid(),classId:'7А',day:Number(get('day')),time:get('time'),room:get('room'),subject:get('subject')};
    if(!lesson.room)throw Error('Укажи кабинет.');
    if(data.lessons.some(l=>l.id!==lesson.id&&l.classId===lesson.classId&&l.day===lesson.day&&l.time===lesson.time))throw Error('На это время уже назначен урок.');
    await commit(d=>{d.lessons=d.lessons.filter(l=>l.id!==lesson.id);d.lessons.push(lesson)},form.dataset.editId?'Урок изменён':'Урок добавлен');selectedDay=lesson.day;render();return;
  }
  const taskId=opened,s=sub(taskId);
  if(form.id==='send-form'&&!teacher()&&!s?.review){
    const files=[...form.elements.attachments.files],text=get('text');
    if(files.length>3||files.some(f=>f.size>15*1024*1024))throw Error('Выбери до трёх файлов размером не больше 15 МБ каждый.');
    if(files.some(f=>!f.size||!(/^(image\/(jpeg|png|webp|heic|heif)|video\/(mp4|webm|quicktime)|audio\/[a-z0-9.+-]+)$/i.test(f.type))))throw Error('Выбери непустой файл фото, видео или аудио поддерживаемого формата.');
    const add=files.map(blob=>({id:uid(),blob})),metadata=add.length?add.map(({id,blob})=>({id,name:blob.name,size:blob.size,type:blob.type})):s?.files||[];
    if(!text&&!metadata.length)throw Error('Напиши ответ или прикрепи файл.');
    const answer={taskId,studentId:'masha',text,files:metadata,at:new Date().toISOString(),review:null};
    await commit(d=>{d.submissions=d.submissions.filter(x=>x.taskId!==taskId||x.studentId!=='masha');d.submissions.push(answer)},'Работа отправлена на проверку',add,add.length?s?.files.map(f=>f.id)||[]:[]);return;
  }
  if(form.id==='review-form'&&teacher()&&s&&!s.review){
    const grade=Number(get('grade')),comment=get('comment');
    if(![2,3,4,5].includes(grade)||!comment)throw Error('Выбери оценку и напиши комментарий.');
    await commit(d=>{d.submissions.find(x=>x.taskId===taskId&&x.studentId==='masha').review={grade,comment,at:new Date().toISOString()}},'Оценка и комментарий в дневнике');
  }
}
async function guarded(fn){
  if(busy)return;busy=true;$('#error').textContent='';
  const dialog=$('#sheet');
  dialog.setAttribute('aria-busy','true');
  try{await fn()}catch(err){
    report(err);
    if(err.status===409||err.message.includes('другой вкладке')){
      try{data=await repository.open();render()}catch{}
      dialog.querySelectorAll('form button,.danger').forEach(b=>b.disabled=true);
    }
  }finally{busy=false;dialog.removeAttribute('aria-busy')}
}
document.addEventListener('submit',ev=>{ev.preventDefault();guarded(()=>handleSubmit(ev.target))});
document.addEventListener('click',ev=>{
  const b=ev.target.closest('button');if(!b||busy||!data)return;
  const {role:nextRole,filter:nextFilter,day,task,action,file}=b.dataset;
  if(nextRole){role=nextRole;try{localStorage.setItem('polya-role',role)}catch{}filter='Все';render();return}
  if(nextFilter){filter=nextFilter;render();return}
  if(b.dataset.week){weekShift+=Number(b.dataset.week);render();return}
  if(b.dataset.lesson&&teacher())return createForm(true,data.lessons.find(l=>l.id===b.dataset.lesson));
  if(day!==undefined){selectedDay=Number(day);render();return}
  if(task)return taskDetail(task);
  if(b.matches('.x'))return $('#sheet').close();
  if(action==='pair'&&online&&!insideTelegram){
    if(cloud.linked)show(`<h2 id="modal-title">Дневник Telegram</h2><p class="prose">Этот браузер показывает тот же дневник, что и мини-приложение. Отключение вернёт тебя в отдельное демо браузера. Работы сохранятся в обоих дневниках.</p><button class="btn secondary" data-action="unpair">Отключить этот браузер</button>`);
    else show(`<h2 id="modal-title">Связать с Telegram</h2><p class="prose">Открой <a href="https://t.me/school_system_diary_bot" target="_blank" rel="noopener noreferrer">@school_system_diary_bot</a> и отправь команду <b>/connect</b>. Введи код в течение 5 минут.</p><p class="hint">Откроется дневник из Telegram. Текущее демо останется отдельно, к нему можно вернуться после отключения. Вводи код только на своём устройстве.</p><form id="pair-form"><label>Код из Telegram<input name="code" required autocomplete="one-time-code" autocapitalize="characters" maxlength="12" minlength="12" spellcheck="false"></label><button class="btn">Открыть связанный дневник</button></form>`);
    return;
  }
  if(action==='unpair')return cloud.unpair();
  if(action==='create'||action==='lesson')return createForm(action==='lesson');
  if(action==='edit'||action==='cancel-edit')return taskDetail(opened,action==='edit');
  if(file)return guarded(async()=>{
    const blob=await repository.readFile(file);if(!blob)throw Error('Вложение недоступно.');
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=sub(opened).files.find(f=>f.id===file).name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  });
  const removing=action==='delete'&&teacher(),withdrawing=action==='withdraw'&&!teacher()&&sub(opened)&&!sub(opened).review;
  if(removing||withdrawing){
    if(!confirm(removing?'Удалить задание вместе с ответами и оценками?':'Отозвать ответ и удалить его вложения? Задание останется.'))return;
    const id=opened,affected=data.submissions.filter(x=>x.taskId===id&&(removing||x.studentId==='masha'));
    guarded(()=>commit(d=>{if(removing)d.tasks=d.tasks.filter(t=>t.id!==id);d.submissions=d.submissions.filter(s=>s.taskId!==id||(!removing&&s.studentId!=='masha'))},removing?'Задание удалено':'Ответ отозван',[],affected.flatMap(x=>x.files.map(f=>f.id))));
  }
});
$('.skip').addEventListener('click',event=>{event.preventDefault();$('#main').focus()});
window.addEventListener('hashchange',()=>{if(data){$('#sheet').close();render();window.scrollTo(0,0)}});
function connection(ok=true){
  const button=$('[data-action="pair"]');
  button.hidden=!online||insideTelegram;
  button.textContent=cloud.linked?'Telegram подключён':'Связать с Telegram';
  const place=!online?'Локальная копия':!ok?'Нет связи с сервером':insideTelegram?'Telegram · уведомления через /notify':cloud.linked?'Синхронизация с Telegram':'Отдельный дневник браузера';
  $('#sync').textContent='Демо · '+place+' · Только вымышленные данные';
}
let refreshing=false;
async function syncDiary(){
  if(!online||refreshing||document.hidden||busy||!data||$('#sheet').open)return;
  refreshing=true;
  const before=data.rev;
  try{
    const updated=await cloud.refresh();
    connection();
    if(updated&&updated.rev>before&&data.rev===before&&!busy&&!$('#sheet').open){
      data=updated;render();notify('Дневник обновлён');
    }
  }catch{connection(false)}finally{refreshing=false}
}
$('#sheet').addEventListener('cancel',event=>{if(busy)event.preventDefault()});
window.addEventListener('storage',event=>{if(event.key==='school-system:telegram'&&!insideTelegram)location.reload()});
async function start(){
  $('#main').innerHTML='<p class="lead">Открываем дневник…</p>';
  try{
    data=await repository.open();render();connection();
    if(online){
      setInterval(syncDiary,25000);
      document.addEventListener('visibilitychange',syncDiary);
      window.addEventListener('online',syncDiary);
      window.addEventListener('focus',syncDiary);
    }
  }catch(err){
    $('#main').innerHTML=`<h1>Дневник недоступен</h1><p class="lead">${e(err.status?err.message:'Проверь интернет и разреши браузеру хранить данные сайта.')}</p><button class="btn" id="retry">Повторить</button>`;
    $('#retry').onclick=start;
  }
}
initMiniApp().then(start);
