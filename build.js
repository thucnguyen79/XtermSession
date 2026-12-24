require('./compile')
const fs=require('node:fs'),path=require('node:path')
const output=path.resolve('dist','XtermSession')
const target=path.join(output,'resources','app')
fs.mkdirSync(target,{recursive:true})
fs.cpSync('node_modules/electron/dist',output,{recursive:true,filter:s=>!s.endsWith('default_app.asar')})
fs.renameSync(path.join(output,'electron.exe'),path.join(output,'XtermSession.exe'))
fs.copyFileSync('README.md',path.join(output,'README.md'))
fs.copyFileSync('NODE-LICENSE.txt',path.join(output,'NODE-LICENSE.txt'))
for(const file of ['tabs.js','tab-host.js','vnc-host.js','vnc.html','vnc.js','vnc-preload.js','highlight-editor.js','highlight.js','terminal-tools.js','terminal-text.js','terminal-io.js','metrics.js','ztransfer.js','sidebar.js','moba.js','ssh-host.js','shell-host.js','files.js','workspace.js','transfer.js','RdpHost.exe','remote.js','transports.js','main.js','backend.js','preload.js','ui.js','manage.js','vault.js','config.js','index.html','style.css','package.json']){
 fs.copyFileSync(file,path.join(target,file))
}
const icons=new Set(Array.from(['highlight-editor.js','terminal-tools.js','files.js','workspace.js','index.html','remote.js','ui.js','manage.js'].map(f=>fs.readFileSync(f,'utf8')).join(' ').matchAll(/['"]([a-z0-9-]+)['"]/g),m=>m[1]+'.svg'))
icons.add('search.svg')
for(const pkg of ['zmodem.js','crc-32','node-win-x64','codemirror','serialport','@serialport','node-gyp-build','debug','ms','basic-ftp','@novnc','@xterm','lucide-static','node-pty','ssh2','asn1','safer-buffer','bcrypt-pbkdf','tweetnacl']){
 const src=path.join('node_modules',pkg)
 fs.cpSync(src,path.join(target,src),{recursive:true,filter:s=>{
   const name=path.basename(s)
   if(pkg==='lucide-static'&&s!==src){
     return name==='icons'||icons.has(name)||name.startsWith('LICENSE')||name==='package.json'
   }
   if(path.basename(path.dirname(s))==='prebuilds')return name==='win32-x64'
   return !['test','examples','.github','deps'].includes(name)&&!name.endsWith('.pdb')
 }})
}
console.log(output)
