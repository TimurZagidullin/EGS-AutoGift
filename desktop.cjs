const fs=require('node:fs'),path=require('node:path'),net=require('node:net')
const {execFile}=require('node:child_process')
const {promisify}=require('node:util')
const browser=require('./browser.cjs')
const panel=require('./panel.cjs')(handle,idle)
const root=path.dirname(__dirname),config=path.join(root,'config.json')
const pipe='\\\\.\\pipe\\egsgift-'+require('node:crypto').createHash('sha256').update(root).digest('hex').slice(0,20)
const background=process.argv.includes('--background')
let c={notifications:true,auto:false,startup:false,interval:60,login:false},opening=false,busy='',online=false,before='',due=0,probing=false
const ps=async(file,env={})=>(await promisify(execFile)('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.join(__dirname,file+'.ps1')],{windowsHide:true,timeout:30000,env:{...process.env,...env}})).stdout.trim()
function save(){
 fs.writeFileSync(config+'.new',JSON.stringify(c));fs.renameSync(config+'.new',config)
}
function history(){
 const f=path.join(root,'history.txt')
 return fs.existsSync(f)?fs.readFileSync(f,'utf8').trim().split(/\r?\n/).filter(Boolean).slice(-80).reverse().map(line=>{
 const [date,...rest]=line.split(' ')
 const url=/^https:\/\/store\.epicgames\.com\//.test(rest.at(-1))?rest.pop():''
 return {date:new Date(date).toLocaleString('ru-RU'),text:rest.join(' '),url}
 }):[]
}
const state=()=>({...c,engine:!!browser.engine(),online,busy,history:history()})
function update(){panel.update()}
function idle(){if(!c.auto&&!panel.connected()&&!busy&&!opening)process.exit(0)}
async function probe(){
 try{online=!!c.adapter&&await ps('route')===c.adapter}catch{online=false}
}
async function run(login){
 if(busy)return
 busy=login?'Вход в Epic Games':'Проверяем раздачи'
 update()
 try{
 await probe()
 if(!online)throw Error()
 await promisify(execFile)(process.execPath,['epic.cjs',...(login?['--login']:[])],{cwd:__dirname,windowsHide:true})
 if(login){c.login=true;save()}
 else due=Date.now()+c.interval*60000
 }catch{
 due=Date.now()+900000
 panel.update('Проверьте VPN и вход в аккаунт Epic.')
 }finally{busy='';update();idle()}
}
async function tick(){
 if(probing||busy)return
 probing=true
 await probe()
 probing=false
 update()
 if(c.auto&&c.login&&online&&Date.now()>=due&&!busy)run(false)
}
async function handle(cmd,arg){
 if(cmd==='state')return {state:state()}
 if(busy)return {error:'Дождитесь завершения операции.'}
 let notice=''
 try{
 switch(cmd){
 case 'before':before=await ps('route');break
 case 'after':{
 const adapter=await ps('route')
 if(!before||!adapter||adapter===before)return {error:'Маршрут не изменился. Проверьте режим VPN.'}
 c.adapter=adapter;before='';online=true;notice='Сеть Sota VPN сохранена';break}
 case 'refresh':await probe();notice=online?'VPN подключён':'Маршрут VPN не найден';break
 case 'country':if(!/^[A-Z]{2}$/.test(arg))throw Error();c.country=arg;break
 case 'interval':if(![15,60,360].includes(arg))throw Error();c.interval=arg;due=Date.now()+arg*60000;break
 case 'startup':await ps('startup',{EG_START:arg?'1':'0'});c.startup=!!arg;break
 case 'notifications':c.notifications=!!arg;break
 case 'auto':if(arg&&!(c.adapter&&c.country&&c.login))throw Error();c.auto=!!arg;due=0;break
 case 'store':
 if(!online)return {error:'Сначала подключите VPN.'}
 await browser.open('https://store.epicgames.com/ru/free-games');break
 case 'install':
 if(browser.engine())break
 busy='Загружаем Chrome для приложения'
 update()
 browser.install().then(()=>panel.update('Компонент готов. Теперь войдите в Epic Games.')).catch(()=>panel.update('Не удалось загрузить Chrome. Проверьте сеть и повторите попытку.')).finally(()=>{busy='';update();idle()})
 return {state:state()}
 case 'login':case 'check':
 if(!browser.engine())return {error:'Сначала загрузите браузерный компонент.'}
 if(!c.adapter||!c.country||!online)return {error:'Подключите Sota VPN и проверьте сеть.'}
 if(cmd==='check'&&!c.auto)throw Error()
 run(cmd==='login');return {state:state()}
 case 'test':await ps('notify',{EG_MSG:'Уведомления работают',EG_URL:'https://store.epicgames.com/en-US/free-games'});notice='Запрос отправлен в Windows';break
 case 'open':if(!arg||!history().some(h=>h.url===arg))throw Error()
 await browser.open(arg);break
 default:throw Error()
 }
 save()
 if(cmd==='auto'&&c.auto)setImmediate(tick)
 return {state:state(),notice}
 }catch{return {error:'Не удалось выполнить действие. Проверьте настройки Windows и подключение.'}}
}
async function show(){
 if(opening)return
 opening=true
 try{await browser.open(await panel.address())}
 catch{process.exit(2)}finally{opening=false}
}
const server=net.createServer(sock=>{sock.once('data',data=>{if(data.toString()==='show')show()});sock.setTimeout(3000,()=>sock.destroy())})
server.once('error',err=>{
 if(err.code!=='EADDRINUSE')process.exit(2)
 const client=net.connect(pipe,()=>client.end(background?'bg':'show'))
 client.on('error',()=>process.exit(2))
})
server.listen(pipe,async()=>{
 if(fs.existsSync(config))Object.assign(c,JSON.parse(fs.readFileSync(config,'utf8').replace(/^\uFEFF/,'')))
 const startup=await ps('startup',{EG_START:'status'})
 c.startup=startup!=='off'
 if(startup==='legacy'){
  await ps('startup',{EG_START:'1'})
  c.auto=true
  c.login=true
  save()
 }
 if(c.profileVersion!==2||!browser.engine()){
  c.auto=false;c.login=false;c.profileVersion=2;save()
 }
 if(!background||!c.auto)await show()
 tick();setInterval(tick,20000)
})
