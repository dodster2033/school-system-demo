'use strict';
const dateKey = (offset = 0) => {
  const d = new Date();
  d.setHours(12,0,0,0); d.setDate(d.getDate()+offset);
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
};
const subjects = {
  'Геометрия':'#243ea6','Русский язык':'#a64231','Биология':'#318258','Физика':'#cd8d25',
  'Английский язык':'#8569a5','Литература':'#917358','Алгебра':'#54658b','История':'#885744'
};
const uid = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+Math.random().toString(36).slice(2);
const statusOf = (task,submission) => submission?.review ? 'Проверено' : submission ? 'На проверке' : task.due < dateKey() ? 'Просрочено' : 'К сдаче';
function initialData(){
  const examples=[
    ['Геометрия','Геометрия треугольника','Начерти равнобедренный треугольник ABC с основанием AC. Угол B равен 40°. Найди углы при основании и объясни решение. Приложи чертёж или опиши построение.',1],
    ['Русский язык','Портрет героя рассказа','Напиши 8–10 предложений о герое прочитанного рассказа. Подкрепи одну из мыслей цитатой.',2],
    ['Биология','Как устроен лист','Зарисуй поперечный срез листа и подпиши три его части. Объясни функцию каждой.',3],
    ['Физика','Давление в жидкости','Сравни давление воды на глубине 1 м и 3 м. Запиши формулу и объясни результат.',4],
    ['Литература','Деталь в рассказе Чехова','Выбери деталь из рассказа «Хамелеон» и объясни, как она раскрывает характер Очумелова.',-2],
    ['Алгебра','Линейные уравнения','Реши уравнение 3x + 7 = 22 и выполни проверку.',-4]
  ];
  const tasks=examples.map(([subject,title,body,offset],i)=>({id:'task'+i,classId:'7А',subject,title,body,due:dateKey(offset),minutes:[35,75,25,45,20,15][i],authorId:'teacher'}));
  const names=Object.keys(subjects);
  const lessons=Array.from({length:25},(_,i)=>({id:'lesson'+i,classId:'7А',day:Math.floor(i/5),time:['08:30','09:25','10:30','11:25','12:30'][i%5],subject:names[(i+1)%names.length],room:String(201+i%5)}));
  return {version:1,rev:0,tasks,lessons,submissions:[
    {taskId:'task4',studentId:'masha',text:'Очумелов несколько раз снимает и надевает шинель. Его поведение меняется, как только речь заходит о хозяине собаки.',files:[],at:dateKey(-3)+'T14:10:00',review:null},
    {taskId:'task5',studentId:'masha',text:'3x = 15, x = 5. Проверка: 3 × 5 + 7 = 22.',files:[],at:dateKey(-5)+'T15:20:00',review:{grade:5,comment:'Верно решила уравнение и выполнила проверку подстановкой.',at:dateKey(-4)+'T11:00:00'}}
  ]};
}
// Only this adapter knows how records and file bytes are persisted.
const localRepository=(()=>{
  let database;
  function transaction(mode,work){
    return new Promise((resolve,reject)=>{
      const tx=database.transaction(['records','files'],mode);
      let value,problem;
      const fail=err=>{problem=err;tx.abort()};
      tx.oncomplete=()=>resolve(value);
      tx.onabort=()=>reject(problem || tx.error || new Error('Сохранение прервано.'));
      work(tx.objectStore('records'),tx.objectStore('files'),v=>value=v,fail);
    });
  }
  async function open(){
    database=await new Promise((resolve,reject)=>{
      const req=indexedDB.open('polya-school-diary',1);
      req.onupgradeneeded=()=>{req.result.createObjectStore('records');req.result.createObjectStore('files')};
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
    return transaction('readwrite',(records,files,done)=>{
      const req=records.get('school');req.onsuccess=()=>{
        const data=req.result || initialData();if(!req.result)records.put(data,'school');done(data);
      };
    });
  }
  function save(expected,change,add=[],remove=[]){
    return transaction('readwrite',(records,files,done,fail)=>{
      const req=records.get('school');req.onsuccess=()=>{
        const data=req.result;
        if(data.rev!==expected)return fail(new Error('Дневник изменён в другой вкладке. Открой задание заново.'));
        try{change(data);data.rev++;records.put(data,'school');add.forEach(x=>files.put(x.blob,x.id));remove.forEach(id=>files.delete(id));done(data)}catch(err){fail(err)}
      };
    });
  }
  function readFile(id){return transaction('readonly',(r,f,done)=>{const req=f.get(id);req.onsuccess=()=>done(req.result)})}
  return {open,save,readFile};
})();
