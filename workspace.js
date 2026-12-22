const palettes={
   midnight:['Đêm xanh','#10151e','#d7e2ee','#54dfbf'],
   graphite:['Than chì','#18181b','#e4e4e7','#fbbf24'],
   ocean:['Đại dương','#032e3c','#e1f6fc','#60d7ff'],
   light:['Ban ngày','#f8fafc','#14233d','#116b61']
}
const families=['Consolas','Cascadia Mono','Cascadia Code','Courier New','Lucida Console','JetBrains Mono','Fira Code']
function terminalOptions(){
 const [,bg,fg,accent]=palettes[prefs.theme]||palettes.midnight
 const light=prefs.theme==='light'
 return {fontFamily:'"'+(prefs.family||'Consolas')+'", Consolas, monospace',fontSize:prefs.font,
   theme:{background:prefs.bg||bg,foreground:prefs.fg||fg,cursor:prefs.accent||accent,
     selectionBackground:light?'#b5d7f8':'#355274',green:light?'#14714b':'#63d7af',blue:light?'#12519b':'#76acff',
     red:light?'#b91c1c':'#ff8187',yellow:light?'#996100':'#f3c678'}}
}
function appearance(){
 const opt=terminalOptions(),root=document.documentElement
 root.dataset.theme=prefs.theme||'midnight'
 root.style.setProperty('--term',opt.theme.background)
 root.style.setProperty('--mint',opt.theme.cursor)
 root.style.setProperty('--mono',opt.fontFamily)
 for(const t of tabs)if(t.term){
   applyTerminal(t)
 }
}
function settings(){
 modal('Giao diện và terminal', '<div class="pair">'+picker('theme','Chủ đề',Object.entries(palettes).map(([k,v])=>[k,v[0]]))+
   picker('shell','Shell mặc định',shells.map(n=>[n,n]))+'</div><div class="pair">'+picker('family','Phông chữ',families.map(n=>[n,n]))+
   input('font','Cỡ chữ','number','required min="10" max="30"')+'</div><div class="colors">'+
   input('bg','Nền terminal','color')+input('fg','Văn bản','color')+input('accent','Điểm nhấn và con trỏ','color')+
   '</div><div id="sample">PS C:&#92;Projects&gt; <b>git status ▌</b></div>'+input('message','Thông điệp khi mở terminal')+
   '<small>Phông chữ chưa cài trên máy sẽ được thay bằng Consolas.</small>','Lưu',d=>{
     prefs={...d,font:+d.font};save('prefs',prefs);appearance()
   })
 button(fields,'Chuột, phím tắt và cảnh báo dán…','settings',()=>terminalSettings())
 button(fields,'Tùy chỉnh tô màu terminal…','palette',highlightEditor)
 const form=$('form').elements
 for(const [k,v] of Object.entries({family:'Consolas',theme:'midnight',...prefs}))if(form.namedItem(k))form.namedItem(k).value=v
 function colors(reset){
   ['bg','fg','accent'].forEach((name,i)=>form[name].value=(!reset&&prefs[name])||palettes[form.theme.value][i+1])
 }
 function sample(){
   Object.assign($('#sample').style,{background:form.bg.value,color:form.fg.value,fontSize:form.font.value+'px',fontFamily:'"'+form.family.value+'",Consolas,monospace'})
   $('#sample b').style.color=form.accent.value
 }
 colors(false);sample()
 form.theme.oninput=()=>colors(true)
 fields.querySelectorAll('input,select').forEach(a=>a.addEventListener('input',sample))
}
const ref=item=>item.id?{id:item.id}:{shell:item.type}
function lookup(r){
 return r.id?sshProfiles().find(x=>x.id===r.id):shells.includes(r.shell)?local(r.shell):null
}
function markHistory(t,success){
 if(t.logged||t.pending||!t.item.id)return
 t.logged=true
 const events=read('history',[])
 events.unshift({...ref(t.item),time:Date.now(),success})
 save('history',events.slice(0,150))
}
function historyList(){
 modal('Lịch sử kết nối','<p>150 lần kết nối từ xa và Serial gần nhất trên máy này.</p>',null,()=>false)
 button(fields,'Xóa lịch sử','trash-2',()=>{
   if(confirm('Xóa toàn bộ lịch sử kết nối?')){save('history',[]);historyList()}
 })
 for(const e of read('history',[])){
   const item=lookup(e)
   const row=rowInfo(item?item.type+' · '+item.name:'Phiên đã xóa',new Date(e.time).toLocaleString('vi-VN')+' · '+(e.success?'Đã kết nối':'Không thành công'))
   if(item)button(row,'Mở','play',()=>{dlg.close();connect(item)})
 }
}
function star(item){
 const fav=new Set(read('favorites',[]))
 if(fav.has(item.id))fav.delete(item.id);else fav.add(item.id)
 save('favorites',[...fav]);profiles()
}
function workspaceList(){
 const all=read('workspaces',[])
 modal('Không gian làm việc',input('name','Lưu các tab hiện tại','text','required maxlength="80" placeholder="Tên workspace"')+
   '<small>Lưu thứ tự tab, tab đang chọn và bố cục. Mở lại trong cửa sổ mới. Các phiên từ xa sẽ chờ bạn kết nối.</small>',
   'Lưu workspace',d=>{
     const name=d.name.trim()
     if(!name||!tabs.length){alert('Cần tên và ít nhất một tab.');return false}
     if(all.some(x=>x.name===name)&&!confirm('Thay thế workspace '+name+'?'))return false
     const group={name,layout,active:tabs.indexOf(current),sidebar:!$('aside').hidden,tabs:tabs.map(t=>ref(t.item))}
     save('workspaces',[group,...all.filter(x=>x.name!==name)])
     notify('Đã lưu '+name)
   })
 for(const w of all){
   const row=rowInfo(w.name,w.tabs.length+' tab · '+({one:'Một ô',rows:'Hai hàng',cols:'Hai cột',grid:'Bốn ô'})[w.layout])
   button(row,'Mở','play',()=>{dlg.close();run('workspace',w)})
   button(row,'','trash-2',()=>{
     if(confirm('Xóa workspace '+w.name+'?')){
       save('workspaces',all.filter(x=>x.name!==w.name));workspaceList()
     }
   },'Xóa workspace')
 }
}
function placeholder(item){
 const node=box($('#panes'),'pane remote pending')
 const t={item,node,id:crypto.randomUUID(),state:'dead',pending:true}
 const name=el('h2');name.textContent=item.type+' · '+item.name;node.append(name)
 const dest=el('p');dest.textContent=item.host+(item.port?':'+item.port:'');node.append(dest)
 button(node,'Kết nối','play',()=>connect(item,t)).className='primary'
 tabs.push(t)
}
function replaceSlot(slot,t){
 if(!slot||!tabs.includes(slot))return
 const index=tabs.indexOf(slot)
 tabs.pop()
 tabs[index]=t
 slot.node.replaceWith(t.node)
}
function restoreWorkspace(w){
 layout=w.layout
 $('aside').hidden=!w.sidebar
 let missing=0,active
 w.tabs.forEach((r,i)=>{
   const item=lookup(r)
   if(!item){missing++;return}
   if(item.id)placeholder(item)
   else openTab(item)
   if(i===w.active)active=tabs.at(-1)
 })
 if(!tabs.length)openTab(local())
 select(active||tabs[0])
 if(missing)notify('Đã bỏ qua '+missing+' phiên không còn trong danh sách.')
}
async function detach(t){
 if(!t||t.moving)return
 if(t.z)return notify('Hãy kết thúc ZMODEM trước khi tách tab.')
 if(recording?.tab===t)return notify('Dừng ghi macro trước khi tách tab.')
 if(t.pending||t.item.type==='VNC'){
   if(!t.pending&&!confirm('VNC cần kết nối lại trong cửa sổ mới. Đóng phiên hiện tại?'))return
   await run('workspace',{layout:'one',active:0,sidebar:true,tabs:[ref(t.item)]})
   if(!t.pending)await run('end',t.id)
   removeTab(t);return
 }
 if(t.state)return notify('Chỉ có thể tách phiên đang hoạt động.')
 t.moving=true
 try{
   await run('freeze',t.id)
   let content
   if(t.term){
     await new Promise(resolve=>t.term.write('',resolve))
     const serializer=new SerializeAddon.SerializeAddon()
     t.term.loadAddon(serializer)
     content=serializer.serialize({scrollback:8000})
     serializer.dispose()
   }
   await run('detach',t.id,{id:t.id,item:t.item,monitor:t.monitor,dir:t.dir,custom:t.custom,logging:t.logging,events:t.events,cwd:t.cwd,follow:t.follow,content,cols:t.term?.cols,rows:t.term?.rows})
   removeTab(t)
 }catch(e){await run('thaw',t.id);notify(e.message)}
 finally{t.moving=false}
}
async function bootApp(){
 appearance();profiles()
 const boot=await run('boot')
 if(boot?.maintenance)return
 if(boot?.workspace)return restoreWorkspace(boot.workspace)
 if(!boot?.tab)return openTab(local())
 const d=boot.tab
 const t=d.content===undefined?launchRemote(d.item,{},null,d):openTab(d.item,{},null,d)
 await run('claim',t.id)
 if(t.term){
   t.moving=false
   run('resize',t.id,t.term.cols,t.term.rows)
   updateMetrics()
 }
 if(d.dir)listFiles(t,d.dir)
 syncRdp()
}
$('#settings').onclick=settings
$('#workspace').onclick=workspaceList
$('#history').onclick=historyList
$('#detach').onclick=()=>detach(current)
