const assert = require('node:assert/strict')
const {chromium}=require('playwright-core')
const {offers,safeOrder}=require('./rules.cjs')
const {claim}=require('./epic.cjs')
const game={title:'Test Game',id:'1',offerType:'BASE_GAME',productSlug:'test-game',
price:{totalPrice:{discountPrice:0,originalPrice:100}},
promotions:{promotionalOffers:[{promotionalOffers:[{startDate:'2026-01-01',endDate:'2026-02-01',discountSetting:{discountPercentage:0}}]}]}}
const list=offers([game,game,{...game,id:'2',offerType:'DLC'},{...game,id:'3',price:{totalPrice:{discountPrice:1,originalPrice:100}}}],Date.parse('2026-01-10'))
assert.equal(list.length,1)
assert.equal(offers([game],Date.parse('2026-02-01')).length,0)
for(const value of ['1.00','-1','0.01','$10.00','0 + tax','','0\nTotal 1']) assert(!safeOrder('Test Game\nTotal\n'+value,game.title))
assert(!safeOrder('Other Game\nTotal $0.00',game.title))
assert(safeOrder('Test Game\nTotal\n0,00 ₽',game.title))
async function test(){
 const browser=await chromium.launch({...(process.platform==='win32'?{executablePath:require('./browser.cjs').engine()}:{channel:'chrome'}),args:['--disable-background-networking']})
 try {
 for(const mode of ['free','paid','owned','vpn','pending','unconfirmed']){
  const page=await browser.newPage()
  page.setDefaultTimeout(1300)
  let marked=false, clicked=false
  await page.exposeFunction('clicked',()=>{clicked=true})
  await page.route('**/*',route=>route.fulfill({contentType:'text/html',body:route.request().url().endsWith('/order')?
    '<div>Test Game</div><div>Total</div><div>'+(mode==='paid'?'$1.00':'$0.00')+'</div><button onclick="clicked().then(()=>parent.postMessage(1,\'*\'))">Place Order</button>':
    mode==='owned'?'<div>In Library</div>':
    '<div>Free</div><button onclick="document.querySelector(\'iframe\').src=\'/order\'">Get</button><div id="webPurchaseContainer"><iframe></iframe></div>'+(mode==='unconfirmed'?'':'<script>onmessage=()=>document.body.innerText="In Library"</script>')}))
  const run=claim(page,list[0],()=>{if(mode==='vpn')throw Error('vpn')},()=>{if(mode==='pending')throw Error('pending');marked=true})
  if(mode==='free'||mode==='owned') assert.equal(await run,mode==='free'?'claimed':'owned')
  else await assert.rejects(run)
  assert.equal(marked,mode==='free'||mode==='unconfirmed')
  assert.equal(clicked,marked)
  console.log(mode,'OK')
  await page.close()
 }
 }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
