const fs=require('fs'),path=require('path'),assert=require('assert')
const {chromium}=require('playwright-core')
;(async()=>{
 const url=require('url').pathToFileURL(path.resolve('ui.html')).href
 const c=await chromium.launchPersistentContext('',{channel:'chrome',headless:false,viewport:null,ignoreDefaultArgs:['--enable-automation'],args:['--app='+url,'--window-size=890,750','--disable-background-networking']})
 try{
 const p=c.pages()[0]||await c.waitForEvent('page')
 p.setDefaultTimeout(4000)
 const s={engine:true,auto:false,startup:false,notifications:true,interval:60,history:[]}
 await p.exposeBinding('autoGift',({frame},cmd,arg)=>{
 assert.equal(frame.url(),url)
 if(cmd==='after'){s.adapter='Sota';s.online=true}
 if(cmd==='login')s.login=true
 if(arg!==undefined)s[cmd]=arg
 return {state:s}
 })
 await p.goto(url)
 p.on('pageerror',e=>console.error(e))
 await p.waitForSelector('#action:enabled')
 const click=t=>p.getByRole('button',{name:t,exact:true}).first().click()
 const shot=async n=>{await p.waitForTimeout(500);await p.screenshot({path:n+'.png'})}
 await shot('overview')
 await click('Настроить VPN');await click('Проверить сеть');await click('Сравнить')
 await click('Указать страну');await p.fill('input','kz');await click('Сохранить')
 await click('Войти в Epic Games');await click('Включить автополучение');await click('Включить')
 assert(s.auto&&s.country==='KZ')
 await shot('active')
 await click('Настройки')
 await p.getByRole('switch',{name:'Запуск с Windows'}).click()
 await p.locator('select').selectOption('15')
 await shot('settings')
 assert(s.startup&&s.interval===15)
 await click('История');await p.waitForSelector('#history b')
 console.log('GUI OK')
 }finally{await c.close()}
})()
