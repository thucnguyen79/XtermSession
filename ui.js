const $=q=>document.querySelector(q), el=tag=>document.createElement(tag)
const run=api.run, dlg=$('dialog'), fields=$('#fields')
const read=(key,defaultValue)=>JSON.parse(localStorage.getItem(key)??'null')??defaultValue
const save=(key,value)=>localStorage.setItem(key,JSON.stringify(value))
let shells=[], prefs=read('prefs',{shell:'PowerShell',font:15,message:''}), tabs=[], current, layout='one', recording, timer
function notify(s){
 const t=$('#toast')
 t.textContent=s;t.hidden=false;clearTimeout(timer);timer=setTimeout(()=>t.hidden=true,4500)
}
window.onunhandledrejection=e=>notify(e.reason.message)
function icon(name){
 const img=el('img');img.src='node_modules/lucide-static/icons/'+name+'.svg';return img
}
for(const btn of document.querySelectorAll('[data-i]'))btn.prepend(icon(btn.dataset.i))
function button(parent,name,img,fn,title=''){
 const b=el('button');b.type='button';b.title=title||name
 if(img)b.append(icon(img))
 if(name){const label=el('b');label.textContent=name;b.append(label)}
 b.onclick=fn;parent.append(b);return b
}
function box(parent,cls=''){
 const d=el('div');d.className=cls;parent.append(d);return d
}
function modal(title,html,ok,submit){
 if(dlg.open)dlg.close()
 $('h2').textContent=title;fields.innerHTML=html
 $('#ok').textContent=ok;$('#ok').hidden=!ok
 $('form').onsubmit=e=>{
   e.preventDefault()
   const data=Object.fromEntries(new FormData(e.target))
   const result=submit(data)
   if(result?.then){
     $('#ok').disabled=true
     $('#cancel').disabled=true
     const cancel=dlg.oncancel;dlg.oncancel=e=>e.preventDefault()
     result.then(next=>{if(next===false)return;dlg.close();if(typeof next==='function')next()}).catch(e=>alert(e.message)).finally(()=>{
       $('#ok').disabled=$('#cancel').disabled=false;dlg.oncancel=cancel
     })
   }else if(result!==false)dlg.close()
 }
 dlg.showModal()
}
dlg.addEventListener('close',()=>{if(!dlg.open){fields.replaceChildren();current?.term?.focus()}})
$('#cancel').onclick=()=>dlg.close()
function input(name,label,type='text',attrs=''){
 return '<label>'+label+'<input autocomplete="off" type="'+type+'" name="'+name+'" '+attrs+'></label>'
}
function profile(item={}){
 const type=item.type||'SSH'
 modal((item.id?'Sửa phiên ':'Thêm phiên ')+type,profileFields(type),
 'Lưu phiên',data=>{
   data.host=data.host.trim()
   if(type==='Serial')data.host=data.host.toUpperCase()
   if(!data.name.trim()||!data.host||/[\s\x00-\x1f]/.test(data.host)){alert('Kiểm tra tên và địa chỉ');return false}
   const tunnels=(data.rules||'').trim().split(/\n/).filter(Boolean).map(line=>{
     const [local,host,dest,...extra]=line.trim().split(/\s+/)
     return !extra.length&&host&&[local,dest].every(p=>/^\d+$/.test(p)&&+p>0&&+p<=65535)?{local,host,dest}:null
   })
   if(tunnels.includes(null)||new Set(tunnels.map(t=>+t.local)).size!==tunnels.length){alert('Kiểm tra các cổng trong SSH tunnels');return false}
   if(data.jump&&!data.jumpUser){alert('Nhập tên đăng nhập máy trung gian');return false}
   const list=read('profiles',[]),id=item.id||crypto.randomUUID()
   save('profiles',[...list.filter(x=>x.id!==id),{...data,id,type,tunnels,...(item.mobaSource?{mobaSource:item.mobaSource}:{})}]);profiles()
 })
 const gs=$('[name=group]'),cs=$('[name=credential]')
 gs.add(new Option('Chưa nhóm',''))
 for(const g of groupNames())gs.add(new Option(g,g))
 if(cs){
 cs.add(new Option(vaultState.unlocked?'Nhập khi kết nối':'Nhập khi kết nối · Mở kho trước để chọn tài khoản',''))
 for(const c of vaultState.entries)cs.add(new Option(c.name+' · '+c.user,c.id))
 if(item.credential&&!vaultState.entries.some(c=>c.id===item.credential))cs.add(new Option('Đã liên kết · Mở kho để kiểm tra',item.credential))
 }
 for(const [k,v] of Object.entries(item))if($('form').elements.namedItem(k))$('form').elements.namedItem(k).value=v
 if(cs){cs.onchange=()=>{const u=$('[name=user]');u.disabled=u.parentElement.hidden=!!cs.value}
 cs.onchange()}
 setupFields(type)
 if(item.needsKey){
   const warning=el('p')
   warning.textContent='MobaXterm tham chiếu khóa công khai hoặc khóa chưa xác định. Hãy chọn đúng khóa riêng. Để trống và lưu nếu muốn dùng mật khẩu.'
   fields.prepend(warning)
 }
 if($('#browse'))$('#browse').onclick=async()=>{const p=await run('key');if(p)$('[name=key]').value=p}
}
function connect(item,slot){
 if(slot&&(!tabs.includes(slot)||slot.state!=='dead'||slot.moving))return
 if(!item.id)return openTab(item,{},slot)
 if(item.needsKey&&!item.key)return profile(item)
 if(['RDP','VNC','Serial','Telnet'].includes(item.type))return launchRemote(item,{},slot)
 if(item.credential&&!vaultState.unlocked)return master('unlock',()=>connect(item,slot))
 const c=vaultState.entries.find(c=>c.id===item.credential)
 if(item.credential&&!c){alert('Tài khoản đã bị xóa. Hãy chọn lại.');return profile(item)}
 modal('Kết nối · '+item.name,(c?'<p data-private></p>':'<p></p>')+(!item.user&&!c?input('user','Tên đăng nhập','text','required'):'')+
 (c?'':input('password',item.key?'Cụm mật khẩu khóa (nếu có)':'Mật khẩu','password','autofocus'))+
 (item.jump?input('jumpPassword','Mật khẩu máy trung gian','password'):''),
 'Kết nối',auth=>launchRemote(item,auth,slot))
 $('#fields p').textContent=(item.type==='FTP'?'FTP không mã hóa mật khẩu. ':'')+(c?c.name+' · '+c.user+'@':item.user?item.user+'@':'')+item.host+':'+item.port+(item.jump?' qua '+item.jump+':'+item.jumpPort:'')+(item.key?' · Khóa '+item.key:'')
}
function reconnect(t){
 if(dlg.open||t.state!=='dead'||t.moving)return
 select(t)
 // Reload the saved profile in case its credentials or connection settings were edited.
 connect(sshProfiles().find(item=>item.id===t.item.id)||t.item,t)
}
function local(type=prefs.shell){return {type,name:type}}
function profiles(){
 const p=$('#profiles'),fav=read('favorites',[]);p.replaceChildren()
 function group(name,items,parent=p){
   if(name){const h=el('h3');h.textContent=name;parent.append(h)}
   for(const item of items){
     if(![item.name,item.host,item.group,item.type].join(' ').toLowerCase().includes($('#filter').value.toLowerCase()))continue
     const row=box(parent,'row')
     const launch=button(row,item.name,item.id?protocols[item.type].icon:'square-terminal',()=>connect(item),item.id?item.name+' · '+item.type+' · '+item.host:item.name)
     launch.className=item.id?'':'shell'
     if(item.id){
       row.classList.add('saved')
       row.dataset.profile=item.id
       const label=el('small');label.textContent=item.type;launch.append(label)
       button(row,'','star',()=>star(item),fav.includes(item.id)?'Bỏ yêu thích':'Yêu thích').className=fav.includes(item.id)?'starred':''
       button(row,'','pencil',()=>profile(item),'Sửa')
       button(row,'','trash-2',()=>{
         if(confirm('Xóa cấu hình '+item.name+'?')){
           save('profiles',read('profiles',[]).filter(x=>x.id!==item.id));profiles()
         }
       },'Xóa')
     }
   }
 }
 const list=sshProfiles(),stars=list.filter(x=>fav.includes(x.id))
 if(stars.length)group('Yêu thích',stars)
 if(!$('#filter').value)group('Máy cục bộ',[])
 group('',shells.map(local),box(p,'localGrid'))
 group('Phiên đã lưu · '+list.length,[])
 for(const g of [...groupNames(),'']){
   const items=list.filter(x=>x.group===g)
   if(!items.length&&!g)continue
   const d=el('details'),title=el('summary')
   d.open=!collapsed.has(g)||!!$('#filter').value
   d.ontoggle=()=>{if(!$('#filter').value&&d.isConnected)d.open?collapsed.delete(g):collapsed.add(g)}
   title.textContent=(g||'Chưa phân nhóm')+' · '+items.length
   d.append(title);group('',items,d)
   if(!$('#filter').value||d.childElementCount>1)p.append(d)
 }
 button(p,'Thêm phiên','plus',chooseProtocol)
 highlightSession()
}
$('#filter').oninput=profiles
window.onstorage=()=>{prefs=read('prefs',prefs);appearance();profiles()}
$('#new').onclick=()=>chooseProtocol()
$('#local').onclick=()=>openTab(local())
$('#window').onclick=()=>run('window')
$('#toggle').onclick=()=>$('aside').hidden=!$('aside').hidden
function status(){
 $('footer em').className=current?.state??'dead'
 $('strong').textContent=current?({wait:'Đang mở',dead:'Đã đóng','':'Đang hoạt động'}[current.state]+'  ·  '+(current.item.id?current.item.type+' · ':'')+current.item.name+(current.logging?' · ● LOG':'')+(current.z?' · ZMODEM':'')):'Chưa mở phiên'
 $('footer small').textContent=current?.term?current.term.cols+' × '+current.term.rows:current?.item.type||''
}
function render(){
 document.title=current?.item.name||'Xterm Session'
 const bar=$('#tabs');bar.replaceChildren()
 for(const t of tabs){
   const b=button(bar,t.item.name,null,()=>select(t))
   b.className='tab'+(current===t?' selected':'')
   const dot=el('em');dot.className=t.state;b.prepend(dot)
   const x=icon('x');x.onclick=e=>{e.stopPropagation();closeTab(t)};b.append(x)
   bindTab(b,t)
   b.onauxclick=e=>{if(e.button===1)closeTab(t)}
 }
 button(bar,'','plus',()=>openTab(local()),'Terminal mới · Ctrl+Shift+T')
 $('.selected')?.scrollIntoView({block:'nearest',inline:'nearest'})
 status()
}
const count=()=>({one:1,cols:2,rows:2,grid:4})[layout]
function select(t){
 if(searching&&searching!==t)closeFind()
 current=t
 highlightSession()
 const start=Math.max(0,Math.min(tabs.length-count(),Math.floor(tabs.indexOf(t)/count())*count()))
 $('#panes').className=layout
 tabs.forEach((a,i)=>{
   a.node.style.order=i
   a.node.hidden=i<start||i>=start+count()
   a.node.classList.toggle('focused',a===t)
 })
 for(const b of document.querySelectorAll('[data-layout]'))b.classList.toggle('active',b.dataset.layout===layout)
 render();showFiles();syncRdp();updateMetrics();for(const a of tabs)if(a.term&&!a.node.hidden)highlightOutput(a)
 if(!dlg.open)t?.term?.focus()
}
for(const b of document.querySelectorAll('[data-layout]'))b.onclick=()=>{
 layout=b.dataset.layout
 const first=current
 const needed=count()
 while(tabs.length<needed)openTab(local())
 select(first||current)
}
function closeTab(t){
 if(t.moving)return
 if(t.state!=='dead'&&!confirm('Đóng '+t.item.name+' và dừng tiến trình trong phiên?'))return
 if(recording?.tab===t)finishRecording()
 run('end',t.id);removeTab(t)
}
function disposeTab(t){
 if(searching===t)closeFind()
 clearTimeout(t.copyTimer)
 t.observer?.disconnect();t.term?.dispose();t.node.remove()
}
function removeTab(t){
 disposeTab(t)
 tabs.splice(tabs.indexOf(t),1)
 select(current===t?tabs.at(-1):current)
}
function openTab(item,auth={},slot,adopt){
 const term=new Terminal({...terminalOptions(),allowProposedApi:true,cursorBlink:true,lineHeight:1.17,scrollback:8000,cols:adopt?.cols||80,rows:adopt?.rows||24})
 const node=box($('#panes'),'pane'),fit=new FitAddon.FitAddon(),id=adopt?.id||crypto.randomUUID()
 const t={term,node,id,item,fit,custom:adopt?.custom??slot?.custom,events:adopt?.events||[],logging:adopt?.logging,state:adopt?'':'wait',logged:!!adopt}
 if(item.type==='SSH')trackDirectory(t)
 if(item.type==='SSH'||shells.includes(item.type)){
   t.monitorKey='monitor:'+JSON.stringify([item.type,item.id||item.host||'',item.port||''])
   t.monitor=adopt?.monitor??slot?.monitor??read(t.monitorKey,true)
   t.moving=!!adopt
   t.cpuTrail=[]
 }
 if(adopt){t.cwd=adopt.cwd;t.follow=adopt.follow;t.restoring=true;t.moving=true}
 tabs.push(t);replaceSlot(slot,t);term.loadAddon(fit);term.open(node)
 node.onmousedown=()=>{if(current!==t)select(t)}
 term.onData(d=>{
   if(t.moving)return
   if(t.state==='dead'){if(d==='\r')reconnect(t);return}
   if(recording?.tab===t)recording.data+=d
   run('write',id,d)
 })
 term.onResize(({cols,rows})=>{run('resize',id,cols,rows);status()})
 setupTerminal(t)
 if(adopt)t.restored=new Promise(resolve=>term.write(adopt.content,()=>{
   t.restoring=false
   if(node.clientWidth)fit.fit()
   if(adopt.offset)term.scrollToLine(Math.max(0,term.buffer.active.baseY-adopt.offset))
   resolve()
 }))
 else if(prefs.message)term.writeln(prefs.message.replace(/[\x00-\x1f\x7f-\x9f]/g,''))
 if(!adopt)run('start',id,{...item,...auth}).catch(e=>{addEvent(t,e.message);markHistory(t,false);t.state='dead';term.writeln(e.message);render()})
 select(t)
 t.observer=new ResizeObserver(()=>{if(!t.restoring&&node.clientWidth)fit.fit()});t.observer.observe(node)
 return t
}
api.listen((id,kind,data)=>{
 if(kind==='tabs')return tabEvent(data)
 if(kind==='vault')return refreshVault()
 const t=tabs.find(a=>a.id===id);if(!t)return
 if(!t.term&&kind!=='files'&&kind!=='notice')return remoteEvent(t,kind,data)
 if(kind==='data')return t.term.write(data)
 if(kind==='event')return addEvent(t,data)
 if(kind==='notice'){addEvent(t,data);return notify(data)}
 if(kind==='logerror'||kind==='zend'){
   if(kind==='logerror')t.logging=false;else t.z=false
   addEvent(t,data);notify(data);render();return
 }
 if(kind==='files'){addEvent(t,'SFTP đã sẵn sàng');return listFiles(t,t.follow&&t.cwd?t.cwd:data)}
 if(kind==='exit'){
   addEvent(t,'Đã đóng · '+data);t.logging=false;markHistory(t,false);t.state='dead';t.dir=null;t.term.writeln('\r\n'+data+' · Nhấn Enter để mở lại.')
   if(current===t)showFiles()
 }else if(kind==='ready'){
   addEvent(t,'Phiên sẵn sàng');markHistory(t,true);t.state=''
   run('resize',id,t.term.cols,t.term.rows)
 }
 render();updateMetrics()
})

async function listFiles(t,path){
 const seq=t.listSeq=(t.listSeq||0)+1
 t.requestedDir=path
 let files
 try{files=await run('list',t.id,path)}
 catch(e){
   if(t.listSeq===seq)t.requestedDir=null
   if(!t.term&&!t.dir&&t.state!=='dead'){
     t.node.textContent=e.message
     button(t.node,'Thử lại','refresh-cw',()=>listFiles(t,path))
   }else notify(e.message)
   return
 }
 if(!tabs.includes(t)||t.state==='dead'||t.listSeq!==seq)return
 t.requestedDir=null
 t.dir=path;t.files=files.sort((a,b)=>b.dir-a.dir||a.name.localeCompare(b.name))
 if(!t.term)drawFiles(t,t.node)
 else if(current===t)showFiles()
}
function showFiles(){
 const t=current,p=$('#sftp')
 p.replaceChildren()
 $('#fileTools').replaceChildren()
 $('#filesPanel').hidden=!t?.dir||!t.term
 layoutSidebar()
 if($('#filesPanel').hidden)return
 drawFiles(t,p)
}
function drawFiles(t,p){
 p.replaceChildren()
 const dir=t.dir,head=t.term?$('#fileTools'):box(p,'heading')
 if(!t.term)head.textContent=t.item.type+' · '+t.item.host
 fileDrop(t,p,dir)
 head.append(el('span'))
 if(t.term)button(head,'','link-2',()=>syncSettings(t),'Đồng bộ thư mục terminal').className=t.follow?'active':''
 button(head,'','arrow-up',()=>listFiles(t,dir.slice(0,dir.lastIndexOf('/'))||'/'),'Thư mục cha')
 button(head,'','refresh-cw',()=>listFiles(t,dir),'Làm mới')
 button(head,'','upload',async()=>{await run('put',t.id,dir);await listFiles(t,dir)},'Tải lên')
 button(head,'','ellipsis',()=>fileMenu(t,dir),'Tạo thư mục hoặc tệp')
 const addr=el('input');addr.value=dir;addr.onkeydown=e=>{if(e.key==='Enter')listFiles(t,addr.value)}
 p.append(addr)
 const list=t.term?box(p,'fileList'):p
 for(const file of t.files){
   const row=box(list,'row'),path=dir.replace(/\/$/,'')+'/'+file.name
   const fileButton=button(row,file.name,file.dir?'folder':'file',async()=>{
     if(file.dir)return listFiles(t,path)
     if(['FTP','FTPS'].includes(t.item.type))return run('get',t.id,path)
     editFile(t,path,await run('read',t.id,path))
   })
   fileButton.oncontextmenu=e=>{e.preventDefault();fileMenu(t,dir,path,file)}
   if(!file.dir)dragSource(fileButton,t,path)
   if(!file.dir&&!t.term){const size=el('small');size.textContent=file.size.toLocaleString()+' B';row.append(size)}
   if(!file.dir)button(row,'','download',()=>run('get',t.id,path),'Tải xuống')
 }
}
function finishRecording(){
 const data=recording.data;recording=null
 $('#macro').classList.remove('active');$('#macro').lastChild.textContent='Macro'
 if(!data)return
 modal('Lưu macro',input('name','Tên macro','text','required')+'<p></p>','Lưu',({name})=>{
   save('macros',[...read('macros',[]),{name,data,id:crypto.randomUUID()}])
 })
 $('#fields p').textContent=JSON.stringify(data)
}
$('#macro').onclick=()=>{
 if(recording)return finishRecording()
 const tab=current
 if(!tab?.term||tab.state||tab.moving||tab.z)return notify('Chọn một phiên đang hoạt động.')
 modal('Macro · '+tab.item.name,'<p>Ghi cả phím Enter và dữ liệu dán. Macro được lưu dạng văn bản trên máy. Không nhập mật khẩu khi ghi. Nhấn Dừng ghi để kết thúc.</p>','Bắt đầu ghi',()=>{
   startRecording(tab)
 })
 for(const m of read('macros',[])){
   const row=box(fields,'row')
   button(row,m.name,'play',()=>{
     if(confirm('Phát trên '+tab.item.name+'?\n'+JSON.stringify(m.data))){dlg.close();run('write',tab.id,m.data)}
   })
   button(row,'','trash-2',()=>{
     if(confirm('Xóa '+m.name+'?')){save('macros',read('macros',[]).filter(a=>a.id!==m.id));row.remove()}
   },'Xóa')
 }
}
$('#broadcast').onclick=()=>{
 const live=tabs.filter(t=>t.term&&!t.state&&!t.z)
 if(!live.length)return notify('Chưa có phiên đang hoạt động.')
 modal('Gửi lệnh đồng thời',input('cmd','Lệnh','text','required autofocus'),'Chạy lệnh',d=>{
   const targets=live.filter(t=>d[t.id]&&!t.state)
   if(!targets.length){alert('Chọn phiên đang hoạt động');return false}
   for(const t of targets)run('write',t.id,d.cmd+'\r')
 })
 live.forEach(t=>{
   const label=el('label'),check=el('input');check.type='checkbox';check.name=t.id;check.style.width='auto'
   label.append(check,'  '+(tabs.indexOf(t)+1)+' · '+t.item.name+' '+(t.item.host||''));fields.append(label)
 })
}
document.onkeydown=e=>{
 if(!dlg.open&&e.ctrlKey&&e.shiftKey&&e.code==='KeyT'){e.preventDefault();openTab(local())}
}


