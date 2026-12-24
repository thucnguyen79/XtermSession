const {Server,utils}=require('ssh2')
if(require.main===module){
 let content=Buffer.from('def test():\n    return 1\n'),shell
 const server=new Server({hostKeys:[utils.generateKeyPairSync('ed25519').private]},c=>{
   c.on('error',e=>console.error('fixture',e.message))
   c.on('authentication',a=>a.method==='password'&&a.password==='testing'?a.accept():a.reject())
   let ticks=0
   c.on('session',accept=>{
     const ch=accept()
     ch.on('exec',(ok,reject,info)=>{
       if(!info.command.includes('/proc/stat'))return reject()
       const stream=ok()
       stream.write('Welcome\nXT_METRICS_BEGIN\ndemo-host\ndemo\n1\ncpu  '+(++ticks*11)+' 0 7 70 12 0 0 0\n2048\n1536\n65535\n300 400\n/ 23%\n')
       stream.exit(0);stream.end()
     })
     ch.on('pty',ok=>ok())
     ch.on('shell',ok=>{shell=ok()})
     ch.on('sftp',ok=>{
       let sent=false
       const s=ok(),attrs=()=>({mode:0o100644,size:content.length})
       s.on('REALPATH',id=>s.name(id,[{filename:'/demo',longname:'/demo',attrs:{}}]))
       s.on('OPENDIR',id=>{sent=false;s.handle(id,Buffer.from('dir'))})
       s.on('READDIR',id=>{
         if(sent)return s.status(id,1)
         sent=true
         s.name(id,[{filename:'script.py',longname:'script.py',attrs:attrs()}])
       })
       for(const op of ['STAT','FSTAT'])s.on(op,id=>s.attrs(id,attrs()))
       s.on('OPEN',id=>s.handle(id,Buffer.from('file')))
       s.on('READ',(id,h,offset,len)=>offset>=content.length?s.status(id,1):s.data(id,content.subarray(offset,offset+len)))
       s.on('WRITE',(id,h,offset,data)=>{content=Buffer.from(data);process.send({text:content.toString()});s.status(id,0)})
       s.on('CLOSE',id=>s.status(id,0))
     })
   })
 })
 server.listen(0,'127.0.0.1',()=>process.send({port:server.address().port}))
 process.on('disconnect',()=>process.exit())
 process.on('message',msg=>shell.write(msg==='output'?'output row\r\n'.repeat(130)+'demo@linux:~$ ':'\x1b]7;file://localhost/demo/Hello%20World\x07'))
}
module.exports=async function checkSftp(js,waitFor,wc,childWindow,back){
 const child=require('child_process').fork(__filename,[],{execPath:require.resolve('node-win-x64/bin/node.exe'),execArgv:[],windowsHide:true})
 let content
 child.on('message',msg=>content=msg.text)
 const [{port}]=await require('node:events').once(child,'message')
 const dialog=require('electron').dialog,original=dialog.showMessageBox
 dialog.showMessageBox=async()=>({response:1})
 try{
   await js("openTab({name:'SFTP test',id:'demo',type:'SSH',host:'127.0.0.1',user:'demo',port:"+port+"},{password:'testing'});true")
   await waitFor("current.dir==='/demo'")
   await waitFor("!metricsBar.hidden&&current.monitor")
   await waitFor("metricsBar.textContent.includes('demo-host')&&metricsBar.textContent.includes('23%')")
   const checkPrompt=async()=>{
     child.send('output')
     await waitFor("current.term.buffer.active.cursorY===current.term.rows-1&&plainBuffer(current.term).includes('demo@linux:~$')")
     await js("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))")
     const gap=await js("(()=>{const screen=current.node.querySelector('.xterm-screen').getBoundingClientRect(),pane=current.node.getBoundingClientRect();return [pane.bottom-screen.bottom,pane.right-screen.right]})()")
     console.log('Terminal clearance (bottom/right)',gap)
     if(gap[0]<8||gap[1]<4)throw Error('terminal clipping')
   }
   await checkPrompt()
   await waitFor("metricsBar.textContent.includes('CPU 100.0%')&&metricsBar.textContent.includes('Mb/s')")
   if(process.env.XT_COLORS){
     const sample=['root@demo:~# IP=192.0.2.37','if ping -c 1 $IP; then echo "OK"; fi','CFG=$(qm config $ID)','status: running    agent: enabled=1','ipconfig0: ip=192.0.2.37/24,gw=192.0.2.1','net0: virtio=02:AB:11:D9:34:DF,bridge=vmbr0','eth0  UP    fe80::ab:cd/64','agent OK    WARNING    UNKNOWN','root@192.0.2.37: Permission denied (publickey).','root@demo:~# ']
     await js("current.term.write("+JSON.stringify('\x1b[2J\x1b[H'+sample.join('\r\n'))+");true")
     await new Promise(r=>setTimeout(r,450))
     const bounds=await js("(()=>{const rect=current.node.getBoundingClientRect();return {x:Math.ceil(rect.x),y:Math.ceil(rect.y),width:570,height:Math.ceil(current.node.querySelector('.xterm-screen').getBoundingClientRect().height/current.term.rows*10+24)}})()")
     require('fs').writeFileSync(process.env.XT_COLORS,(await wc.capturePage(bounds)).toPNG())
   }
   await js("$('#monitor').click()")
   await waitFor("metricsBar.hidden&&!read(current.monitorKey,true)")
   await checkPrompt()
   await js("$('#monitor').click()")
   await waitFor("!metricsBar.hidden&&metricsBar.textContent.includes('demo-host')")
   await checkPrompt()
   child.send('cwd')
   await waitFor("current.dir==='/demo/Hello World'&&$('#sftp input').value===current.dir")
   await js(`(()=>{
    const panel=$('#sessionsPanel'),files=$('#filesPanel'),split=$('#splitter')
    const rows=Array.from(document.querySelectorAll('#profiles .saved'))
    if(rows.length<14||rows.some(r=>r.offsetHeight!==29))throw Error('session density')
    const first=rows[0]
    first.querySelector('button').focus()
    if([...first.children].some(b=>b.getBoundingClientRect().bottom>first.getBoundingClientRect().bottom+1))throw Error('row overflow')
    const h=panel.offsetHeight,f=files.offsetHeight
    $('#sessionsToggle').click()
    if(panel.offsetHeight!==38||files.offsetHeight<=f||!split.hidden)throw Error('collapse sessions')
    $('#sessionsToggle').click()
    $('#filesToggle').click()
    if(files.offsetHeight!==38||panel.offsetHeight<=h||!split.hidden)throw Error('collapse files')
    $('#filesToggle').click()
    if(Math.abs(panel.offsetHeight-h)>1||split.hidden)throw Error('restore split')
    split.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown'}))
    if(panel.offsetHeight<=h)throw Error('resize')
    split.dispatchEvent(new MouseEvent('dblclick'))
    if(Math.abs(panel.offsetHeight-files.offsetHeight)>1)throw Error('reset split')
    console.log('Sidebar PASS',panel.offsetHeight,files.offsetHeight)
   })()`)
   const y=await js("Math.round($('#splitter').getBoundingClientRect().top+5)")
   wc.getOwnerBrowserWindow().focus()
   wc.focus()
   const sleep=()=>new Promise(resolve=>setTimeout(resolve,120))
   await sleep()
   wc.sendInputEvent({type:'mouseMove',x:140,y})
   await sleep()
   wc.sendInputEvent({type:'mouseDown',x:140,y,button:'left',clickCount:1})
   await sleep()
   wc.sendInputEvent({type:'mouseMove',x:140,y:y+62,button:'left',modifiers:['leftButton']})
   await sleep()
   wc.sendInputEvent({type:'mouseUp',x:140,y:y+62,button:'left',clickCount:1})
   await sleep()
   if(process.env.XT_PREVIEW){
     const shot=await wc.capturePage({x:0,y:93,width:288,height:wc.getOwnerBrowserWindow().getContentSize()[1]-123})
     require('fs').writeFileSync(process.env.XT_PREVIEW,shot.toPNG())
   }
   await waitFor("panelPrefs.ratio>0.55&&read('panelPrefs',{}).ratio===panelPrefs.ratio")
   const detached=childWindow()
   await js('detach(current)')
   const w=await detached
   await back(w)
   await waitFor("current.dir==='/demo/Hello World'&&$('#sftp .row button')&&plainBuffer(current.term).includes('demo@linux:~')")
   console.log('SSH and SFTP round trip PASS')
   await js("$('#sftp .row button').click()")
   await waitFor("dlg.open&&$('#code .CodeMirror')!==null")
   await js("window.confirm=()=>true;$('.CodeMirror').CodeMirror.setValue('print(42)');$('#ok').click()")
   await waitFor('!dlg.open')
   if(content!=='print(42)')throw Error('SFTP editor failed')
   const position=await js('tabs.indexOf(current)'),count=await js('tabs.length')
   await js("run('end',current.id)")
   await waitFor("current.state==='dead'")
   for(const password of ['invalid','testing']){
     const previous=await js('current.id')
     await js("current.term.input('\\r');true")
     await waitFor("dlg.open&&$('[name=password]')")
     await js("fillForm({password:"+JSON.stringify(password)+"});true")
     const expected=password==='testing'?"current.state===''&&current.dir==='/demo'":"current.state==='dead'"
     await waitFor("!dlg.open&&current.id!=="+JSON.stringify(previous)+"&&"+expected)
     if(!await js("tabs.length==="+count+"&&tabs.indexOf(current)==="+position))throw Error('Reconnect created or moved a tab')
   }
   console.log('SSH reconnect after exit and authentication failure stays in the same tab PASS')
   await js("closeTab(current);delete window.confirm;true")
   console.log('SSH OSC 7 and SFTP editor PASS')
 }finally{dialog.showMessageBox=original;child.disconnect()}
}

