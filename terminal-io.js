const {clipboard,Menu,dialog,app,shell,BrowserWindow}=require('electron')
const fs=require('node:fs'),path=require('node:path')
const {stripVTControlCharacters}=require('node:util')
const {StringDecoder}=require('node:string_decoder')
const {config}=require('./config')
const {readConfig}=require('./moba')
function configDirectory(){
 const root=path.join(app.getPath('userData'),'configs')
 fs.mkdirSync(root,{recursive:true})
 return root
}
function configPath(name){
 if(typeof name!=='string'||!name.trim()||name.length>100||/[<>:"/\\|?*\x00-\x1f]|[. ]$/.test(name)||/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(name))throw Error('Tên cấu hình không hợp lệ')
 return path.join(configDirectory(),name+'.json')
}
function popup(win,items){
 return new Promise(resolve=>{
   let selection
   const map=([label,action,enabled=true])=>!label?{type:'separator'}:Array.isArray(action)?
     {label,submenu:action.map(map),enabled}:{label,enabled,click:()=>{selection=action;resolve(action)}}
   Menu.buildFromTemplate(items.map(map)).popup({window:win,callback:()=>setImmediate(()=>resolve(selection))})
 })
}
async function printTerminal(win,text,font,size){
 const target=new BrowserWindow({show:false,parent:win,webPreferences:{sandbox:true}})
 try{
   await target.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent('<!doctype html><meta charset="utf-8"><title>Xterm Session</title><pre style="white-space:pre-wrap;overflow-wrap:anywhere"></pre>'))
   const wc=target.webContents
   await wc.executeJavaScript('((text,font,size)=>{const p=document.querySelector("pre");p.textContent=text;p.style.fontFamily=font;p.style.fontSize=size+"px"})('+[text,font,size].map(x=>JSON.stringify(x)).join(',')+')')
   await new Promise((resolve,reject)=>wc.print({silent:false},(ok,reason)=>ok||/cancel/i.test(reason)?resolve():reject(Error(reason))))
 }finally{target.destroy()}
}
function stopLog(route){
 if(!route?.log)return
 const {stream,decoder}=route.log
 route.log=null
 stream.end(stripVTControlCharacters(decoder.end()))
}
function writeLog(route,data){
 const log=route.log
 if(!log)return
 const text=typeof data==='string'?data:log.decoder.write(Buffer.from(data))
 log.stream.write(stripVTControlCharacters(text).replace(/\r(?!\n)/g,'\n'))
}
async function terminalIO(win,s,action,...args){
 const [value,extra]=args
 switch(action){
   case 'menu':return popup(win,value)
   case 'paste':return clipboard.readText()
   case 'copy':if(value)clipboard.write(extra?{text:value,rtf:extra}:{text:value});return
   case 'folder':return shell.openPath(configDirectory())
   case 'configs':return fs.readdirSync(configDirectory(),{withFileTypes:true})
     .filter(f=>f.isFile()&&/\.json$/i.test(f.name)).map(f=>f.name.slice(0,-5))
   case 'storeConfig':{
     const text=JSON.stringify(config(extra),null,2)
     if(Buffer.byteLength(text)>10485760)throw Error('Cấu hình vượt quá 10 MiB')
     await fs.promises.writeFile(configPath(value),text,{flag:'wx'})
     return
   }
   case 'loadConfig':return readConfig(configPath(value))
   case 'trashConfig':{
     const file=configPath(value)
     if((await dialog.showMessageBox(win,{message:'Đưa '+path.basename(file)+' vào Thùng rác?',buttons:['Hủy','Đồng ý'],cancelId:0})).response===1)await shell.trashItem(file)
     return
   }
   case 'fullscreen':win.setFullScreen(!win.isFullScreen());return
   case 'print':return printTerminal(win,...args)
   case 'save':{
     const ext=extra==='rtf'?'rtf':'txt'
     const {filePath}=await dialog.showSaveDialog(win,{defaultPath:'terminal.'+ext,filters:[{name:ext.toUpperCase(),extensions:[ext]}]})
     if(filePath)await fs.promises.writeFile(filePath,value)
     return !!filePath
   }
   case 'log':{
     if(!s)throw Error('Phiên đã đóng')
     const r=s.route
     if(r.log){stopLog(r);return false}
     const {filePath}=await dialog.showSaveDialog(win,{title:'Ghi đầu ra terminal · Có thể chứa thông tin nhạy cảm',defaultPath:'session-'+Date.now()+'.log',filters:[{name:'Log',extensions:['log','txt']}]})
     if(!filePath||!r.owner.sessions.has(r.id))return false
     const stream=fs.createWriteStream(filePath,{flags:'a'})
     r.log={stream,decoder:new StringDecoder('utf8')}
     stream.on('error',e=>{r.log=null;r.send('logerror',e.message)})
     return true
   }
 }
}
module.exports={terminalIO,stopLog,writeLog}
