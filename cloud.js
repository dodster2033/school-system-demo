'use strict';
// Capture Telegram's launch parameters before the app starts hash navigation.
const launch=new URLSearchParams(location.hash.slice(1));
const telegramInit=launch.get('tgWebAppData') || '';
const insideTelegram=!!telegramInit || launch.has('tgWebAppVersion');
function initMiniApp(){
  if(!insideTelegram)return Promise.resolve();
  return new Promise(resolve=>{
    const sdk=document.createElement('script');
    const finish=()=>{
      if(location.hash.includes('tgWebApp'))history.replaceState(null,'',location.pathname+location.search);
      resolve();
    };
    sdk.src='https://telegram.org/js/telegram-web-app.js';
    sdk.onload=()=>{
      const app=window.Telegram?.WebApp;
      if(app){
        app.ready();app.expand();
        if(app.isVersionAtLeast('6.1')){
          const sheet=document.getElementById('sheet');
          app.BackButton.onClick(()=>{if(sheet.open&&!sheet.hasAttribute('aria-busy'))sheet.close()});
          new MutationObserver(()=>sheet.open?app.BackButton.show():app.BackButton.hide()).observe(sheet,{attributes:true,attributeFilter:['open']});
        }
      }
      finish();
    };
    sdk.onerror=finish;
    document.head.append(sdk);
    setTimeout(finish,2600);
  });
}
const online=location.protocol==='https:' || location.hostname==='localhost' || location.hostname==='127.0.0.1';
const cloud=(()=>{
  const endpoint='https://kxintufdzdvzgxojggix.supabase.co/functions/v1/school';
  const base='school-system:browser', link='school-system:telegram';
  let key='',connected=false;
  async function call(action,params={},files=[]){
    const body=new FormData();
    body.set('action',action);
    if(action!=='pair'){
      if(insideTelegram)body.set('init',telegramInit);
      else body.set('key',key);
    }
    for(const [name,value] of Object.entries(params))body.set(name,value);
    for(const {id,blob} of files)body.append(id,blob,blob.name);
    const ctrl=new AbortController();
    const timer=setTimeout(()=>ctrl.abort(),files.length||action==='file'?120000:16000);
    try{
      const response=await fetch(endpoint,{method:'POST',body,signal:ctrl.signal,credentials:'omit',referrerPolicy:'no-referrer'});
      if(!response.ok){
        const reason=await response.json().catch(()=>({}));
        const err=Error(reason.error || 'Сервис временно недоступен. Повтори попытку.');
        err.status=response.status;throw err;
      }
      return action==='file'?await response.blob():await response.json();
    }catch(err){
      if(err.status)throw err;
      throw Error('Связь прервалась. Проверь интернет и обнови дневник.');
    }finally{clearTimeout(timer)}
  }
  async function open(){
    if(insideTelegram&&!telegramInit)throw Error('Запусти дневник кнопкой из личного чата с ботом.');
    if(!insideTelegram){
      let own=localStorage.getItem(base);
      if(!own){
        own=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
        localStorage.setItem(base,own);
      }
      const linked=localStorage.getItem(link);
      connected=!!linked;key=linked||own;
    }
    return (await call('read')).diary || initialData();
  }
  async function pair(code){
    const result=await call('pair',{code:code.trim().toUpperCase()});
    localStorage.setItem(link,result.key);
    location.reload();
  }
  async function save(expected,change,add=[]){
    const draft=structuredClone(data);
    if(draft.rev!==expected)throw Error('Обнови дневник.');
    change(draft);
    return (await call('save',{diary:JSON.stringify(draft)},add)).diary;
  }
  return {open, save, pair, readFile:file=>call('file',{file}), refresh:async()=> (await call('read')).diary,
    get linked(){return connected}, unpair:()=>{localStorage.removeItem(link);location.reload()}};
})();
const repository=online?cloud:localRepository;
