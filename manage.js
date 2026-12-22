const collapsed=new Set()
const sshProfiles=()=>read('profiles',[]).map(x=>({...x,type:x.type||'SSH',group:x.group||''}))
const groupNames=()=>[...new Set([...read('groups',[]),...sshProfiles().map(x=>x.group).filter(Boolean)])].sort((a,b)=>a.localeCompare(b,'vi'))
let vaultState={entries:[]}
async function refreshVault(){
 vaultState=await run('vault','status')
 const b=$('#vault')
 b.replaceChildren(icon(vaultState.unlocked?'lock-keyhole-open':'lock-keyhole'),
   'Kho đăng nhập',el('span'),vaultState.unlocked?'Đã mở':vaultState.exists?'Đã khóa':'Thiết lập')
 b.classList.toggle('active',vaultState.unlocked)
 if(!vaultState.unlocked){
   if(dlg.open&&fields.querySelector('[data-private]'))dlg.close()
   const cs=$('[name=credential]')
   if(cs)for(const option of [...cs.options]){
     if(!option.value)continue
     if(!option.selected)option.remove()
     else option.text='Tài khoản đã khóa'
   }
 }
}
function rowInfo(name,detail){
 const row=box(fields,'row'),label=el('span'),small=el('small')
 label.textContent=name;small.textContent=detail;label.append(small);row.append(label)
 return row
}
function master(op,next=credentials){
 const title={create:'Tạo mật khẩu chính',unlock:'Mở khóa kho',rotate:'Đổi mật khẩu chính'}[op]
 modal(title,(op==='create'?'':input('password','Mật khẩu chính hiện tại','password','required autofocus'))+
  (op==='unlock'?'':input('next','Mật khẩu chính mới','password','required minlength="12"')+
   input('again','Nhập lại mật khẩu mới','password','required')+
   '<p>Dùng ít nhất 12 ký tự. Nếu quên mật khẩu chính, bạn sẽ không thể khôi phục các bí mật trong kho.</p>'),
  {unlock:'Mở khóa',create:'Tạo kho',rotate:'Đổi mật khẩu'}[op],async d=>{
    if(d.next!==d.again)throw Error('Mật khẩu nhập lại không khớp')
    vaultState=await run('vault',op,{password:d.password,next:d.next})
    return next
  })
}
function credentials(){
 if(!vaultState.unlocked)return master(vaultState.exists?'unlock':'create')
 modal('Kho đăng nhập','<div class="row" data-private></div><p>Kho dùng chung giữa các cửa sổ và tự khóa sau 15 phút không dùng. Khóa kho vẫn giữ các phiên đang chạy.</p>','Thêm tài khoản',()=>{
   editCredential();return false
 })
 const tools=fields.firstChild
 button(tools,'Khóa ngay','lock-keyhole',async()=>{await run('vault','lock');dlg.close()})
 button(tools,'Đổi mật khẩu chính','key-round',()=>master('rotate'))
 for(const c of vaultState.entries){
   const count=sshProfiles().filter(x=>x.credential===c.id).length
   const row=rowInfo(c.name,c.user+' · '+count+' phiên')
   button(row,'','pencil',()=>editCredential(c),'Sửa')
   button(row,'','trash-2',async()=>{
     if(count)return alert('Hãy bỏ liên kết trong '+count+' phiên trước khi xóa tài khoản.')
     if(!confirm('Xóa tài khoản '+c.name+' khỏi kho?'))return
     vaultState=await run('vault','remove',{id:c.id});credentials()
   },'Xóa')
 }
}
function editCredential(c={}){
 modal(c.id?'Sửa tài khoản':'Thêm tài khoản',
   input('name','Tên gợi nhớ','text','required autofocus data-private')+
   input('user','Tên đăng nhập','text','required')+
   input('secret','Mật khẩu SSH / FTPS hoặc cụm mật khẩu khóa riêng'+(c.id?' · Để trống để giữ nguyên':''),'password',c.id?'':'required'),
   'Lưu vào kho',async d=>{
     vaultState=await run('vault','save',{...d,id:c.id})
     return credentials
   })
 $('[name=name]').value=c.name||''
 $('[name=user]').value=c.user||''
}
$('#vault').onclick=credentials
function changeGroup(old,name){
 const names=groupNames()
 if(name&&names.includes(name)&&old!==name){alert('Nhóm đã tồn tại');return}
 if(old)save('profiles',sshProfiles().map(x=>x.group===old?{...x,group:name}:x))
 save('groups',names.filter(x=>x!==old).concat(name?[name]:[]))
 profiles();groups()
}
function groups(){
 modal('Quản lý nhóm',input('name','Tên nhóm mới','text','required maxlength="80" autofocus'),'Thêm nhóm',d=>{
   if(d.name.trim())changeGroup('',d.name.trim())
   return false
 })
 for(const g of groupNames()){
   const row=rowInfo(g,sshProfiles().filter(x=>x.group===g).length+' phiên')
   button(row,'','pencil',()=>{
     modal('Đổi tên nhóm',input('name','Tên nhóm','text','required maxlength="80"'),'Lưu',d=>{
       if(d.name.trim())changeGroup(g,d.name.trim())
       return false
     })
     $('[name=name]').value=g
   },'Đổi tên')
   button(row,'','trash-2',()=>{
     if(confirm('Xóa nhóm '+g+'? Các phiên được chuyển sang Chưa phân nhóm.'))changeGroup(g,'')
   },'Xóa nhóm')
 }
}
$('#groups').onclick=groups
function snapshot(){
 return {format:'xterm-session',version:1,groups:groupNames(),profiles:sshProfiles(),prefs}
}
function newMobaProfiles(data){
 const signature=x=>JSON.stringify([x.group||'',x.name,x.type,x.host,+x.port,x.user||''])
 const seen=new Set(sshProfiles().flatMap(x=>[signature(x),x.mobaSource]))
 return data.profiles.flatMap(p=>{
   const mobaSource=signature(p)
   if(seen.has(mobaSource))return []
   seen.add(mobaSource)
   return [{...p,mobaSource}]
 })
}
function mergeConfig(data,applyPrefs){
 if(data.format==='moba'){
   data={...data,profiles:newMobaProfiles(data)}
   applyPrefs=false
   if(!data.profiles.length)return 0
 }
 const existing=sshProfiles(), names=new Set(existing.map(x=>x.name))
 const incoming=data.profiles.map(x=>{
   let name=x.name,n=2
   while(names.has(name))name=x.name+' ('+(n++)+')'
   names.add(name)
   return {...x,name,id:crypto.randomUUID()}
 })
 const previous=['groups','profiles','prefs'].map(k=>[k,localStorage.getItem(k)])
 try{
   save('groups',[...new Set([...groupNames(),...data.groups])])
   save('profiles',existing.concat(incoming))
   if(applyPrefs)save('prefs',data.prefs)
 }catch(e){
   for(const [k,v] of previous)v===null?localStorage.removeItem(k):localStorage.setItem(k,v)
   throw e
 }
 if(applyPrefs){
   prefs=data.prefs
   appearance()
 }
 profiles()
 return incoming.length
}
function preview(data){
 if(data.format==='moba'){
   const items=newMobaProfiles(data)
   const dup=data.profiles.length-items.length
   modal('Nhập phiên SSH từ MobaXterm','<p></p><div class="preview"></div><small></small><p>Giữ các phiên hiện tại. Không nhập mật khẩu, lệnh khởi động, tunnel hoặc macro. Kiểm tra máy chủ và đường dẫn khóa trước khi kết nối.</p>',
     items.length?'Nhập '+items.length+' phiên':null,()=>{
       const n=mergeConfig(data,false)
       notify('Đã nhập '+n+' phiên SSH')
     })
   $('#fields p').textContent=items.length+' phiên mới · '+dup+' trùng · '+data.skipped.length+' bỏ qua'
   $('.preview').textContent=items.map(x=>(x.group||'Chưa phân nhóm')+' / '+x.name+' → '+x.host+':'+x.port+(x.key?' · '+x.key:x.needsKey?' · Cần chọn khóa riêng':'')).join('\n')
   $('#fields small').textContent=items.filter(x=>x.key).length+' đường dẫn khóa cục bộ · '+items.filter(x=>x.needsKey).length+' cần chọn lại khóa'+(data.skipped.length?' · Dòng không hỗ trợ: '+data.skipped.slice(0,30).join(', '):'')
   return
 }
 modal('Xác nhận nhập cấu hình','<p></p><div class="preview"></div><label><input type="checkbox" name="apply" style="width:auto"> Áp dụng cài đặt shell, cỡ chữ và thông điệp</label><p>Giữ các phiên hiện tại. Phiên trùng tên được thêm số. Hãy kiểm tra máy chủ và tunnel trước khi kết nối. Gán lại tài khoản và khóa riêng nếu cần.</p>',
  'Nhập cấu hình',d=>{mergeConfig(data,!!d.apply);notify('Đã nhập '+data.profiles.length+' phiên')})
 $('#fields p').textContent=data.groups.length+' nhóm · '+data.profiles.length+' phiên · '+data.prefs.shell+' · '+data.prefs.font+' px'
 $('.preview').textContent=data.profiles.map(x=>(x.group||'—')+' / '+x.name+' · '+x.type+' → '+x.host+(x.port?':'+x.port:'')+(x.jump?' qua '+x.jump:'')+' · '+x.tunnels.length+' tunnel').join('\n')
}
$('#transfer').onclick=()=>{
 modal('Nhập / xuất cấu hình','<p>Chọn tệp .mxtsessions để nhập SSH từ MobaXterm hoặc JSON của Xterm Session.</p><p>JSON gồm các nhóm, phiên và cài đặt. Tệp có thể chứa tên đăng nhập thủ công, địa chỉ máy chủ và thông điệp khởi động ở dạng rõ.</p><p>Không gồm kho đăng nhập, liên kết tài khoản, đường dẫn khóa riêng, macro hoặc danh sách máy chủ đã tin cậy.</p><div class="row"></div>',null,()=>false)
 const tools=fields.lastChild
 button(tools,'Nhập JSON / MobaXterm','download',async()=>{
   try{const data=await run('import');if(data)preview(data)}catch(e){alert(e.message)}
 })
 button(tools,'Xuất JSON','upload',async()=>{
   try{if(await run('export',snapshot())){dlg.close();notify('Đã xuất cấu hình')}}catch(e){alert(e.message)}
 })
}
Promise.all([run('info'),refreshVault()]).then(([names])=>{
 shells=names;return bootApp()
})
