from pathlib import Path
import zipfile,hashlib,subprocess,os
import shutil
project=Path(__file__).resolve().parent
os.chdir(project)
tools=Path(os.environ.get('EGS_BUILD_DIR',Path.home()/'Library/Application Support/EGSAutoGift/development')).resolve()
build=tools/'build'
modules=Path('node_modules') if Path('node_modules/playwright-core').exists() else tools/'node_modules'
assert (modules/'playwright-core/index.js').is_file()
node=build/'package/bin/node.exe'
assert hashlib.sha256(node.read_bytes()).hexdigest()=='48d1892809ac34d21aed7b21b3fbf6d6a4273b34a6637215e02f2d8fcefcb38e'
with zipfile.ZipFile(build/'runtime.zip','w',zipfile.ZIP_DEFLATED,compresslevel=5) as z:
 z.write(node,'node.exe')
 z.write(build/'LICENSE-Node.txt','LICENSE-Node.txt')
 z.write(build/'go/LICENSE','LICENSE-Go.txt')
 for name in ['browser.cjs','panel.cjs','epic.cjs','rules.cjs','desktop.cjs','ui.html','ui.js','startup.ps1','notify.ps1','route.ps1']: z.write(name)
 for p in (modules/'playwright-core').rglob('*'):
  if p.is_file() and p.name!='.DS_Store' and p.suffix.lower()!='.md': z.write(p,Path('node_modules')/p.relative_to(modules))
out=project/'dist/EGS АutoGift.exe'
out.parent.mkdir(exist_ok=True)
shutil.copyfile('launcher.go',tools/'launcher.go')
subprocess.run([build/'go/bin/go','build','-trimpath','-ldflags=-s -w -H=windowsgui','-o',out,'launcher.go'],check=True,cwd=tools,env=dict(os.environ,GOOS='windows',GOARCH='amd64',CGO_ENABLED='0',GOCACHE=str(build/'cache')))
exe=out.read_bytes()
assert exe.startswith(b'MZ') and Path(build/'runtime.zip').read_bytes() in exe
assert zipfile.ZipFile(build/'runtime.zip').testzip() is None
print(out,len(exe),hashlib.sha256(exe).hexdigest())
