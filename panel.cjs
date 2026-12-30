const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const secret=require('node:crypto').randomBytes(32).toString('hex')
module.exports=function panel(handle,idle){
 let origin,timer
 const clients=new Set()
 function expire(){clearTimeout(timer);timer=setTimeout(()=>{if(!clients.size)idle()},15000)}
 const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('X-Frame-Options','DENY')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'")
  const reject=()=>res.writeHead(403).end()
  if('http://'+req.headers.host!==origin)return reject()
  if(req.method==='GET'&&['/','/ui.js'].includes(req.url)){
   const js=req.url==='/ui.js'
   res.setHeader('Content-Type',(js?'text/javascript':'text/html')+'; charset=utf-8')
   return res.end(fs.readFileSync(path.join(__dirname,js?'ui.js':'ui.html')))
  }
  if(req.method!=='POST'||req.headers.origin!==origin||req.headers['x-autogift']!==secret)return reject()
  if(req.url==='/events'){
   res.writeHead(200,{'Content-Type':'text/event-stream'})
   clients.add(res)
   res.write('data: ready\n\n')
   res.on('close',()=>{clients.delete(res);expire()})
   return
  }
  if(req.url!=='/api')return reject()
  try{
   let body=''
   req.setEncoding('utf8')
   for await(const part of req){body+=part;if(body.length>4096)return reject()}
   const [cmd,arg]=JSON.parse(body)
   const result=await handle(cmd,arg)
   res.setHeader('Content-Type','application/json')
   res.end(JSON.stringify(result))
  }catch{res.writeHead(400).end()}
 })
 return {
  async address(){
   if(!origin){
    await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)})
    origin='http://127.0.0.1:'+server.address().port
   }
   expire()
   return origin+'/#'+secret
  },
  update(notice=''){for(const client of clients)client.write('data: '+JSON.stringify(notice)+'\n\n')},
  connected(){return clients.size>0},
  close(){clearTimeout(timer);server.closeAllConnections();server.close()}
 }
}
