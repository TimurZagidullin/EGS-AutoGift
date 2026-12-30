const fs=require('node:fs'),path=require('node:path'),net=require('node:net')
const {execFile,spawn}=require('node:child_process')
const {promisify}=require('node:util')
const {chromium}=require('playwright-core')
const url=require('node:url').pathToFileURL(path.join(__dirname,'ui.html')).href
const root=path.dirname(__dirname),config=path.join(root,'config.json')
const pipe='\\\\.\\pipe\\egsgift-'+require('node:crypto').createHash('sha256').update(root).digest('hex').slice(0,20)
const background=process.argv.includes('--background')
let c={notifications:true,auto:false,startup:false,interval:60,login:false},page,ctx,opening=false,busy='',online=false,before='',due=0,probing=false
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
const state=()=>({...c,online,busy,history:history()})
function update(){if(page)page.evaluate(v=>window.updateUI?.(v),state()).catch(()=>{})}
function idle(){if(!c.auto&&!ctx&&!busy&&!opening)process.exit(0)}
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
 if(page)await page.evaluate(()=>toast('Проверьте VPN, Edge и вход в аккаунт.')).catch(()=>{})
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
 case 'login':case 'check':
 if(!c.adapter||!c.country||!online)return {error:'Подключите Sota VPN и проверьте сеть.'}
 if(cmd==='check'&&!c.auto)throw Error()
 run(cmd==='login');return {state:state()}
 case 'test':await ps('notify',{EG_MSG:'Уведомления работают',EG_URL:'https://store.epicgames.com/en-US/free-games'});notice='Запрос отправлен в Windows';break
 case 'open':if(!arg||!history().some(h=>h.url===arg))throw Error()
 spawn('explorer.exe',[arg],{windowsHide:true}).on('error',()=>{});break
 default:throw Error()
 }
 save()
 if(cmd==='auto'&&c.auto)setImmediate(tick)
 return {state:state(),notice}
 }catch{return {error:'Не удалось выполнить действие. Проверьте настройки Windows и подключение.'}}
}
async function show(){
 if(page&&!page.isClosed())return page.bringToFront().catch(()=>{})
 if(opening)return
 opening=true
 try{
 ctx=await chromium.launchPersistentContext('',{channel:'msedge',headless:false,viewport:null,ignoreDefaultArgs:['--enable-automation'],args:['--app='+url,'--window-size=890,750','--disable-background-networking']})
 const active=ctx;ctx.once('close',()=>{if(ctx===active){ctx=null;page=null;idle()}})
 const p=ctx.pages()[0]||await ctx.waitForEvent('page')
 await p.exposeBinding('autoGift',({frame},...args)=>frame===p.mainFrame()&&frame.url()===url?handle(...args):{error:'Недоступно'})
 await p.goto(url)
 page=p
 p.on('close',()=>active.close().catch(()=>{}))
 update()
 }catch{process.exit(2)}finally{opening=false;idle()}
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
 if(!background||!c.auto)await show()
 tick();setInterval(tick,20000)
})
