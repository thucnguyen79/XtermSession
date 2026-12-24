const termDefaults={right:true,middle:true,autoCopy:true,pasteKey:'Ctrl+Shift+V',scrollback:8000,highlight:'all'}
const termPrefs=t=>({...termDefaults,...read('terminalPrefs',{}),...t?.custom})
const io=(t,action,...args)=>run('io',t?.id,action,...args)
function addEvent(t,text){
 if(!t)return
 t.events??=[]
 t.events.push(new Date().toLocaleTimeString('vi-VN')+'  '+text)
 if(t.events.length>300)t.events.shift()
}
function terminalSettings(tab){
 const p=termPrefs(tab),isTab=!!tab
 const check=(name,label)=>'<label class="tick"><input type="checkbox" name="'+name+'" '+(p[name]!==false?'checked':'')+'>'+label+'</label>'
 modal(isTab?'Terminal · '+tab.item.name:'Terminal · Phím tắt và chuột',
   (isTab?'<div class="pair">'+picker('family','Phông chữ',families.map(n=>[n,n]))+input('font','Cỡ chữ','number','min="9" max="44" required')+'</div><div class="colors">'+input('fg','Văn bản','color')+input('bg','Nền','color')+input('accent','Con trỏ','color')+'</div>':'')+
   '<div class="pair">'+input('pasteKey','Phím dán · Nhấn tổ hợp mới','text','readonly required')+input('scrollback','Dòng cuộn','number','min="0" max="100000" required')+'</div>'+
   '<small>Shift+Insert luôn dán. Shift + chuột phải luôn mở menu. Backspace đặt lại phím dán.</small>'+
   check('right','Dán bằng chuột phải')+check('middle','Dán bằng chuột giữa')+check('autoCopy','Tự sao chép khi bôi đen')+
   picker('highlight','Tô màu đầu ra',[['off','Tắt'],['log','Nhật ký'],['all','Đầy đủ · Shell, mạng và nhật ký']])+
   '<details open><summary>Cảnh báo trước khi dán</summary>'+Object.entries(warningLabels).map(([k,v])=>check(k,v)).join('')+'</details>',
   'Lưu',data=>{
     const next={...data,scrollback:+data.scrollback}
     for(const k of ['right','middle','autoCopy',...Object.keys(warningLabels)])next[k]=!!data[k]
     if(isTab){next.font=+data.font;tab.custom=next}
     else save('terminalPrefs',next)
     appearance()
   })
 const f=$('form').elements
 f.scrollback.value=p.scrollback;f.highlight.value=p.highlight
 if(isTab){
   const opt=tab.term.options
   f.font.value=opt.fontSize
   f.family.value=opt.fontFamily.split(',')[0].replaceAll('"','')
   f.fg.value=opt.theme.foreground;f.bg.value=opt.theme.background;f.accent.value=opt.theme.cursor
 }
 f.pasteKey.value=p.pasteKey
 f.pasteKey.onkeydown=e=>{
   if(e.key==='Tab'||e.key==='Escape')return
   e.preventDefault();e.stopPropagation()
   if(e.key==='Backspace'){f.pasteKey.value=termDefaults.pasteKey;return}
   const k=chord(e)
   if((e.ctrlKey||e.altKey||e.shiftKey&&/^(Insert|F\d{1,2})$/.test(e.code))&&/^(Key[A-Z]|Digit\d|Insert|F\d{1,2})$/.test(e.code)&&
     !['Ctrl+Shift+C','Ctrl+Shift+S','Ctrl+Shift+P','Ctrl+Shift+T','Ctrl+Shift+F','Alt+F4','Ctrl+R','Ctrl+W'].includes(k))f.pasteKey.value=k
 }
}
function chord(e){
 return (e.ctrlKey?'Ctrl+':'')+(e.altKey?'Alt+':'')+(e.shiftKey?'Shift+':'')+e.code.replace(/^(Key|Digit)/,'')
}
function applyTerminal(t){
 const p=termPrefs(t),opt=terminalOptions()
 if(p.family)opt.fontFamily='"'+p.family+'", Consolas, monospace'
 if(p.font)opt.fontSize=p.font
 if(p.fg)Object.assign(opt.theme,{foreground:p.fg,background:p.bg,cursor:p.accent})
 t.node.style.background=opt.theme.background
 Object.assign(t.term.options,opt,{scrollback:p.scrollback})
 if(!t.node.hidden&&!t.restoring)t.fit.fit()
 highlightOutput(t)
}
async function pasteInto(t,provided){
 if(!t?.term||t.state||t.moving||dlg.open||t.pasting)return
 t.pasting=true
 try{
   if(provided==null&&t.copyTimer)await flushSelection(t)
   const text=provided??await io(t,'paste')
   if(!text||dlg.open||t!==current||t.state||t.moving)return
   const warnings=pasteWarnings(text,termPrefs(t))
   function insert(value){
     if(!tabs.includes(t)||t.state||t.moving)return
     t.term.paste(value)
     t.term.focus()
   }
   if(!warnings.length)return insert(text)
   modal('Xác nhận dán · '+t.item.name,
     '<div class="warnText"></div><textarea id="pastePreview" rows="11" spellcheck="false"></textarea>'+
     '<small>Hãy kiểm tra và chỉnh sửa trước khi dán. Dấu xuống dòng có thể khiến lệnh chạy ngay.</small>',
     'Dán vào terminal',()=>insert($('#pastePreview').value))
   $('.warnText').textContent=warnings.join(' · ')
   $('#pastePreview').value=text
   $('#cancel').focus()
 }finally{t.pasting=false}
}
function copyText(t,how){
 const text=how==='all'?plainBuffer(t.term):t.term.getSelection()
 if(!text)return notify('Hãy bôi đen đoạn cần sao chép.')
 return io(t,'copy',text,how==='rtf'?richBuffer(t.term,true):undefined)
}
const finder=$('#findBar'),query=finder.querySelector('input'),findButtons=finder.querySelectorAll('button')
let searching
function closeFind(){
 if(!searching)return
 const t=searching
 searching=null;finder.hidden=true
 t.search.clearDecorations()
 t.term.focus()
}
function findText(back=false,incremental=false){
 if(!searching)return
 const addon=searching.search
 if(!query.value){addon.clearDecorations();$('#findBar output').textContent='';return}
 const color='#f3c678'
 const ok=addon[back?'findPrevious':'findNext'](query.value,{caseSensitive:findButtons[0].classList.contains('active'),incremental,
   decorations:{matchBackground:'#715126',activeMatchBackground:'#97632a',matchOverviewRuler:color,activeMatchColorOverviewRuler:color}})
 if(!ok)$('#findBar output').textContent='0 / 0'
}
function openFind(t){
 searching=t
 if(!t.search){
   t.search=new SearchAddon.SearchAddon()
   t.term.loadAddon(t.search)
   t.search.onDidChangeResults(e=>{
     if(searching===t)$('#findBar output').textContent=(e.resultIndex<0?'–':e.resultIndex+1)+' / '+e.resultCount
   })
 }
 finder.hidden=false
 const value=t.term.getSelection()
 if(value&&!/[\r\n]/.test(value))query.value=value
 query.focus();query.select()
 findText(false,true)
}
query.oninput=()=>findText(false,true)
query.onkeydown=e=>{
 if(e.key==='Escape'){e.preventDefault();closeFind()}
 if(e.key==='Enter'){e.preventDefault();findText(e.shiftKey)}
}
findButtons[0].onclick=()=>{findButtons[0].classList.toggle('active');findText(false,true)}
findButtons[1].onclick=()=>findText(true)
findButtons[2].onclick=()=>findText()
findButtons[3].onclick=closeFind
let highlightRules=read('highlightRules',defaultRules())
let highlighter,scanQueue=Promise.resolve(),highlightPaused=false
// One worker per window. A slow user expression must never block terminal input.
function scanAsync(lines,rules,mode){
 const task=scanQueue.then(()=>new Promise((resolve,reject)=>{
   highlighter??=new Worker('highlight.js')
   const fail=message=>{
     clearTimeout(timer)
     highlighter.terminate();highlighter=null
     reject(Error(message))
   }
   let timer=setTimeout(()=>fail('Không khởi động được bộ tô màu.'),10000)
   highlighter.onerror=e=>fail(e.message)
   highlighter.onmessage=({data})=>{
     clearTimeout(timer)
     if(data.started){
       timer=setTimeout(()=>fail('Quá thời gian tô màu. Hãy kiểm tra lại regex.'),900)
       return
     }
     if(data.error)reject(Error(data.error))
     else resolve(data.matches)
   }
   highlighter.postMessage({lines,rules,mode})
 }))
 scanQueue=task.catch(()=>{})
 return task
}
function refreshHighlights(){
 highlightRules=read('highlightRules',defaultRules())
 highlightPaused=false
 for(const tab of tabs)if(tab.term){
   if(tab.custom)delete tab.custom.highlight
   highlightOutput(tab)
 }
}
window.addEventListener('storage',e=>{if(e.key==='highlightRules'||e.key==='highlightRevision')refreshHighlights()})
function highlightOutput(t){
 if(t.scanning){t.rescan=true;return}
 if(t.paint)return
 t.paint=requestAnimationFrame(async()=>{
   t.paint=null
   const mode=termPrefs(t).highlight,term=t.term
   const old=t.marks||new Map(),marks=new Map()
   if(!tabs.includes(t))return
   if(!highlightPaused&&mode!=='off'&&!t.node.hidden&&term.buffer.active.type==='normal'){
     const b=term.buffer.active
     const bg=term.options.theme.background
     const [r,g,blue]=bg.slice(1).match(/../g).map(x=>parseInt(x,16))
     const palette=r*.299+g*.587+blue*.114>145?'light':'dark'
     const rules=highlightRules,blocks=[],lines=[]
     const top=b.viewportY,cols=term.cols,base=b.baseY
     const bottom=Math.min(b.length,top+term.rows)
     // Join wrapped rows for matching, but decorate each physical row independently.
     for(let y=Math.max(0,top-1);y<bottom;){
       let text=''
       const rows=[]
       do{
         const row=b.getLine(y)
         rows.push({row,y,start:text.length})
         text+=row.translateToString(!b.getLine(y+1)?.isWrapped)
         y++
       }while(y<=bottom&&b.getLine(y)?.isWrapped&&rows.length<64)
       blocks.push(rows);lines.push(text)
     }
     let results
     t.scanning=true
     try{results=await scanAsync(lines,rules,mode)}
     catch(e){highlightPaused=true;notify(e.message);results=[]}
     finally{
       t.scanning=false
       if(t.rescan){t.rescan=false;highlightOutput(t)}
     }
     if(!tabs.includes(t)||rules!==highlightRules)return
     if(t.node.hidden||term.buffer.active!==b||b.viewportY!==top||b.baseY!==base||term.cols!==cols||top+term.rows!==bottom)results=[]
     for(const [n,tokens] of results.entries()){
       const rows=blocks[n]
       let i=0
       for(const token of tokens){
         if(marks.size>=1200)break
         while(rows[i+1]?.start<=token.start)i++
         for(let j=i;j<rows.length&&rows[j].start<token.end;j++){
           const part=rows[j]
           if(part.y<b.viewportY||part.y>=bottom)continue
           // UTF-16 offsets differ from terminal columns for CJK and combining marks.
           function column(offset){
             let pos=part.pos??part.start,x=part.x??0
             while(pos<offset&&x<term.cols){
               const c=part.row.getCell(x)
               if(!c)return term.cols
               pos+=c.getChars().length||1
               x+=c.getWidth()||1
             }
             part.pos=pos;part.x=x
             return x
           }
           const x=column(token.start),width=column(token.end)-x
           if(width<=0)continue
           const foregroundColor=rules[token.index][palette]
           const key=[part.y,x,width,foregroundColor].join(':')
           let marker=old.get(key)
           if(!marker||marker.isDisposed||marker.line!==part.y){
             marker=term.registerMarker(part.y-b.baseY-b.cursorY)
             if(!marker)continue
             term.registerDecoration({marker,x,width,foregroundColor})
           }else old.delete(key)
           marks.set(key,marker)
         }
       }
     }
   }
   for(const marker of old.values())marker.dispose()
   t.marks=marks
 })
}
function flushSelection(t){
 clearTimeout(t.copyTimer)
 t.copyTimer=null
 if(tabs.includes(t)&&t.term.hasSelection()&&searching!==t&&termPrefs(t).autoCopy)
   return io(t,'copy',t.term.getSelection())
}
function setupTerminal(t){
 const {node,term}=t
 addEvent(t,t.logged?'Đã chuyển cửa sổ':'Mở '+t.item.type+' · '+(t.item.host||t.item.name))
 applyTerminal(t)
 term.onWriteParsed(()=>highlightOutput(t))
 term.onScroll(()=>highlightOutput(t))
 term.onResize(()=>highlightOutput(t))
 term.onSelectionChange(()=>{
   clearTimeout(t.copyTimer)
   t.copyTimer=null
   if(!term.hasSelection()||searching===t||!termPrefs(t).autoCopy)return
   t.copyTimer=setTimeout(()=>flushSelection(t),160)
 })
 node.addEventListener('paste',e=>{
   e.preventDefault();e.stopImmediatePropagation()
   pasteInto(t,e.clipboardData.getData('text/plain'))
 },true)
 node.addEventListener('mousedown',e=>{
   if(e.button!==1&&e.button!==2)return
   e.preventDefault();e.stopPropagation()
   if(current!==t)select(t)
   term.focus()
   if(e.button===1&&termPrefs(t).middle)pasteInto(t)
 },true)
 node.addEventListener('contextmenu',e=>{
   e.preventDefault();e.stopImmediatePropagation()
   if(!e.shiftKey&&termPrefs(t).right)pasteInto(t)
   else terminalMenu(t)
 },true)
 node.addEventListener('keydown',e=>{
   const k=chord(e)
   const action=({'Ctrl+Shift+C':'copy','Ctrl+Shift+F':'find','Ctrl+Shift+P':'print','Ctrl+Shift+S':'save','Ctrl+Space':'macro',
     'Shift+Insert':'paste','Shift+F10':'menu'})[k]||(k===termPrefs(t).pasteKey?'paste':k==='Ctrl+V'?'quoted':null)
   if(!action)return
   e.preventDefault();e.stopImmediatePropagation()
   if(e.repeat||e.isComposing)return
   if(action==='quoted'){if(!t.state)term.input('\x16');return}
   terminalAction(t,action)
 },true)
}

async function terminalMenu(t){
 if(!t?.term)return notify('Chọn một tab terminal.')
 const opt=termPrefs(t),selected=t.term.hasSelection(),live=!t.state
 const z=['Serial','SSH'].includes(t.item.type)&&live
 const special=[['Ngắt · Ctrl+C','cancel'],['Kết thúc đầu vào · Ctrl+D','eof'],['Tạm dừng · Ctrl+Z','suspend'],['Escape','esc']]
 if(t.item.type==='SSH')special.push(['Tín hiệu SSH INT','interrupt'])
 if(['Serial','Telnet'].includes(t.item.type))special.push(['Break','break'])
 const chosen=await io(t,'menu',[
   ['Sao chép · Ctrl+Shift+C','copy',selected],['Sao chép tất cả','all'],['Sao chép định dạng RTF','rtf',selected],
   ['Dán · Shift+Insert / '+opt.pasteKey,'paste',live],['Tìm · Ctrl+Shift+F','find'],[],
   ['Phông chữ',[['Tăng cỡ chữ','larger'],['Giảm cỡ chữ','smaller'],...families.map(f=>[f,'font:'+f])]],
   ['Hiển thị',[['Xóa màn hình','clear'],['Xóa lịch sử cuộn','scrollback'],['Đặt lại terminal','reset'],['Cuộn lên đầu','top'],['Cuộn xuống cuối','bottom'],['Toàn màn hình · F11','fullscreen'],['Thanh trạng thái máy','stats']]],
   ['Tô màu cú pháp',[['Tắt','hl:off'],['Nhật ký','hl:log'],['Đầy đủ · Shell, mạng và nhật ký','hl:all'],[],['Tùy chỉnh quy tắc…','rules']]],[],
   ['Chạy macro · Ctrl+Space','macro',live&&!recording],[recording?'Dừng ghi macro':'Ghi macro mới','record',live],
   [t.logging?'Dừng ghi đầu ra':'Ghi đầu ra vào tệp…','log',live],['Lưu · Ctrl+Shift+S','save'],['Lưu định dạng RTF','saveRTF'],['In / PDF · Ctrl+Shift+P','print'],[],
   ...(t.z?[['Hủy ZMODEM','zstop']]:[['Nhận tệp ZMODEM','receive',z],['Gửi tệp ZMODEM','send',z]]),[],
   ['Cài đặt tab này…','prefs'],['Lệnh đặc biệt',special,live],['Nhật ký sự kiện','events']
 ])
 if(chosen&&tabs.includes(t))terminalAction(t,chosen)
}
async function terminalAction(t,action){
 const term=t.term
 if(['copy','all','rtf'].includes(action)){clearTimeout(t.copyTimer);t.copyTimer=null;return copyText(t,action)}
 if(action.startsWith('font:')){t.custom={...t.custom,family:action.slice(5)};return applyTerminal(t)}
 if(action.startsWith('hl:')){t.custom={...t.custom,highlight:action.slice(3)};return highlightOutput(t)}
 const signals={cancel:'\x03',eof:'\x04',suspend:'\x1a',esc:'\x1b'}
 if(signals[action])return term.input(signals[action])
 switch(action){
 case 'menu':return terminalMenu(t)
 case 'paste':return pasteInto(t)
 case 'find':return openFind(t)
 case 'rules':return highlightEditor()
 case 'prefs':return terminalSettings(t)
 case 'larger':case 'smaller':
   t.custom={...t.custom,font:Math.min(44,Math.max(9,term.options.fontSize+(action==='larger'?1:-1)))}
   return applyTerminal(t)
 case 'clear':return term.write('\x1b[2J\x1b[H')
 case 'scrollback':return term.write('\x1b[3J')
 case 'reset':return term.reset()
 case 'top':return term.scrollToTop()
 case 'bottom':return term.scrollToBottom()
 case 'fullscreen':return io(t,'fullscreen')
 case 'macro':return $('#macro').click()
 case 'record':return recording?finishRecording():startRecording(t)
 case 'stats':return toggleMetrics()
 case 'break':case 'interrupt':await run(action,t.id);return addEvent(t,'Đã gửi '+action)
 case 'log':
   t.logging=await io(t,'log')
   addEvent(t,t.logging?'Bắt đầu ghi log':'Không ghi log')
   notify(t.logging?'Đang ghi đầu ra vào tệp':'Đã tắt ghi đầu ra');render();return
 case 'print':return io(t,'print',plainBuffer(term),term.options.fontFamily,term.options.fontSize)
 case 'save':case 'saveRTF':{
   const rich=action==='saveRTF'
   if(await io(t,'save',rich?richBuffer(term,false):plainBuffer(term),rich?'rtf':'txt'))notify('Đã lưu nội dung terminal')
   return
 }
 case 'events':
   modal('Nhật ký · '+t.item.name,'<textarea readonly rows="16"></textarea>',null,()=>false)
   $('#fields textarea').value=t.events.join('\n');return
 case 'send':case 'receive':case 'zstop':
   if(action!=='zstop'&&!confirm(action==='send'?
     'Chọn tệp tối đa 64 MiB, sau đó chạy rz trên máy đích trong vòng 2 phút. Tiếp tục?':
     'Sau khi bật nhận, chạy sz tên_tệp trên máy chủ trong vòng 2 phút. Chọn nơi lưu khi được hỏi. Giới hạn 64 MiB mỗi tệp.'))return
   t.z=await run('zmodem',t.id,action)
   if(t.z)notify(action==='send'?'Chờ lệnh rz trên máy chủ':'Chờ lệnh sz trên máy chủ')
   render()
 }
}
$('#terminalMenu').onclick=()=>terminalMenu(current)
function startRecording(tab){
 recording={tab,data:''}
 $('#macro').classList.add('active');$('#macro').lastChild.textContent='Dừng ghi'
 tab.term.focus()
}
const metricsBar=$('#metrics')
function toggleMetrics(){
 if(!current||!(current.item.type==='SSH'||shells.includes(current.item.type)))return notify('Chọn SSH Linux hoặc terminal cục bộ.')
 current.monitor=!current.monitor
 save(current.monitorKey,current.monitor)
 current.sample=null;current.statsText=null;current.monitorError=false;current.cpuTrail=[]
 updateMetrics()
}
function updateMetrics(){
 const t=current,visible=!!(t?.monitor&&!t.state)
 $('#monitor').classList.toggle('active',visible)
 $('#monitor').setAttribute('aria-pressed',String(visible))
 $('#monitor').title=visible?'Ẩn thông số hệ thống':'Hiện thông số hệ thống'
 metricsBar.hidden=!visible
 if(!visible)return
 showStats(t)
 if(!t.monitorError&&(!t.sample||Date.now()-t.sample.now>=5000))measure(t)
}
function showStats(t){
 if(t!==current||!t.monitor)return
 metricsBar.replaceChildren()
 if(!Array.isArray(t.statsText)){
   metricsBar.textContent=t.statsText||'Đang đọc trạng thái…'
   if(t.monitorError)button(metricsBar,'Thử lại','refresh-cw',()=>{t.monitorError=false;t.statsText=null;updateMetrics()})
   return
 }
 for(const [glyph,label] of t.statsText){
   const part=box(metricsBar,'stat')
   part.append(icon(glyph),document.createTextNode(label))
   if(glyph==='cpu'){
     const graph=box(part,'spark')
     for(const v of t.cpuTrail){const bar=el('i');bar.style.height=Math.max(2,v*0.18)+'px';graph.append(bar)}
   }
 }
}
async function measure(t){
 if(!t?.monitor||t!==current||t.state||t.moving||t.measuring||(document.hidden&&t.sample))return
 t.measuring=true
 try{
   const m=await run('stats',t.id),now=Date.now(),last=t.sample
   if(!t.monitor||t.state)return
   const dt=last?(now-last.now)/1000:0
   const cpu=last&&m.cpu>last.cpu?Math.min(100,Math.max(0,100*(1-(m.idle-last.idle)/(m.cpu-last.cpu)))).toFixed(1)+'%':'…'
   const gb=n=>(n/1073741824).toFixed(1)
   const rate=k=>!dt?'…':(Math.max(0,m[k]-last[k])*8/1e6/dt).toFixed(2)+' Mb/s'
   const parts=[['monitor',m.host],['cpu','CPU '+cpu],['memory-stick','RAM '+gb(m.total-m.free)+' / '+gb(m.total)+' GB']]
   if(last)t.cpuTrail=[...t.cpuTrail.slice(-17),parseFloat(cpu)||0]
   if(m.rx!=null)parts.push(['arrow-down',rate('rx')],['arrow-up',rate('tx')])
   parts.push(['clock',Math.floor(m.up/86400)+'d '+Math.floor(m.up/3600%24)+'h'],['user',m.user+(m.count?' · '+m.count+' phiên':'')],...m.disks.map(d=>['hard-drive',d]))
   t.sample={...m,now};t.statsText=parts
   if(!last)setTimeout(()=>{if(t.sample?.now===now)measure(t)},1100)
 }catch(e){t.statsText=e.message;addEvent(t,e.message);t.monitorError=true}
 finally{t.measuring=false}
 showStats(t)
}
$('#monitor').onclick=toggleMetrics
document.addEventListener('visibilitychange',()=>{if(!document.hidden)updateMetrics()})
setInterval(()=>{if(!current?.monitorError)measure(current)},5000)
function sessionManager(){
 modal('Phiên đang mở và cấu hình','<div class="row" id="configTools"></div>',null,()=>false)
 button($('#configTools'),'Quản lý cấu hình','folder',configManager)
 button($('#configTools'),'Nhập / Xuất','arrow-left-right',()=>$('#transfer').click())
 for(const t of tabs){
   const row=rowInfo(t.item.name,t.item.type+' · '+(t.pending?'Chờ kết nối':t.state==='dead'?'Đã đóng':t.state?'Đang mở':'Hoạt động'))
   const act=fn=>()=>{dlg.close();fn()}
   button(row,'','eye',act(()=>select(t)),'Chuyển đến')
   button(row,'','copy',act(()=>connect(t.item)),'Mở thêm phiên')
   if(!t.state)button(row,'','unplug',act(()=>{if(confirm('Ngắt '+t.item.name+'?'))run('end',t.id)}),'Ngắt kết nối')
   else if(t.state==='dead')button(row,'','refresh-cw',act(()=>connect(t.item,t.pending?t:null)),'Kết nối lại')
   button(row,'','x',act(()=>closeTab(t)),'Đóng tab')
 }
}
$('#manager').onclick=sessionManager
async function configManager(){
 const names=await io(null,'configs')
 modal('Thư mục cấu hình','<small>Lưu danh sách phiên, nhóm và giao diện dưới dạng JSON. Không lưu mật khẩu, khóa riêng hay macro.</small>'+
   input('name','Tên bản cấu hình mới','text','required maxlength="100"')+'<div id="configList"></div>','Lưu bản mới',async d=>{
   await io(null,'storeConfig',d.name.trim(),snapshot())
   return configManager
 })
 button(fields,'Mở thư mục trong Explorer','folder',async()=>{const err=await io(null,'folder');if(err)alert(err)})
 for(const name of names){
   const row=box($('#configList'),'row')
   button(row,name+'.json','file',async()=>{try{preview(await io(null,'loadConfig',name))}catch(e){alert(e.message)}},'Xem trước và nhập')
   button(row,'','trash-2',async()=>{await io(null,'trashConfig',name);configManager()},'Đưa vào Thùng rác')
 }
}
