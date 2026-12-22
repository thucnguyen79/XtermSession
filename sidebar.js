const side=$('aside'),divider=$('#splitter')
const panelPrefs={sessions:true,files:true,ratio:0.52,...read('panelPrefs',{})}
function highlightSession(){
 for(const row of document.querySelectorAll('#profiles .saved')){
   row.classList.toggle('current',row.dataset.profile===current?.item.id)
 }
}
function layoutSidebar(){
 const hasFiles=!$('#filesPanel').hidden
 const both=hasFiles&&panelPrefs.sessions&&panelPrefs.files
 for(const key of ['sessions','files']){
   const expanded=panelPrefs[key],btn=$('#'+key+'Toggle')
   btn.setAttribute('aria-expanded',String(expanded))
   btn.title=expanded?'Thu gọn':'Mở rộng'
   $('#'+btn.getAttribute('aria-controls')).hidden=!expanded
   $('#'+key+'Panel').classList.toggle('folded',!expanded)
 }
 $('#fileTools').hidden=!panelPrefs.files
 divider.hidden=!both
 const top=$('#sessionsPanel')
 top.classList.toggle('split',both)
 top.style.flexBasis=''
 if(!both||!side.clientHeight)return
 const available=side.clientHeight-divider.offsetHeight
 const low=Math.min(178,available/2),high=available-Math.min(125,available/2)
 const height=Math.max(low,Math.min(high,Math.round(available*panelPrefs.ratio)))
 top.style.flexBasis=height+'px'
 for(const [key,n] of Object.entries({min:low,max:high,now:height})){
   divider.setAttribute('aria-value'+key,Math.round(n/available*100))
 }
}
function persistPanels(){
 save('panelPrefs',panelPrefs)
}
for(const key of ['sessions','files']){
 $('#'+key+'Toggle').onclick=()=>{
   panelPrefs[key]=!panelPrefs[key]
   layoutSidebar()
   persistPanels()
 }
}
function splitAt(ratio){
 panelPrefs.ratio=Math.max(0,Math.min(1,ratio))
 layoutSidebar()
}
divider.onmousedown=e=>{
 if(e.button!==0)return
 e.preventDefault()
 divider.focus()
 divider.classList.add('dragging')
 document.body.style.cursor='row-resize'
 function move(event){
   const rect=side.getBoundingClientRect()
   if(rect.height>divider.offsetHeight)splitAt((event.clientY-rect.top-divider.offsetHeight/2)/(rect.height-divider.offsetHeight))
 }
 function finish(){
   divider.classList.remove('dragging')
   document.body.style.cursor=''
   window.removeEventListener('mousemove',move)
   window.removeEventListener('mouseup',finish)
   window.removeEventListener('blur',finish)
   persistPanels()
 }
 window.addEventListener('mousemove',move)
 window.addEventListener('mouseup',finish)
 window.addEventListener('blur',finish)
}
divider.ondblclick=()=>{splitAt(.5);persistPanels()}
divider.onkeydown=e=>{
 if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return
 e.preventDefault()
 const ratio=Number(divider.getAttribute('aria-valuenow'))/100
 splitAt(e.key==='Home'?0:e.key==='End'?1:ratio+(e.key==='ArrowUp'?-.05:.05))
 persistPanels()
}
new ResizeObserver(layoutSidebar).observe(side)
layoutSidebar()

const widthGrip=$('#widthGrip')
function sidebarWidth(width){
 const max=Math.min(750,Math.floor(window.innerWidth*.58))
 const value=Math.round(Math.min(max,Math.max(242,width)))
 side.style.flexBasis=value+'px'
 for(const [k,v] of Object.entries({min:242,max,now:value}))widthGrip.setAttribute('aria-value'+k,v)
}
function rememberWidth(width){
 sidebarWidth(width)
 panelPrefs.width=side.offsetWidth
 persistPanels()
}
widthGrip.onmousedown=e=>{
 if(e.button!==0)return
 e.preventDefault()
 widthGrip.focus()
 document.body.style.cursor='col-resize'
 const start=e.clientX,w=side.offsetWidth
 const move=a=>sidebarWidth(w+a.clientX-start)
 function done(){
   document.body.style.cursor=''
   rememberWidth(side.offsetWidth)
   window.removeEventListener('mousemove',move)
   window.removeEventListener('mouseup',done)
   window.removeEventListener('blur',done)
 }
 window.addEventListener('mousemove',move)
 window.addEventListener('mouseup',done)
 window.addEventListener('blur',done)
}
widthGrip.ondblclick=()=>rememberWidth(288)
widthGrip.onkeydown=e=>{
 if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
 e.preventDefault()
 rememberWidth(e.key==='Home'?242:e.key==='End'?750:side.offsetWidth+(e.key==='ArrowLeft'?-16:16))
}
window.addEventListener('resize',()=>sidebarWidth(panelPrefs.width||288))
sidebarWidth(panelPrefs.width||288)

