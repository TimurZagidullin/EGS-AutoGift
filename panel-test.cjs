const assert=require('node:assert/strict')
const {chromium,firefox}=require('playwright-core')
const s={interval:60,notifications:true,auto:false,startup:false,history:[],engine:false}
const panel=require('./panel.cjs')(async(cmd,arg)=>{
 if(cmd==='after'){s.adapter='VPN';s.online=true}
 if(cmd==='install'){s.engine=true;panel.update('Готово')}
 if(cmd==='login')s.login=true
 if(arg!=null)s[cmd]=arg
 return {state:s}
},()=>{})
;(async()=>{
 const address=await panel.address(),{origin,hash}=new URL(address)
 for(const headers of [{},{origin},{origin:'https://example.org','x-autogift':hash.slice(1)}]){
  assert.equal((await fetch(origin+'/api',{method:'POST',headers,body:'["state"]'})).status,403)
 }
 const browser=process.argv.includes('--firefox')?await firefox.launch():await chromium.launch({channel:'chrome'})
 try{
 const p=await browser.newPage()
 p.setDefaultTimeout(4000)
 p.on('pageerror',console.error)
 await p.goto(address)
 const click=name=>p.getByRole('button',{name,exact:true}).first().click()
 await click('Настроить VPN');await click('Проверить сеть');await click('Сравнить')
 await click('Указать страну');await p.fill('input','kz');await click('Сохранить')
 await click('Настроить вход');await click('Загрузить')
 await click('Войти в Epic Games');await click('Включить автополучение');await click('Включить')
 await p.reload()
 await click('Проверить сейчас')
 assert.equal(p.url(),origin+'/')
 assert(s.auto&&s.login&&s.engine&&s.country==='KZ')
 console.log('Local panel, consent, refresh and access checks OK')
 }finally{await browser.close();panel.close()}
})().catch(err=>{console.error(err);process.exit(1)})
