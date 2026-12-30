const path=require('node:path'),fs=require('node:fs')
const {promisify}=require('node:util')
const exec=promisify(require('node:child_process').execFile)
const root=path.dirname(__dirname)
process.env.PLAYWRIGHT_BROWSERS_PATH=path.join(root,'Browsers')
function find(names){
 for(const base of [process.env.ProgramFiles,process.env['ProgramFiles(x86)'],process.env.LOCALAPPDATA]){
  if(!base)continue
  for(const name of names){
   const file=path.join(base,name)
   if(fs.existsSync(file))return file
  }
 }
}
function engine(){
 const bundled=require('playwright-core').chromium.executablePath()
 if(fs.existsSync(bundled))return bundled
 return find(['Google/Chrome/Application/chrome.exe'])
}
async function install(){
 const cli=path.join(path.dirname(require.resolve('playwright-core')),'cli.js')
 await exec(process.execPath,[cli,'install','chromium','--no-shell'],{windowsHide:true,timeout:1200000,maxBuffer:8000000,env:{...process.env,PLAYWRIGHT_DOWNLOAD_CONNECTION_TIMEOUT:'120000'}})
 if(!engine())throw Error('Missing browser')
}
async function open(url){
 const zen=find(['Zen Browser/zen.exe','Zen/zen.exe','Programs/Zen Browser/zen.exe','Programs/Zen/zen.exe'])
 if(zen){
  const child=require('node:child_process').spawn(zen,[url],{detached:true,stdio:'ignore'})
  try{
   await new Promise((ok,fail)=>{child.once('spawn',ok);child.once('error',fail)})
   child.unref()
   return
  }catch{}
 }
 await exec('powershell.exe',['-NoProfile','-NonInteractive','-Command','Start-Process -FilePath $env:EG_LINK'],{windowsHide:true,env:{...process.env,EG_LINK:url}})
}
module.exports={open,engine,install}
