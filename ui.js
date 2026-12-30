const $=q=>document.querySelector(q), all=q=>[...document.querySelectorAll(q)]
const icons={
gift:'M3 8h18v4H3z M5 12v9h14v-9 M12 8v13 M12 8C1 8 6 -4 12 8C23 8 18 -4 12 8',
vpn:'M12 2L21 6V11Q21 18 12 22Q3 18 3 11V6Z M8 12l3 3 5-6',
user:'M5 21v-2q0-5 7-5t7 5v2 M12 3a4 4 0 1 1 0 8a4 4 0 1 1 0-8',
clock:'M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18M12 7v5l4 2',
power:'M12 2v10 M6 5a9 9 0 1 0 12 0',
bell:'M4 17h16l-2-4V9a6 6 0 1 0-12 0v4z M10 20q2 3 4 0',
globe:'M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18 M3 12h18 M12 3Q4 12 12 21Q20 12 12 3'}
const icon=k=>'<svg viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>'
$('.brand .ico').innerHTML=icon('gift')
all('nav button').forEach((b,i)=>b.onclick=()=>{
 all('nav button').forEach(x=>x.classList.toggle('active',x===b))
 all('section').forEach((s,j)=>s.hidden=i!==j)
})
let s={},timer,previous=''
function toast(msg){clearTimeout(timer);$('#message').textContent=msg;timer=setTimeout(()=>$('#message').textContent='',4700)}
async function call(cmd,arg){
 const result=await window.autoGift(cmd,arg)
 if(result.error){toast(result.error);return}
 if(result.notice)toast(result.notice)
 if(result.state)render(result.state)
 return result
}
function row(parent,key,name,text,label,fn){
 const r=document.createElement('div')
 r.className='row'
 r.innerHTML='<span class="ico">'+icon(key)+'</span><div class="grow"><b></b><p></p></div>'
 r.querySelector('b').textContent=name;r.querySelector('p').textContent=text
 if(label!==null){
 const b=document.createElement('button')
 if(typeof label==='boolean'){
 b.className='switch';b.setAttribute('role','switch');b.setAttribute('aria-checked',label);b.setAttribute('aria-label',name)
 }else b.textContent=label
 b.onclick=fn;r.append(b)
 }
 $(parent).append(r)
}
const d=$('dialog'),input=$('input')
$('#cancel').onclick=()=>d.close()
function ask(title,text,label,fn,region=false){
 d.querySelector('h2').textContent=title;d.querySelector('p').textContent=text
 input.hidden=!region;input.value=s.country||''
 const b=$('#next');b.textContent=label
 b.onclick=()=>{if(region&&!/^[a-z]{2}$/i.test(input.value)){input.focus();return}d.close();fn(input.value.toUpperCase())}
 d.showModal()
 if(region)input.focus()
}
function vpn(){
 ask('Сначала без VPN','Отключите Sota VPN и дождитесь подключения к обычной сети. Другие программы в это время могут выйти в интернет напрямую.','Проверить сеть',async()=>{
 if(await call('before'))second()
 })
}
function second(){ask('Включите Sota VPN','Подключите VPN для всего компьютера. Когда соединение установится, сравним сетевые маршруты.','Сравнить',async()=>{if(!await call('after'))ask('Сеть не определена','Убедитесь, что Sota VPN подключён для всего компьютера.','Повторить',second)})}
function region(){ask('Страна аккаунта','Введите две латинские буквы кода страны, указанной в Epic Games.','Сохранить',v=>call('country',v),true)}
function login(){
 if(!s.engine)return ask('Компонент для автополучения','Для автоматического оформления нужен отдельный Chrome for Testing. Загрузить около 332 МБ в папку приложения? Обычный браузер и его настройки останутся прежними.','Загрузить',()=>call('install'))
 call('login')
}
function auto(){if(s.auto)call('auto',false)
 else if(!s.adapter)vpn()
 else if(!s.country)region()
 else if(!s.login)login()
 else ask('Включить автополучение?','При подключённом VPN приложение сможет оформлять бесплатные игры с нулевым итогом. После закрытия окна проверка продолжится в фоне.','Включить',()=>call('auto',true))}
function render(v){
 if(previous===JSON.stringify(v))return
 s=v;previous=JSON.stringify(v)
 const main=!s.adapter?['Первый запуск','Настройте Sota VPN','Определим, когда можно подключаться к магазину Epic Games.','Настроить VPN',vpn]:
 !s.country?['Настройка','Выберите регион','Укажите страну аккаунта Epic Games.','Указать страну',region]:
 !s.online?['Ожидание VPN','Подключите Sota VPN','Проверки приостановлены до подключения.','Проверить сеть',()=>call('refresh')]:
 !s.engine?['Автополучение','Подготовьте вход','Для автоматического получения игр нужен отдельный браузерный компонент.','Настроить вход',login]:
 !s.login?['Настройка','Войдите в Epic Games','Войдите на сайте магазина и закройте окно входа.','Войти в Epic Games',login]:
 s.auto?['Автополучение включено','Раздачи под контролем','Проверяем бесплатные игры '+({15:'каждые 15 минут',60:'каждый час',360:'каждые 6 часов'}[s.interval])+'.','Проверить сейчас',()=>call('check')]:
 ['Автополучение выключено','Всё готово','Получайте бесплатные игры при подключённом VPN.','Включить автополучение',auto]
 if(s.busy)main.splice(0,4,'В процессе',s.busy,s.busy.includes('Epic')?'Войдите в аккаунт и закройте окно входа.':s.busy.includes('Chrome')?'Загрузка может занять несколько минут.':'Это может занять несколько секунд.','Подождите…')
 ;['status','title','subtitle','action'].forEach((k,i)=>$('#'+k).textContent=main[i])
 $('#action').onclick=main[4];$('#action').disabled=!!s.busy
 $('#status').classList.toggle('ok',!!s.auto&&s.online)
 for(const id of ['connections','settings','history'])$('#'+id).replaceChildren()
 row('#connections','vpn','Sota VPN',s.adapter?(s.online?'Подключён · ':'Ожидание · ')+s.adapter:'Сеть ещё не настроена',s.adapter?'Изменить':'Настроить',vpn)
 row('#connections','user','Epic Games',s.login?'Профиль сохранён · '+s.country:'Требуется вход в аккаунт',s.login?'Войти снова':'Войти',()=>!s.adapter?vpn():!s.country?region():login())
 if(s.online)row('#connections','gift','Раздачи в браузере','Открыть магазин вручную без автополучения','Открыть',()=>call('store'))
 row('#settings','globe','Страна аккаунта',s.country||'Не указана','Изменить',region)
 row('#settings','gift','Автополучение','Только бесплатные раздачи при активном VPN',s.auto,auto)
 row('#settings','clock','Частота проверок','Пока работает автополучение',null)
 const select=document.createElement('select');select.ariaLabel='Частота проверок'
 for(const [n,t] of [[15,'15 минут'],[60,'1 час'],[360,'6 часов']])select.add(new Option(t,n,false,n===s.interval))
 select.onchange=()=>call('interval',+select.value);$('#settings .row:last-child').append(select)
 row('#settings','power','Запуск с Windows','При включённом автополучении — в фоне',s.startup,()=>call('startup',!s.startup))
 row('#settings','bell','Уведомления Windows','Результаты получения и ошибки',s.notifications,()=>call('notifications',!s.notifications))
 row('#settings','bell','Тестовое уведомление','Проверить доставку на этот ПК','Отправить',()=>call('test'))
 if(!s.history.length)row('#history','clock','Здесь появятся результаты','Проверки и полученные игры будут видны в этом списке.',null)
 for(const item of s.history)row('#history','clock',item.text,item.date,item.url?'Открыть':null,()=>call('open',item.url))
 if(s.busy)all('.row button,.row select').forEach(b=>b.disabled=true)
}
window.updateUI=render
if(location.protocol==='http:'&&location.hostname==='127.0.0.1'){
 const token=location.hash.slice(1)||sessionStorage.getItem('access')
 if(token)sessionStorage.setItem('access',token)
 history.replaceState(null,'','/')
 const post=(path,body)=>fetch(path,{method:'POST',headers:{'X-AutoGift':token},body})
 const lost=()=>{toast('Связь прервана. Снова запустите EXE.');$('#status').textContent='Нет связи · запустите EXE повторно'}
 window.autoGift=async(cmd,arg)=>{
  try{return await (await post('/api',JSON.stringify([cmd,arg]))).json()}
  catch{lost();return {error:'Откройте приложение снова.'}}
 }
 async function listen(){
  const response=await post('/events')
  if(!response.ok)throw Error()
  const reader=response.body.pipeThrough(new TextDecoderStream()).getReader()
  let rest=''
  while(true){
   const {done,value}=await reader.read()
   if(done)break
   const parts=(rest+value).split('\n\n')
   rest=parts.pop()
   for(const event of parts){
    const value=event.slice(6)
    if(value!=='ready'&&value!=='""')toast(JSON.parse(value))
    await call('state')
   }
  }
  lost()
 }
 listen().catch(lost)
}else if(window.autoGift)call('state')
