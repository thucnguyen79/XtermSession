function highlightEditor(){
 let rules=structuredClone(highlightRules),selected=0,version=0,timer
 const originalMode=termPrefs().highlight
 modal('Tùy chỉnh tô màu terminal',`
 <div id="ruleEditor">
   <div class="ruleTop"><label>Chế độ mặc định <select id="ruleMode"><option value="all">Đầy đủ</option><option value="log">Nhật ký</option><option value="off">Tắt</option></select></label>
   <small>Áp dụng cho mọi tab terminal đang mở và các phiên mới.</small></div>
   <div class="ruleLayout">
     <section class="ruleLeft">
       <div class="ruleTop"><strong id="ruleCount"></strong><div id="addRule"></div></div>
       <div id="ruleList"></div>
       <small>Nhóm ở trên được ưu tiên khi trùng khớp.</small>
       <div class="ruleTop" id="ruleActions"></div>
     </section>
     <section class="ruleRight">
       <div id="ruleForm">
         <div class="pair"><label>Tên nhóm<input id="ruleName" maxlength="80"></label>
           <label>Kiểu so khớp<select id="ruleType"><option value="words">Từ khóa</option><option value="regex">Regex</option></select></label></div>
         <label><span id="ruleHint"></span><textarea id="rulePattern" rows="4" maxlength="4096" spellcheck="false"></textarea></label>
         <div class="ruleFlags">
           <label class="tick"><input type="checkbox" id="ruleEnabled">Bật nhóm</label>
           <label class="tick"><input type="checkbox" id="ruleSensitive">Phân biệt hoa thường</label>
           <label class="tick"><input type="checkbox" id="ruleLog">Dùng cả trong Nhật ký</label>
         </div>
         <div class="ruleColors">
           <label>Màu trên nền tối<input id="ruleDark" type="color"><code></code></label>
           <label>Màu trên nền sáng<input id="ruleLight" type="color"><code></code></label>
         </div>
       </div>
       <div id="ruleEmpty" hidden>Chọn Thêm nhóm để tạo quy tắc đầu tiên.</div>
       <div id="ruleError" role="alert" hidden></div>
       <div class="ruleTop"><strong>Xem trước</strong><select id="ruleTheme" aria-label="Nền xem trước"><option value="dark">Nền tối</option><option value="light">Nền sáng</option></select></div>
       <textarea id="ruleSample" aria-label="Văn bản thử" rows="2" maxlength="4096" spellcheck="false"></textarea>
       <pre id="rulePreview"></pre>
     </section>
   </div>
 </div>`,'Lưu cho mọi phiên',async()=>{
   clearTimeout(timer)
   const revision=++version
   if(!await previewRules(revision,true)||revision!==version)return false
   save('terminalPrefs',{...read('terminalPrefs',{}),highlight:mode.value})
   save('highlightRules',rules)
   save('highlightRevision',Date.now())
   refreshHighlights()
   notify('Đã áp dụng quy tắc tô màu cho mọi phiên')
 })
 const root=$('#ruleEditor'),list=$('#ruleList'),mode=$('#ruleMode'),theme=$('#ruleTheme')
 const error=$('#ruleError'),sample=$('#ruleSample'),preview=$('#rulePreview')
 mode.value=originalMode
 theme.value=prefs.theme==='light'?'light':'dark'
 sample.value='root@demo:~# echo $IP  192.0.2.37  UP  agent OK\nWARNING  timeout  Permission denied  /var/log/syslog'
 const controls={name:$('#ruleName'),pattern:$('#rulePattern'),dark:$('#ruleDark'),light:$('#ruleLight'),enabled:$('#ruleEnabled'),sensitive:$('#ruleSensitive'),log:$('#ruleLog')}
 const type=$('#ruleType')
 function updateHint(){
   $('#ruleHint').textContent=type.value==='regex'?'Biểu thức JavaScript, không kèm dấu / hoặc cờ':'Mỗi từ hoặc cụm từ một dòng, hoặc ngăn cách bằng dấu phẩy'
   for(const c of [controls.dark,controls.light])c.nextElementSibling.textContent=c.value
 }
 function drawList(){
   const scroll=list.scrollTop
   list.replaceChildren()
   $('#ruleCount').textContent=rules.length+' nhóm'
   rules.forEach((rule,index)=>{
     const row=box(list,'ruleItem')
     row.classList.toggle('chosen',selected===index)
     const check=el('input')
     check.type='checkbox';check.checked=rule.enabled;check.setAttribute('aria-label','Bật '+rule.name)
     check.onchange=()=>{rule.enabled=check.checked;if(selected===index)controls.enabled.checked=rule.enabled;schedule()}
     row.append(check)
     const b=button(row,rule.name||'Chưa đặt tên','',()=>choose(index))
     const swatch=el('div')
     swatch.style.background=rule[theme.value];b.prepend(swatch)
     const badge=el('small');badge.textContent=rule.regex?'.*':'Aa';b.append(badge)
   })
   list.scrollTop=scroll
   up.disabled=selected<=0;down.disabled=selected>=rules.length-1
   remove.disabled=clone.disabled=!rules.length
 }
 function choose(index){
   selected=index
   const rule=rules[index]
   $('#ruleForm').hidden=!rule;$('#ruleEmpty').hidden=!!rule
   if(rule){
     for(const [key,c] of Object.entries(controls))c[c.type==='checkbox'?'checked':'value']=rule[key]
     type.value=rule.regex?'regex':'words'
     updateHint()
   }
   drawList()
   list.querySelector('.chosen')?.scrollIntoView({block:'nearest'})
   schedule()
 }
 function move(delta){
   const next=selected+delta
   rules.splice(next,0,...rules.splice(selected,1));choose(next)
 }
 const actions=$('#ruleActions')
 const up=button(actions,'','arrow-up',()=>move(-1),'Tăng ưu tiên')
 const down=button(actions,'','arrow-down',()=>move(1),'Giảm ưu tiên')
 const clone=button(actions,'','copy',()=>{
   const rule=rules[selected]
   rules.splice(selected,0,{...rule,name:rule.name+' (2)'});choose(selected)
 },'Nhân đôi')
 const remove=button(actions,'Xóa','trash-2',()=>{
   rules.splice(selected,1);choose(Math.max(0,Math.min(selected,rules.length-1)))
 },'Xóa nhóm đang chọn')
 button($('#addRule'),'Thêm nhóm','plus',()=>{
   rules.unshift({name:'Nhóm mới',pattern:'',regex:false,sensitive:false,enabled:true,log:true,dark:'#ff90c6',light:'#a71965'})
   choose(0);controls.name.select()
 })
 const reset=button($('.ruleLeft'),'Khôi phục ban đầu','rotate-ccw',()=>{
   if(confirm('Thay thế danh sách đang sửa bằng các nhóm ban đầu? Chỉ áp dụng sau khi lưu.')){
     rules=defaultRules();mode.value='all';choose(0)
   }
 })
 reset.id='resetRules'
 function schedule(){
   clearTimeout(timer)
   const revision=++version
   timer=setTimeout(()=>previewRules(revision,false),140)
 }
 async function previewRules(revision,saving){
   if(!root.isConnected)return false
   error.hidden=true
   preview.replaceChildren()
   for(const [index,rule] of rules.entries()){
     try{compileRule(rule)}
     catch(e){
       if(saving&&index!==selected)choose(index)
       error.textContent='Nhóm '+(index+1)+' · '+rule.name+' — '+e.message
       error.hidden=false
       return false
     }
   }
   const lines=sample.value.split('\n')
   try{
     const matches=await scanAsync(lines,rules,mode.value)
     if(revision!==version||!root.isConnected)return false
     preview.dataset.theme=theme.value
     lines.forEach((text,i)=>{
       let pos=0
       for(const m of matches[i]){
         const token=el('span'),rule=rules[m.index]
         token.style.color=rule[theme.value];token.title=rule.name
         token.textContent=text.slice(m.start,m.end)
         preview.append(text.slice(pos,m.start),token);pos=m.end
       }
       preview.append(text.slice(pos)+(i===lines.length-1?'':'\n'))
     })
     return true
   }catch(e){
     if(revision===version){error.hidden=false;error.textContent=e.message}
     return false
   }
 }
 $('#ruleForm').oninput=()=>{
   const rule=rules[selected]
   for(const [key,c] of Object.entries(controls))rule[key]=c.type==='checkbox'?c.checked:c.value
   rule.regex=type.value==='regex'
   updateHint();drawList();schedule()
 }
 theme.onchange=()=>{drawList();schedule()}
 sample.oninput=mode.onchange=schedule
 choose(0)
}
