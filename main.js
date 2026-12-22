const {app,BrowserWindow,dialog,powerMonitor}=require('electron')
const {createVault}=require('./vault')
const {config}=require('./config')
const {readConfig}=require('./moba')
let vault
const fs=require('fs'),path=require('path')
const {sshSession}=require('./ssh-host')
const {session,shells}=require('./backend')
const {transport,ports}=require('./transports')
const {terminalIO,writeLog,stopLog}=require('./terminal-io')
const {ztransfer}=require('./ztransfer')
const {stageFile,uploadFiles,cleanupStaged}=require('./transfer')
app.on('will-quit',cleanupStaged)
function create(boot=null,transfer=null){
 const win=new BrowserWindow({width:1280,height:800,minWidth:900,minHeight:580,backgroundColor:'#10151e',
 titleBarStyle:'hidden',titleBarOverlay:{color:'#181f2b',symbolColor:'#cdd7e4',height:40},
 webPreferences:{preload:path.join(__dirname,'preload.js'),sandbox:true}})
 const wc=win.webContents, sessions=new Map()
 const owner={wc,sessions}
 let pending=transfer
 const unfreeze=route=>{
   const events=route.events||[]
   route.events=null
   for(const [kind,data] of events)route.send(kind,data)
 }
 win.once('closed',()=>{if(pending)pending.fail()})
 wc.setWindowOpenHandler(()=>({action:'deny'}))
 wc.on('will-navigate',e=>e.preventDefault())
 function clear(){for(const s of sessions.values())s.end()}
 wc.on('will-prevent-unload',event=>{
   if(dialog.showMessageBoxSync(win,{message:'Bỏ thay đổi chưa lưu và đóng cửa sổ?',buttons:['Ở lại','Đóng'],cancelId:0})===1)event.preventDefault()
 })
 win.on('closed',clear)
 wc.on('render-process-gone',clear)
 wc.on('did-start-loading',clear)
 async function verify(host,port,hash){
   const file=path.join(app.getPath('userData'),'hosts.json'),id=host+':'+port
   const read=()=>fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{}
   const known=read()[id]
   if(known===hash)return true
   if(known){dialog.showErrorBox('Khóa SSH đã thay đổi',id+' · Đã chặn kết nối. Hãy xác minh với quản trị viên.');return false}
   const {response}=await dialog.showMessageBox(win,{type:'warning',message:'Xác minh máy chủ '+id,
    detail:'Đối chiếu dấu vân tay với quản trị viên trước khi lưu.\nSHA256:'+hash,buttons:['Hủy','Tin cậy và lưu'],cancelId:0,defaultId:0})
   if(response!==1)return false
   const all=read()
   if(all[id])return all[id]===hash
   fs.writeFileSync(file,JSON.stringify({...all,[id]:hash}))
   return true
 }
 wc.ipc.handle('action',async(event,op,id,...args)=>{
   if(event.senderFrame!==wc.mainFrame)throw Error('Invalid frame')
   const s=sessions.get(id)
   switch(op){
    case 'io':return terminalIO(win,s,...args)
    case 'stats':{
      if(!s)throw Error('Phiên đã đóng')
      if(s.route.type==='SSH')return s.file('metrics')
      if(Object.hasOwn(shells,s.route.type))return require('./metrics').localMetrics()
      throw Error('Chỉ hỗ trợ SSH Linux và máy cục bộ')
    }
    case 'zmodem':{
      if(!s||!['SSH','Serial'].includes(s.route.type))throw Error('ZMODEM cần SSH hoặc Serial')
      const r=s.route
      if(r.z){r.z.abort();return false}
      const role=args[0]
      const source=role==='send'?(await dialog.showOpenDialog(win,{title:'Chọn tệp gửi qua ZMODEM',properties:['openFile']})).filePaths[0]:null
      if(role==='send'&&!source||!sessions.has(id))return false
      r.z=ztransfer({role,source,write:d=>s.write(d),output:d=>r.send('data',d),
        notify:msg=>r.send('notice',msg),finish:msg=>{r.z=null;r.send('zend',msg)},
        chooseTarget:async name=>(await dialog.showSaveDialog(win,{defaultPath:name,title:'Lưu tệp ZMODEM'})).filePath})
      return true
    }
    case 'boot':{
      const value=boot
      boot=null
      return value
    }
    case 'workspace':create({workspace:id});return
    case 'freeze':{
      if(!s||s.route.events)throw Error('Phiên không sẵn sàng')
      s.route.events=[]
      s.route.timeout=setTimeout(()=>unfreeze(s.route),15000)
      return
    }
    case 'thaw':if(s){clearTimeout(s.route.timeout);unfreeze(s.route)}return
    case 'detach':{
      if(!s?.route.events)throw Error('Không thể chuyển phiên')
      clearTimeout(s.route.timeout)
      return new Promise((resolve,reject)=>{
        const route=s.route
        let child,done=false
        const fail=()=>{
          if(done)return
          done=true
          clearTimeout(timeout)
          unfreeze(route)
          reject(Error('Cửa sổ mới chưa sẵn sàng'))
          if(child&&!child.isDestroyed())child.destroy()
        }
        const timeout=setTimeout(fail,15000)
        child=create({tab:args[0]},{id,fail,claim(target){
          if(done||sessions.get(id)!==s)return false
          done=true
          clearTimeout(timeout)
          sessions.delete(id)
          target.sessions.set(id,s)
          route.owner=target
          unfreeze(route)
          resolve(true)
          return true
        }})
      })
    }
    case 'claim':{
      if(!pending||pending.id!==id||!pending.claim(owner))throw Error('Không thể nhận phiên')
      pending=null
      return
    }
    case 'drag':{
      const file=await stageFile(s,args[0])
      if(!wc.isDestroyed())wc.startDrag({file,icon:await app.getFileIcon(file)})
      return
    }
    case 'drop':return uploadFiles(s,args[0],args[1],async names=>
      (await dialog.showMessageBox(win,{message:'Tải '+names.length+' tệp lên '+args[0]+'?',detail:names.slice(0,10).join('\n')+'\nTệp trùng tên sẽ bị ghi đè.',buttons:['Hủy','Tải lên'],cancelId:0})).response===1)
    case 'vault':return vault.action(id,args[0])
    case 'export':{
      const json=JSON.stringify(config(id),null,2)
      if(Buffer.byteLength(json)>10*1024*1024)throw Error('Cấu hình vượt quá 10 MiB')
      const {filePath}=await dialog.showSaveDialog(win,{defaultPath:'xterm-session.json',filters:[{name:'JSON',extensions:['json']}]})
      if(!filePath)return false
      if(!filePath.toLowerCase().endsWith('.json')||path.dirname(filePath).toLowerCase()===app.getPath('userData').toLowerCase())throw Error('Chọn tệp .json ngoài thư mục dữ liệu ứng dụng')
      fs.writeFileSync(filePath,json)
      return true
    }
    case 'import':{
      const [file]=(await dialog.showOpenDialog(win,{properties:['openFile'],filters:[
        {name:'Xterm Session / MobaXterm',extensions:['json','mxtsessions']},
        {name:'MobaXterm',extensions:['mxtsessions']},{name:'JSON',extensions:['json']}]})).filePaths
      if(!file)return
      return readConfig(file)
    }
    case 'info':return Object.keys(shells)
    case 'ports':return ports()
    case 'place':return s?.place?.({...args[0],parent:win.getNativeWindowHandle().readBigUInt64LE().toString()})
    case 'window':create();return
    case 'start':{
      if(s)throw Error('Trùng phiên')
      const cfg=vault.resolve(args[0])
      const route={owner,events:null,id,type:cfg.type}
      const send=route.send=(kind,data)=>{
        if(route.events){route.events.push([kind,data]);return}
        const recipient=route.owner
        if(kind==='exit')recipient.sessions.delete(id)
        if(!recipient.wc.isDestroyed())recipient.wc.send('event',id,kind,data)
      }
      function receive(kind,data){
        if(kind==='data'){
          if(route.z)return route.z.consume(data)
          writeLog(route,data)
        }
        if(kind==='exit'){stopLog(route);route.z?.abort()}
        send(kind,data)
      }
      const item=['RDP','VNC','Telnet','Serial','FTP','FTPS'].includes(cfg.type)
        ?transport(receive,win.getNativeWindowHandle().readBigUInt64LE().toString()):(['SSH','SFTP'].includes(cfg.type)?sshSession:session)(receive,verify)
      item.route=route
      sessions.set(id,item)
      item.start(cfg)
      return
    }
    case 'end':return s?.end()
    case 'write':if(!s?.route.z?.active)return s?.write(args[0]);return
    case 'break':case 'interrupt':return s?.file(op)
    case 'mkdir':case 'create':case 'rename':case 'remove':return s.file(op,...args)
    case 'resize':return s?.resize(...args)
    case 'key':return (await dialog.showOpenDialog(win,{properties:['openFile']})).filePaths[0]
    case 'get':{
      const {filePath}=await dialog.showSaveDialog(win,{defaultPath:path.basename(args[0])})
      if(filePath)return s.file('get',args[0],filePath)
      return
    }
    case 'put':{
      const {filePaths}=await dialog.showOpenDialog(win,{properties:['openFile','multiSelections']})
      for(const src of filePaths){
        const dest=path.posix.join(args[0],path.basename(src))
        if((await dialog.showMessageBox(win,{message:'Tải lên '+dest+'? File trùng tên sẽ bị ghi đè.',buttons:['Bỏ qua','Tải lên']})).response)
          await s.file('put',dest,src)
      }
      return
    }
    case 'list':case 'read':case 'writeFile':return s.file(op==='writeFile'?'write':op,...args)
   }
 })
 win.loadFile('index.html')
 return win
}
if(!app.requestSingleInstanceLock())app.quit()
else {
 app.on('second-instance',()=>{if(vault)create()})
 app.whenReady().then(()=>{
   vault=createVault(path.join(app.getPath('userData'),'vault.json'),()=>{
     for(const w of BrowserWindow.getAllWindows())w.webContents.send('event',null,'vault')
   })
   powerMonitor.on('lock-screen',vault.lock)
   powerMonitor.on('suspend',vault.lock)
   create()
 })
}
app.on('window-all-closed',()=>app.quit())
