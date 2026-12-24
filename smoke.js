const {app}=require('electron'),fs=require('fs'),path=require('path')
const dir=fs.mkdtempSync(path.join(app.getPath('temp'),'xterm-check-'))
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows')
app.setPath('userData',dir)
fs.mkdirSync(path.join(dir,'exports'))
const backup=path.join(dir,'exports','test-export.json')
require('electron').dialog.showSaveDialog=async()=>({filePath:backup})
require('electron').dialog.showOpenDialog=async()=>({filePaths:[backup]})
setTimeout(()=>{console.error('timeout');app.exit(1)},90000)
app.once('browser-window-created',(_,win)=>{
 const wc=win.webContents
 wc.on('console-message',d=>console.log(d.message,d.lineNumber))
 const js=code=>wc.executeJavaScript(code)
 wc.once('did-finish-load',async()=>{
  try{
   await new Promise(r=>setTimeout(r,2700))
   console.log(await js("document.body.innerText"))
   await js("current.term.input('echo (40+2)\\r');document.querySelector('.primary').click();document.querySelector('#cancel').click()")
   await new Promise(r=>setTimeout(r,900))
   console.log(await js("Array.from({length:10},(_,i)=>current.term.buffer.active.getLine(i)?.translateToString(true))"))
   if(!await js("Array.from({length:10},(_,i)=>current.term.buffer.active.getLine(i)?.translateToString(true)).includes('42')"))throw Error('powershell')
   await js("document.querySelector('[data-layout=cols]').click()")
   await new Promise(r=>setTimeout(r,1200))
   if(!await js("tabs.length===2&&tabs.every(t=>!t.state&&t.term.cols>10)"))throw Error('split')
   const waitFor=async expression=>{
    for(let i=0;i<80;i++){
     if(await js(expression))return
     await new Promise(r=>setTimeout(r,60))
    }
    throw Error(expression+' '+await js('JSON.stringify([dlg.innerText,current.state,current.dir,document.body.innerText.slice(-700)])'))
   }
   await js(`window.alert=msg=>console.error(msg)
    window.fillForm=values=>{
     for(const [k,v] of Object.entries(values))$('form').elements.namedItem(k).value=v
     $('#ok').click()
    }
    save('profiles',[{id:'legacy',host:'localhost',port:'22',name:'Legacy',user:'tester',tunnels:[]}])
    profiles()
    $('#profiles details button').click()
    if(!$('[name=password]'))throw Error('legacy')
    $('#cancel').click()
    $('#groups').click();fillForm({name:'Development'});$('#cancel').click()
    $('#vault').click();fillForm({next:'temporary-demo',again:'temporary-demo'})`)
   await waitFor("!!$('[data-private]')&&!$('#ok').disabled")
   await js("$('#ok').click();fillForm({name:'demo',user:'tester',secret:'secret-for-test'})")
   await waitFor("vaultState.entries.length===1&&!$('#ok').disabled")
   await js(`$('#cancel').click();$('#new').click();$('.choices button').click()
    $('[name=credential]').selectedIndex=1;$('[name=credential]').onchange()
    fillForm({name:'Demo',host:'localhost',group:'Development'})
    if(!sshProfiles()[1]?.credential)throw Error('profile')
    $('#transfer').click();$('#fields button:last-child').click()`)
   await waitFor("!dlg.open")
   if(/secret-for-test|credential|temporary-demo/.test(fs.readFileSync(backup,'utf8')))throw Error('export')
   await js("$('#transfer').click();$('#fields button').click()")
   await waitFor("!!$('.preview')")
   await js("$('#ok').click();run('vault','lock')")
   await waitFor("!vaultState.unlocked&&sshProfiles().length===4&&sshProfiles()[3].name==='Demo (2)'")
   await js("connect(sshProfiles()[1]);fillForm({password:'temporary-demo'})")
   await waitFor("dlg.open&&$('h2').textContent.includes('Kết nối')&&!$('[name=password]')")
   await js(`$('#cancel').click()
    for(const [i,type] of Object.keys(protocols).entries()){
      $('#new').click();$('.choices').children[i].click()
      fillForm({name:type,host:type==='Serial'?'COM4':'localhost',...($('[name=user]')?{user:'dev'}:{})})
      if(sshProfiles().at(-1).type!==type)throw Error('Form '+type)
    }
    $('#transfer').click();$('#fields button:last-child').click()`)
   await waitFor('!dlg.open')
   if(new Set(JSON.parse(fs.readFileSync(backup)).profiles.map(x=>x.type)).size!==8)throw Error('protocol export')
   await js("$('#transfer').click();$('#fields button').click()")
   await waitFor("!!$('.preview')")
   await js("$('#ok').click()")
   await waitFor("new Set(sshProfiles().slice(-8).map(x=>x.type)).size===8&&sshProfiles().length===24")
   await js("run('ports')")
   await require('./smoke-terminal')(js,wc,waitFor,dir)
   await js(`star(sshProfiles()[0])
    if(!$('.starred'))throw Error('favorites')
    $('#settings').click()
    fillForm({theme:'ocean',font:17,fg:'#eeeeee',bg:'#102030',accent:'#5adeba'})
    if(current.term.options.fontSize!==17||current.term.options.theme.background!=='#102030')throw Error('theme')
    editFile(current,'/etc/config.py','def main():\\n    return 42')
    if($('#mode').value!=='Python'||!$('.cm-keyword'))throw Error('editor highlight')
    $('#cancel').click()
    current.term.input('$xtValue=8921\\r')`)
   await new Promise(r=>setTimeout(r,450))
   await js("$('#workspace').click();fillForm({name:'demo workspace'})")
   const child=()=>new Promise(resolve=>app.once('browser-window-created',(_,w)=>{
     w.webContents.on('console-message',d=>console.log('child',d.message,d.lineNumber))
     w.webContents.once('did-finish-load',()=>resolve(w))
   }))
   const restore=child()
   await js("run('workspace',read('workspaces',[])[0])")
   const restored=await restore
   await new Promise(r=>setTimeout(r,1300))
   if(!await restored.webContents.executeJavaScript("tabs.length===2&&layout==='cols'&&tabs[0]===current"))throw Error('workspace')
   restored.close()
   const popup=child()
   await js('detach(current)')
   const separate=await popup
   await waitFor('tabs.length===1')
   await separate.webContents.executeJavaScript("current.term.input('echo ($xtValue+1)\\r')")
   await new Promise(r=>setTimeout(r,850))
   const lines=await separate.webContents.executeJavaScript("Array.from({length:20},(_,i)=>current.term.buffer.active.getLine(i)?.translateToString(true))")
   console.log('Detached shell',lines)
   if(!lines.includes('8922')||!lines.includes('42'))throw Error('detached shell')
   const back=async w=>{
     const id=await w.webContents.executeJavaScript('current.id')
     const menu=require('electron').Menu.prototype,old=menu.popup
     menu.popup=function(){this.items.find(i=>i.label==='Gộp về cửa sổ chính'&&i.enabled).click()}
     try{
       await w.webContents.executeJavaScript("$('.tab').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));true")
       await waitFor("current?.id==='"+id+"'&&!current.moving")
     }finally{menu.popup=old}
   }
   await back(separate)
   await js("current.term.input('echo ($xtValue+2)\\r')")
   await waitFor("plainBuffer(current.term).includes('8923')&&plainBuffer(current.term).includes('8922')")
   console.log('Reattached original shell and history PASS')
   const moveId=await js('current.id')
   const another=child()
   await js("run('window')")
   const dest=await another,other=code=>dest.webContents.executeJavaScript(code)
   await waitFor("(async()=> (await run('windows')).others.some(w=>w.id==="+dest.id+"))()")
   await other("$('#settings').click();true")
   await js("detach(current,"+dest.id+")")
   if(!await js("current.id==='"+moveId+"'&&!current.moving"))throw Error('failed handoff lost source')
   await other("$('#cancel').click();true")
   const token=await js("(()=>{const dt=new DataTransfer();$('.tab.selected').dispatchEvent(new DragEvent('dragstart',{dataTransfer:dt,bubbles:true}));return dt.getData(tabFormat)})()")
   if(!token)throw Error('drag start')
   await other("(()=>{const dt=new DataTransfer();dt.setData(tabFormat,'"+token+"');tabBar.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}))})()")
   await waitFor("tabs.length===1")
   if(!await other("tabs[0].id==='"+moveId+"'"))throw Error('drag placement')
   const anotherTab=child()
   await js("detach(current)")
   const third=await anotherTab
   await js("run('gather')")
   await waitFor("tabs.length===3&&tabs.every(t=>!t.moving&&!t.state)&&new Set(tabs.map(t=>t.id)).size===3")
   await waitFor("(async()=>!(await run('windows')).others.length)()")
   await js("select(tabs.find(t=>t.id==='"+moveId+"'));current.term.input('echo ($xtValue+3)\\r')")
   await waitFor("plainBuffer(current.term).includes('8924')")
   console.log('Rejected transfer, drag across windows, merge three windows PASS')
   await js("select(tabs[0]);$('#panes').className=layout='one';select(tabs[0]);true")
   await require('./smoke-sftp')(js,waitFor,wc,child,back)
   let connections=0
   app.once('web-contents-created',(_,view)=>{
     view.on('console-message',d=>console.log('VNC',d.message,d.lineNumber,d.sourceId))
     view.on('preload-error',(_,p,e)=>console.error(p,e))
   })
   const server=require('net').createServer(socket=>{
     connections++
     socket.on('error',()=>{})
     socket.write('RFB 003.008\n')
     let state=0
     socket.on('data',()=>{
       if(state===0)socket.write(Buffer.from([1,1]))
       else if(state===1)socket.write(Buffer.alloc(4))
       else if(state===2)socket.write(Buffer.from([0,64,0,64,32,24,0,1,0,255,0,255,0,255,16,8,0,0,0,0,0,0,0,1,88]))
       else if(state===3)socket.write(Buffer.from([0,0,0,1, 0,0,0,0,0,1,0,1, 0,0,0,0, 255,255,255,0]))
       state++
     })
   })
   await new Promise(r=>server.listen(0,'127.0.0.1',r))
   await js("launchRemote({id:'v',name:'VNC',type:'VNC',host:'127.0.0.1',port:"+server.address().port+"},{password:''})")
   await waitFor("current.item.type==='VNC'&&current.state===''")
   const frame=win.contentView.children.find(v=>v.webContents?.getURL().endsWith('vnc.html'))
   const red=()=>frame.webContents.executeJavaScript("document.querySelector('canvas').getContext('2d').getImageData(0,0,1,1).data[0]===255")
   for(let i=0;i<40&&!await red();i++)await new Promise(r=>setTimeout(r,80))
   const next=child()
   await js('detach(current)')
   const vncWin=await next
   if(!vncWin.contentView.children.includes(frame)||!await red())throw Error('detached VNC')
   await back(vncWin)
   if(connections!==1||!win.contentView.children.includes(frame)||!await red())throw Error('VNC reconnected')
   console.log('VNC live view transfer PASS')
   await waitFor("read('history',[])[0]?.success===true")
   server.close()
   console.log('PASS')
   win.close()
  }catch(e){console.error(e);app.exit(1)}
 })
})
require(process.argv.includes('--built-app')?'./dist/XtermSession/resources/app/main':'./main')



