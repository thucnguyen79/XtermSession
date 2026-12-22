const {clipboard,dialog,Menu,app}=require('electron')
const fs=require('node:fs'),path=require('node:path')
module.exports=async function checkTerminal(js,wc,waitFor,dir){
 const read=clipboard.readText,write=clipboard.write,save=dialog.showSaveDialog
 const file=path.join(dir,'session.log')
 let clip={text:'one\ntwo'}
 clipboard.readText=()=>clip.text
 clipboard.write=data=>{clip=data}
 dialog.showSaveDialog=async()=>({filePath:file})
 try{
   await js("window.testTerminal=current;current.term.focus()")
   const send=(type,x,y,button='left')=>wc.sendInputEvent({type,x,y,button,clickCount:1,modifiers:type==='mouseMove'?['leftButton']:[]})
   const [x,y]=await js("[Math.round(widthGrip.getBoundingClientRect().x+2),200]")
   wc.getOwnerBrowserWindow().focus()
   wc.focus()
   send('mouseDown',x,y);send('mouseMove',x+85,y);send('mouseUp',x+85,y)
   await waitFor("side.offsetWidth>=360&&read('panelPrefs',{}).width===side.offsetWidth")
   await js("widthGrip.ondblclick();true")
   await waitFor("side.offsetWidth===288")
   await js("current.node.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2}))")
   await waitFor("dlg.open&&$('#pastePreview')?.value==='one\\ntwo'")
   await js("$('#cancel').click();true")
   await js("current.node.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,cancelable:true,button:1}))")
   await waitFor("dlg.open&&!!$('#pastePreview')")
   await js("$('#cancel').click();current.term.focus()")
   for(const [keyCode,modifiers] of [['Insert',['shift']],['V',['control','shift']]]){
     wc.sendInputEvent({type:'keyDown',keyCode,modifiers})
     wc.sendInputEvent({type:'keyUp',keyCode,modifiers})
     await waitFor("dlg.open&&!!$('#pastePreview')")
     await js("$('#cancel').click();current.term.focus()")
   }
   await js("openFind(current);query.value='40+2';findText();true")
   await waitFor("current.term.getSelection()==='40+2'")
   await js("copyText(current,'rtf')")
   if(clip.text!=='40+2'||!clip.rtf?.startsWith('{\\rtf1'))throw Error('RTF')
   await js("closeFind();current.term.clearSelection();true")
   await new Promise(r=>setTimeout(r,350))
   await js("current.term.select(0,1,2);true")
   for(let i=0;i<40&&clip.text!=='42';i++)await new Promise(r=>setTimeout(r,60))
   if(clip.text!=='42')throw Error('copy selection '+clip.text+' / '+await js("current.term.getSelection()"))
   await js("copyText(current,'all')")
   if(!clip.text.includes('echo (40+2)'))throw Error('copy all')
   await waitFor("!metricsBar.hidden&&metricsBar.textContent.includes('RAM')")
   await js("toggleMetrics()")
   await waitFor("metricsBar.hidden&&read(current.monitorKey,true)===false")
   await js("toggleMetrics();terminalSettings(current);true")
   await js("$('[name=right]').checked=false;$('[name=pasteKey]').value='Ctrl+V';$('#ok').click();current.term.focus()")
   clip={text:'first\nsecond'}
   wc.sendInputEvent({type:'keyDown',keyCode:'V',modifiers:['control']})
   wc.sendInputEvent({type:'keyUp',keyCode:'V',modifiers:['control']})
   await waitFor("dlg.open&&!!$('#pastePreview')")
   await js("$('#pastePreview').value='echo (11+12)\\n';$('#ok').click()")
   await waitFor("plainBuffer(current.term).includes('23')")
   await js("terminalAction(current,'log')")
   await js("current.term.input('echo (11+14)\\r')")
   await waitFor("plainBuffer(current.term).includes('25')")
   await js("terminalAction(current,'log')")
   await new Promise(r=>setTimeout(r,140))
   if(!fs.readFileSync(file,'utf8').includes('25'))throw Error('log')
   await js("terminalAction(current,'saveRTF')")
   if(!fs.readFileSync(file,'utf8').startsWith('{\\rtf1'))throw Error('save RTF')
   await js("current.term.writeln('\\x1b7\\r\\nMáy 主 192.0.2.1 Permission denied OK');true")
   await waitFor("current.marks?.size>=3")
   await js("window.coloredText=hex=>Array.from(current.node.querySelectorAll('.xterm-rows span')).filter(s=>s.style.color===hex).map(s=>s.textContent).join('');true")
   await waitFor("coloredText('rgb(255, 91, 244)').includes('192.0.2.1')&&coloredText('rgb(255, 88, 88)').includes('Permission')")
   await js("current.term.writeln('x'.repeat(current.term.cols-5)+' 198.51.100.12');true")
   await waitFor("coloredText('rgb(255, 91, 244)').includes('198.51.100.12')")
   await js("terminalAction(current,'hl:log');true")
   await waitFor("!coloredText('rgb(255, 91, 244)')&&coloredText('rgb(255, 88, 88)').includes('Permission')")
   await js("terminalAction(current,'hl:off');true")
   await waitFor("!current.marks.size&&!coloredText('rgb(255, 88, 88)')")
   await js("terminalAction(current,'rules')")
   await waitFor("!!$('#rulePreview span')")
   await js("$('#addRule button').click();true")
   const edit=async values=>js("(()=>{for(const [id,value] of Object.entries("+JSON.stringify(values)+")){const c=document.getElementById(id);c.value=value;c.dispatchEvent(new Event('input',{bubbles:true}))}})()")
   await edit({ruleName:'Máy chủ',rulePattern:'192.0.2.37, demo',ruleDark:'#4af2d1'})
   await waitFor("$('#rulePreview span')?.title==='Máy chủ'")
   if(process.env.XT_EDITOR){
     const rect=await js("(()=>{const r=dlg.getBoundingClientRect();return {x:Math.floor(r.x),y:Math.floor(r.y),width:Math.ceil(r.width),height:Math.ceil(r.height)}})()")
     fs.writeFileSync(process.env.XT_EDITOR,(await wc.capturePage(rect)).toPNG())
   }
   await edit({ruleType:'regex',rulePattern:'['})
   await js("$('#ok').click()")
   await waitFor("dlg.open&&!$('#ruleError').hidden&&!$('#ok').disabled")
   await edit({rulePattern:'192\\.0\\.2\\.\\d+'})
   await waitFor("$('#ruleError').hidden&&$('#rulePreview span[title=\"Máy chủ\"]')")
   await js("$('#ok').click()")
   await waitFor("!dlg.open&&read('highlightRules',[])[0]?.name==='Máy chủ'&&tabs.every(t=>termPrefs(t).highlight==='all')")
   await waitFor("coloredText('rgb(74, 242, 209)').includes('192.0.2.1')")
   await js("highlightEditor();$('#ruleActions button:last-child').click();$('#cancel').click();true")
   await waitFor("highlightRules[0].name==='Máy chủ'")
   await js("highlightEditor();$('#ruleActions button:last-child').click();$('#ok').click();true")
   await waitFor("!dlg.open&&read('highlightRules',[]).length===11")
   await js("terminalAction(current,'hl:off');current.term.write('\\x1b8\\x1b[J');current.custom=undefined;applyTerminal(current);true")
   await js("io(null,'storeConfig','demo',snapshot())")
   if(!await js("(async()=>{const c=await io(null,'loadConfig','demo');return c.profiles.length===snapshot().profiles.length&&!JSON.stringify(c).includes('credential')})()"))throw Error('config')
   await js('configManager()')
   await waitFor("dlg.open&&!!$('#configList button')")
   await js("$('#cancel').click()")
   const originalPopup=Menu.prototype.popup
   try{
     Menu.prototype.popup=function(){this.items.find(i=>i.label==='Nhật ký sự kiện').click()}
     await js("terminalMenu(current)")
     await waitFor("dlg.open&&!!$('#fields textarea')")
     await js("$('#cancel').click()")
   }finally{Menu.prototype.popup=originalPopup}
   let pdf
   app.once('browser-window-created',(_,win)=>{
     const contents=win.webContents
     contents.print=async(opts,cb)=>{
       try{pdf=await contents.printToPDF({});cb(true)}catch(e){cb(false,e.message)}
     }
   })
   await js("terminalAction(current,'print')")
   if(pdf?.subarray(0,4).toString()!=='%PDF')throw Error('print')
   console.log('Clipboard, shortcuts, width, search, logging, RTF and highlights PASS')
 }finally{
   clipboard.readText=read;clipboard.write=write;dialog.showSaveDialog=save
 }
}
