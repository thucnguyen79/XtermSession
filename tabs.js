const tabFormat='application/x-xtermsession-tab'
function bindTab(b,t){
 b.draggable=true
 b.dataset.tab=t.id
 b.querySelector('img').draggable=false
 b.oncontextmenu=e=>{e.preventDefault();tabMenu(t)}
 b.ondragstart=e=>{
   if(t.moving){e.preventDefault();return}
   const token=crypto.randomUUID()
   e.dataTransfer.setData(tabFormat,token)
   e.dataTransfer.effectAllowed='move'
   run('beginDrag',t.id,token)
 }
 b.ondragend=clearDrop
}
const tabBar=$('#tabs')
function clearDrop(){
 for(const el of tabBar.querySelectorAll('.dropTarget'))el.classList.remove('dropTarget')
}
function dropAt(e){
 const buttons=[...tabBar.querySelectorAll('.tab')]
 return buttons.find(b=>e.clientX<b.getBoundingClientRect().left+b.offsetWidth/2)||tabBar.lastElementChild
}
tabBar.ondragover=e=>{
 if(!e.dataTransfer.types.includes(tabFormat))return
 e.preventDefault();e.dataTransfer.dropEffect='move'
 clearDrop()
 const rect=tabBar.getBoundingClientRect()
 if(e.clientX<rect.left+30)tabBar.scrollLeft-=18
 if(e.clientX>rect.right-30)tabBar.scrollLeft+=18
 dropAt(e)?.classList.add('dropTarget')
}
tabBar.ondragleave=e=>{if(!tabBar.contains(e.relatedTarget))clearDrop()}
tabBar.ondrop=e=>{
 const token=e.dataTransfer.getData(tabFormat)
 if(!token)return
 e.preventDefault();clearDrop()
 run('dropTab',token,dropAt(e)?.dataset.tab)
}
tabBar.oncontextmenu=e=>{
 if(e.defaultPrevented)return
 e.preventDefault();tabMenu(current)
}
async function tabMenu(t){
 const {main,self,others}=await run('windows')
 const move=others.map(w=>['Cửa sổ '+w.id+(w.id===main?' (chính)':'')+' · '+w.title,'to:'+w.id])
 const available=!!t&&!t.moving&&!t.z&&recording?.tab!==t&&t.state!=='wait'
 const menu=[
   ['Tách sang cửa sổ mới','detach',available],
   ['Gộp về cửa sổ chính','return',available&&self!==main&&others.some(w=>w.id===main)],
   ['Chuyển đến cửa sổ',move.length?move:[['Không có cửa sổ khác','none',false]],available&&move.length>0],
   ['Gộp tất cả cửa sổ vào đây','gather',!!others.length],[],
   ['Terminal mới','local'],['Đóng tab','close',!!t&&!t.moving]
 ]
 const action=await io(null,'menu',menu)
 if(action==='gather')return run('gather')
 if(action==='local')return openTab(local())
 if(!action||!tabs.includes(t))return
 if(action==='close')return closeTab(t)
 if(action==='detach')return detach(t)
 if(action==='return')return detach(t,main)
 if(action.startsWith('to:'))return detach(t,Number(action.slice(3)))
}
function orderTab(t,before){
 if(before===t.id)return
 tabs.splice(tabs.indexOf(t),1)
 const index=tabs.findIndex(a=>a.id===before)
 if(index<0)tabs.push(t)
 else tabs.splice(index,0,t)
 select(t)
}
async function detach(t,target=null,before=null){
 if(!t||!tabs.includes(t)||t.moving)return
 if(dlg.open||t.z||recording?.tab===t||t.state==='wait'){
   const message='Giữ lại '+t.item.name+' · Hãy đóng hộp thoại, dừng ghi macro hoặc đợi kết nối và truyền ZMODEM hoàn tất.'
   notify(message)
   if(target)run('tabNotice',target,message)
   return
 }
 const inactive=t.state==='dead'
 t.moving=true
 try{
   if(!inactive)await run('freeze',t.id)
   let content,offset
   if(t.term){
     await new Promise(resolve=>t.term.write('',resolve))
     const serializer=new SerializeAddon.SerializeAddon()
     t.term.loadAddon(serializer)
     try{content=serializer.serialize({scrollback:t.term.options.scrollback})}
     finally{serializer.dispose()}
     const b=t.term.buffer.active
     offset=b.baseY-b.viewportY
   }
   const data={id:t.id,item:t.item,monitor:t.monitor,dir:t.requestedDir||t.dir,custom:t.custom,logging:t.logging,
     events:t.events,cwd:t.cwd,follow:t.follow,content,offset,cols:t.term?.cols,rows:t.term?.rows,
     inactive,pending:t.pending,reason:inactive&&!t.term?t.node.textContent:null}
   if(!await run('detach',t.id,data,target,before))throw Error('Cửa sổ đích chưa sẵn sàng. Tab vẫn ở cửa sổ cũ.')
   removeTab(t)
   if(target&&!tabs.length&&!dlg.open)run('closeEmpty')
 }catch(e){
   if(!inactive)await run('thaw',t.id)
   notify(e.message)
   if(target)run('tabNotice',target,e.message)
 }finally{t.moving=false}
}
async function receiveTab({token,data:d,before}){
 const previous=current
 let t
 try{
   if(dlg.open||tabs.some(a=>a.id===d.id))throw Error('Cửa sổ đang bận')
   if(d.pending)t=placeholder(d.item,d.id)
   else if(d.content!==undefined)t=openTab(d.item,{},null,d)
   else t=launchRemote(d.item,{},null,d)
   t.moving=true
   if(d.dir){t.dir=d.dir;t.files=[]}
   if(d.inactive){
     t.state='dead'
     if(!d.pending&&!t.term)remoteEvent(t,'exit',d.reason)
   }
   orderTab(t,before)
   if(t.restored)await t.restored
   await run('claim',token,bounds(t.node))
 }catch(e){
   if(t&&tabs.includes(t))removeTab(t)
   if(previous&&tabs.includes(previous))select(previous)
   await run('rejectTab',token).catch(()=>{})
   notify(e.message)
   return
 }
 t.moving=false
 if(t.term&&!t.state)run('resize',t.id,t.term.cols,t.term.rows)
 if(d.dir&&!t.state)listFiles(t,d.dir)
 syncRdp();updateMetrics()
}
let moves=Promise.resolve()
async function tabEvent(msg){
 if(msg.action==='receive')return receiveTab(msg)
 if(msg.action==='notice')return notify(msg.message)
 if(msg.action!=='move')return
 moves=moves.then(async()=>{
   const {self}=await run('windows')
   const batch=msg.id?tabs.filter(t=>t.id===msg.id):[...tabs]
   if(!batch.length&&!dlg.open&&self!==msg.target)return run('closeEmpty')
   for(const t of batch){
     if(self===msg.target)orderTab(t,msg.before)
     else await detach(t,msg.target,msg.before)
   }
 }).catch(e=>notify(e.message))
}
