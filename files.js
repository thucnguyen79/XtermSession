const modes={
 'Văn bản':null,'Shell':'shell',PowerShell:'powershell',Python:'python',JavaScript:'javascript',TypeScript:'text/typescript',
 JSON:'application/json',YAML:'yaml',HTML:'htmlmixed',XML:'xml',CSS:'css',SQL:'sql',Markdown:'markdown',
 'INI / .env':'properties',Nginx:'nginx','Nhật ký':'log',Dockerfile:'dockerfile'
}
CodeMirror.defineMode('log',()=>({token(s){
 if(s.match(/^(ERROR|FATAL|CRITICAL|EXCEPTION)\b/i))return 'error'
 if(s.match(/^(WARN|WARNING)\b/i))return 'number'
 if(s.match(/^(INFO|DEBUG|TRACE|OK)\b/i))return 'keyword'
 if(s.match(/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d/))return 'string'
 s.next();return null
}}))
function language(name){
 const lower=name.toLowerCase()
 if(lower==='dockerfile')return 'Dockerfile'
 if(lower.includes('nginx')&&lower.endsWith('.conf'))return 'Nginx'
 return ({sh:'Shell',zsh:'Shell',bashrc:'Shell',bash:'Shell',ps1:'PowerShell',py:'Python',js:'JavaScript',mjs:'JavaScript',ts:'TypeScript',json:'JSON',yaml:'YAML',yml:'YAML',xml:'XML',html:'HTML',css:'CSS',sql:'SQL',md:'Markdown',ini:'INI / .env',env:'INI / .env',properties:'INI / .env',log:'Nhật ký'})[lower.split('.').pop()]||'Văn bản'
}
function editFile(t,path,original){
 if(dlg.open)return
 dlg.classList.add('editor')
 modal(path,'<div class="editbar"><select id="mode"></select><small></small><button type="button" id="find">Tìm · Ctrl+F</button></div><div id="code"></div>','Lưu · Ctrl+S',async()=>{
   if(editor.isClean())return
   const value=editor.getValue(original.includes('\r\n')?'\r\n':'\n')
   if(new TextEncoder().encode(value).length>1048576)throw Error('Nội dung vượt quá 1 MiB')
   editor.setOption('readOnly',true)
   try{
   const fresh=await run('read',t.id,path)
   if(fresh!==original)throw Error('Tệp đã thay đổi trên máy chủ. Sao chép nội dung của bạn rồi mở lại tệp.')
   if(!confirm('Ghi đè '+path+'?'))return false
   await run('writeFile',t.id,path,value)
   editor.markClean()
   notify('Đã lưu '+path)
   listFiles(t,t.dir)
   }finally{editor.setOption('readOnly',false)}
 })
 const selector=$('#mode')
 for(const name of Object.keys(modes))selector.add(new Option(name,name))
 selector.value=language(path)
 const editor=CodeMirror($('#code'),{value:original,mode:modes[selector.value],theme:'material-darker',
   lineNumbers:true,tabSize:2,indentUnit:2,lineWrapping:true,extraKeys:{'Ctrl-S':()=>$('#ok').click(),'Ctrl-F':'findPersistent'}})
 editor.markClean()
 selector.onchange=()=>editor.setOption('mode',modes[selector.value])
 $('#find').onclick=()=>editor.execCommand('findPersistent')
 const update=()=>{
   const c=editor.getCursor()
   $('.editbar small').textContent=(editor.isClean()?'':'● Chưa lưu · ')+'Dòng '+(c.line+1)+' · Cột '+(c.ch+1)
 }
 editor.on('cursorActivity',update);editor.on('change',update);update()
 const guard=e=>{if(!editor.isClean()){e.preventDefault();e.returnValue=false}}
 window.addEventListener('beforeunload',guard)
 const dismiss=()=>{if(editor.isClean()||confirm('Bỏ các thay đổi chưa lưu?'))dlg.close()}
 $('#cancel').onclick=dismiss
 dlg.oncancel=e=>{e.preventDefault();dismiss()}
 dlg.addEventListener('close',()=>{
   window.removeEventListener('beforeunload',guard)
   dlg.classList.remove('editor');dlg.oncancel=null;$('#cancel').onclick=()=>dlg.close()
 },{once:true})
 editor.focus()
}
function fileDrop(t,p,dir){
 p.ondragover=e=>{
   if(!e.dataTransfer.types.includes('Files'))return
   e.preventDefault();e.dataTransfer.dropEffect='copy';p.classList.add('over')
 }
 p.ondragleave=e=>{if(!p.contains(e.relatedTarget))p.classList.remove('over')}
 p.ondrop=async e=>{
   e.preventDefault();p.classList.remove('over')
   const n=await api.drop(t.id,dir,Array.from(e.dataTransfer.files))
   if(n){notify('Đã tải lên '+n+' tệp');await listFiles(t,dir)}
 }
}
function dragSource(b,t,path){
 b.draggable=true
 b.title='Kéo sang Explorer để tải xuống · Giữ chuột trong khi tải'
 b.ondragstart=async e=>{
   e.preventDefault()
   notify('Đang chuẩn bị tệp. Giữ chuột đến khi hiện biểu tượng kéo.')
   await run('drag',t.id,path)
 }
}
function trackDirectory(t){
 t.follow=true
 t.term.parser.registerOscHandler(7,value=>{
   try{
     const u=new URL(value)
     if(u.protocol!=='file:')return true
     const path=decodeURIComponent(u.pathname)
     if(!path.startsWith('/')||/[\x00-\x1f\x7f]/.test(path))return true
     t.cwd=path
     if(t.follow&&t.dir&&t.dir!==path)listFiles(t,path)
   }catch{}
   return true
 })
}
function syncSettings(t){
 modal('Đồng bộ thư mục SFTP','<label><input type="checkbox" name="follow" style="width:auto"> Theo thư mục terminal qua OSC 7</label><p></p><label><input type="checkbox" name="hook" style="width:auto"> Bật thông báo thư mục cho Bash trong phiên này</label><small>Chỉ chọn khi Bash đang chờ lệnh và dòng lệnh trống. Ứng dụng sẽ gửi lệnh dưới đây một lần, không sửa tệp cấu hình.</small><pre></pre>','Áp dụng',d=>{
   t.follow=!!d.follow||!!d.hook
   if(d.hook)run('write',t.id,hook+'\r')
   if(t.follow&&t.cwd)listFiles(t,t.cwd)
   showFiles()
 })
 const hook="__xt_cwd(){ local p=${PWD//%/%25}; p=${p//#/%23}; printf '\\033]7;file://%s\\007' \"${p//\\?/%3F}\"; }; [[ $PROMPT_COMMAND == *'__xt_cwd'* ]] || PROMPT_COMMAND=\"__xt_cwd; ${PROMPT_COMMAND:-:}\""
 $('[name=follow]').checked=t.follow
 $('#fields p').textContent=t.cwd?'Thư mục gần nhất · '+t.cwd:'Chưa nhận được OSC 7 từ shell.'
 $('#fields pre').textContent=hook
}
async function fileMenu(t,dir,remote,entry){
 const secure=['SSH','SFTP'].includes(t.item.type)
 const items=entry?[['Sao chép đường dẫn','copy'],['Đổi tên…','rename'],[entry.dir?'Xóa thư mục trống…':'Xóa tệp…','remove']]:
   [['Thư mục mới…','mkdir'],['Tệp mới…','create',secure],['Sao chép đường dẫn','copy']]
 const action=await io(t,'menu',items)
 if(!action||t.state||!tabs.includes(t))return
 if(action==='copy')return io(t,'copy',remote||dir)
 if(action==='remove'){
   if(!confirm('Xóa vĩnh viễn '+remote+' trên '+t.item.host+'?'))return
   await run('remove',t.id,remote,entry.dir)
   return listFiles(t,dir)
 }
 modal(({rename:'Đổi tên',mkdir:'Thư mục mới',create:'Tệp mới'})[action],input('name','Tên','text','autofocus required maxlength="255"'),'Lưu',async d=>{
   if(!d.name.trim()||d.name==='.'||d.name==='..'||/[\\/\x00-\x1f]/.test(d.name))throw Error('Tên không hợp lệ')
   const dest=dir.replace(/\/$/,'')+'/'+d.name
   if(dest===remote)return
   if((await run('list',t.id,dir)).some(x=>x.name===d.name))throw Error('Tên này đã tồn tại.')
   if(action==='rename')await run('rename',t.id,remote,dest)
   else await run(action,t.id,dest)
   await listFiles(t,dir)
   if(action==='create')return ()=>editFile(t,dest,'')
 })
 if(entry)$('[name=name]').value=entry.name
}

