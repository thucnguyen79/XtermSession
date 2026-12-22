const {app,BrowserWindow}=require('electron')
const path=require('node:path')
const root=path.resolve(__dirname,'dist','XtermSession','resources','app')
const {readConfig}=require(path.join(root,'moba.js'))
const file=process.argv[2]
const dry=process.argv.includes('--verify')
app.setPath('userData',path.join(app.getPath('appData'),'xterm-session'))
if(!app.requestSingleInstanceLock())throw Error('Đóng Xterm Session trước khi nhập.')
app.whenReady().then(async()=>{
 const data=readConfig(file)
 if(data.format!=='moba')throw Error('Chỉ nhận .mxtsessions')
 const win=new BrowserWindow({show:false,webPreferences:{preload:path.join(root,'preload.js'),sandbox:true}})
 const wc=win.webContents
 wc.ipc.handle('action',(_,op)=>{
   if(op==='info')return ['PowerShell']
   if(op==='vault')return {unlocked:false,entries:[]}
   if(op==='boot')return {maintenance:true}
   if(op==='source')return data
   throw Error('Import only')
 })
 await win.loadFile(path.join(root,'index.html'))
 const result=await wc.executeJavaScript('(async()=>{const data=await run("source");const before=sshProfiles().length;const added='+
   (dry?'0':'mergeConfig(data,false)')+
   ';const list=sshProfiles();const matched=data.profiles.filter(p=>list.some(x=>x.name===p.name&&x.host===p.host&&x.port===p.port&&x.user===p.user&&x.type===p.type&&x.group===p.group&&x.key===p.key&&x.needsKey===p.needsKey));return {before,added,total:list.length,matched:matched.length,expected:data.profiles.length,remaining:newMobaProfiles(data).length,keys:matched.filter(x=>x.key).length,needsKey:matched.filter(x=>x.needsKey).map(x=>x.name)}})()')
 wc.session.flushStorageData()
 console.log(JSON.stringify(result))
 if(result.remaining||result.total!==result.before+result.added)throw Error('Đối chiếu chưa khớp')
 win.destroy()
 app.quit()
}).catch(err=>{console.error(err.message);app.exit(1)})
