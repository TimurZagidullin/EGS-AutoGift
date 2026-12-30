const fs = require('node:fs')
const path = require('node:path')
const {execFileSync} = require('node:child_process')
const {setTimeout:sleep} = require('node:timers/promises')
const {engine}=require('./browser.cjs')
const {chromium} = require('playwright-core')
const {offers,safeOrder} = require('./rules.cjs')
const home = 'https://store.epicgames.com/en-US/free-games'
const folder = path.join(process.env.LOCALAPPDATA || __dirname,'EGS АutoGift')
function ps(file,env={}) {
  return execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.join(__dirname,file+'.ps1')],
    {encoding:'utf8',windowsHide:true,timeout:30000,env:{...process.env,...env}}).trim()
}
function log(msg) { fs.appendFileSync(path.join(folder,'history.txt'),new Date().toISOString()+' '+msg+'\n') }
function notify(msg,url=home) {
  log(msg+' '+url)
  if(JSON.parse(fs.readFileSync(path.join(folder,'config.json'),'utf8').replace(/^\uFEFF/,'')).notifications===false)return
  try { ps('notify',{EG_MSG:msg,EG_URL:url}) } catch { log('Не удалось показать уведомление Windows') }
}
function epic(url) {
  const u=new URL(url)
  return u.protocol==='https:' && (u.hostname==='epicgames.com'||u.hostname.endsWith('.epicgames.com'))
}
async function claim(page,game,guard,mark) {
  await page.goto(game.url,{waitUntil:'domcontentloaded',timeout:45000})
  const owned = page.getByText(/^in library$/i).first()
  const get = page.getByRole('button',{name:/^get$/i})
  await Promise.race([owned.waitFor(),get.waitFor()])
  if (await owned.isVisible()) return 'owned'
  if (!epic(page.url()) || !await page.getByText(/^free$/i).first().isVisible()) throw Error('price')
  guard()
  await get.click()
  const frame = page.frameLocator('#webPurchaseContainer iframe')
  const order = frame.getByRole('button',{name:/^place order$/i})
  await order.waitFor()
  const body = frame.locator('body')
  guard()
  if (!epic(await body.evaluate(el=>el.ownerDocument.location.href)) ||
      !safeOrder(await body.innerText(),game.title)) throw Error('checkout')
  mark()
  await order.click({timeout:5000})
  try { await owned.waitFor({timeout:25000}) } catch {
    guard()
    await page.goto(game.url,{waitUntil:'domcontentloaded'})
    await owned.waitFor()
  }
  return 'claimed'
}
async function main() {
  const config=JSON.parse(fs.readFileSync(path.join(folder,'config.json'),'utf8').replace(/^\uFEFF/,''))
  const stateFile=path.join(folder,'state.json')
  const state=fs.existsSync(stateFile)?JSON.parse(fs.readFileSync(stateFile,'utf8')):{}
  const save=()=>{fs.writeFileSync(stateFile+'.tmp',JSON.stringify(state));fs.renameSync(stateFile+'.tmp',stateFile)}
  const guard=()=>{
    if (!config.adapter || ps('route')!==config.adapter) throw Error('vpn')
  }
  guard()
  const login=process.argv.includes('--login')
  const context=await chromium.launchPersistentContext(path.join(folder,'EpicProfile'),{
    executablePath:engine(),headless:!login,locale:'en-US',serviceWorkers:'block'
  })
  let checking=false
  const timer=setInterval(()=>{
    if(checking) return
    checking=true
    try {guard()} catch {context.close().catch(()=>{})}
    finally {checking=false}
  },15000)
  try {
    const page=context.pages()[0] || await context.newPage()
    page.setDefaultTimeout(20000)
    guard()
    if(login) {
      const closed=new Promise(resolve=>context.once('close',resolve))
      await page.goto(home,{waitUntil:'domcontentloaded'})
      await closed
      return
    }
    const response=await context.request.get('https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=en-US&country='+config.country+'&allowCountries='+config.country)
    if(!response.ok()) throw Error('feed')
    const items=(await response.json()).data.Catalog.searchStore.elements
    if(!items.length) throw Error('empty')
    const games=offers(items)
    log('Активных раздач базовых игр '+games.length)
    for(const game of games) {
      if(state[game.id]==='done') continue
      guard()
      const pending=state[game.id]==='pending'
      const today=new Date().toDateString()
      if(state['retry'+game.id]===today) continue
      try {
        const result=await claim(page,game,guard,()=>{
          if(pending) throw Error('pending')
          state[game.id]='pending'
          save()
        })
        if(result==='claimed'||pending) notify('В библиотеке — '+game.title,game.url)
        else log('Уже в библиотеке — '+game.title)
        state[game.id]='done'
      } catch {
        state['retry'+game.id]=today
        notify('Получение не подтверждено — '+game.title+'. Проверьте вход, CAPTCHA и заказ.',game.url)
      }
      save()
    }
  } finally {clearInterval(timer); await context.close()}
}
if(require.main===module) main().catch(()=>{
  notify('Проверка не завершена. Проверьте сеть, браузер и вход в Epic.')
  process.exitCode=1
})
module.exports={claim}
