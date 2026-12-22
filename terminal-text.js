const warningLabels={
 lines:'Nhiều dòng hoặc ký tự xuống dòng ở cuối',
 unicode:'Ký tự dễ nhầm, ký tự điều khiển hoặc ẩn',
 pipe:'Chuyển đầu ra vào trình thông dịch',
 profile:'Ghi vào cấu hình khởi động shell',
 archive:'Giải nén vào thư mục hệ thống',
 url:'Liên kết HTTP hoặc rút gọn'
}
function pasteWarnings(text,preferences={}){
 const detected={
   lines:/[\r\n\u2028\u2029]/.test(text),
   unicode:/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff\uff01-\uff5e]/u.test(text)||
     /[\p{Script=Latin}][\p{Script=Cyrillic}\p{Script=Greek}]|[\p{Script=Cyrillic}\p{Script=Greek}][\p{Script=Latin}]/u.test(text),
   pipe:/\|\s*(?:sudo\s+)?(?:\/[\w.-]+\/)*(?:ba|z|da|k)?sh\b|\|\s*(?:sudo\s+)?(?:python[\d.]*|perl|ruby|node|pwsh|powershell|iex|invoke-expression)\b/i.test(text),
   profile:/(?:>|tee\b|sed\s+-i|out-file|add-content)[^\n]*(?:\.(?:bashrc|profile|bash_profile|zshrc|zprofile)|\/etc\/profile|\$profile|config\.fish)/i.test(text),
   archive:/\b(?:tar|unzip|7z|unrar|expand-archive)\b[^\n]*(?:\/(?:etc|bin|sbin|usr|boot|var|root|opt|lib)\b|(?:-C|-d|--directory[= ])\s*\/(?:\s|$)|[a-z]:\\Windows)/i.test(text),
   url:/\bhttp:\/\/|(?:^|[\s/])(?:bit\.ly|t\.co|goo\.gl|tinyurl\.com|is\.gd|shorturl\.at|buff\.ly)\//i.test(text)
 }
 return Object.keys(warningLabels).filter(k=>preferences[k]!==false&&detected[k]).map(k=>warningLabels[k])
}
function plainBuffer(term){
 const b=term.buffer.active,lines=[]
 for(let y=0;y<b.length;y++){
   const row=b.getLine(y)
   if(y&&!row.isWrapped)lines.push('\n')
   lines.push(row.translateToString(!b.getLine(y+1)?.isWrapped))
 }
 return lines.join('').replace(/\n+$/,'')
}
function rtfEscape(value){
 return value.replace(/[\\{}]|[^\x20-\x7e]/g,ch=>{
   if(ch==='\\'||ch==='{'||ch==='}')return '\\'+ch
   const code=ch.charCodeAt(0)
   return '\\u'+(code>32767?code-65536:code)+'?'
 })
}
function richBuffer(term,selection){
 const b=term.buffer.active,theme=term.options.theme,colors=new Map(),runs=[]
 const range=selection?term.getSelectionPosition():null
 if(selection&&!range)return ''
 const palette=['#2e3436','#cc0000','#4e9a06','#c4a000','#3465a4','#75507b','#06989a','#d3d7cf','#555753','#ef2929','#8ae234','#fce94f','#729fcf','#ad7fa8','#34e2e2','#eeeeec']
 const names=['black','red','green','yellow','blue','magenta','cyan','white','brightBlack','brightRed','brightGreen','brightYellow','brightBlue','brightMagenta','brightCyan','brightWhite']
 function rgb(i){
   if(i<16)return parseInt((theme[names[i]]||palette[i]).slice(1),16)
   if(i>=232)return (8+(i-232)*10)*65793
   const v=[0,95,135,175,215,255],j=i-16
   return v[Math.floor(j/36)]*65536+v[Math.floor(j/6)%6]*256+v[j%6]
 }
 function index(c){
   if(!colors.has(c))colors.set(c,colors.size+1)
   return colors.get(c)
 }
 const fg=parseInt(theme.foreground.slice(1),16),bg=parseInt(theme.background.slice(1),16)
 let style=''
 const start=range?.start.y??0,last=range?.end.y??b.length-1
 for(let y=start;y<=last;y++){
   const line=b.getLine(y)
   if(!line)break
   if(y>start&&!line.isWrapped)runs.push('\\line\n')
   const end=range&&y===last?range.end.x:line.length
   const from=range&&y===start?range.start.x:0
   let limit=end
   if(!b.getLine(y+1)?.isWrapped)while(limit>from&&!line.getCell(limit-1)?.getChars())limit--
   let chunk=''
   for(let x=from;x<limit;x++){
     const c=line.getCell(x)
     if(!c||!c.getWidth())continue
     let f=c.isFgDefault()?fg:c.isFgPalette()?rgb(c.getFgColor()):c.getFgColor()
     let g=c.isBgDefault()?bg:c.isBgPalette()?rgb(c.getBgColor()):c.getBgColor()
     if(c.isInverse())[f,g]=[g,f]
     const next='\\cf'+index(f)+'\\highlight'+index(g)+'\\b'+Number(!!c.isBold())+'\\i'+Number(!!c.isItalic())+'\\ul'+Number(!!c.isUnderline())+' '
     if(style!==next){runs.push(rtfEscape(chunk),next);style=next;chunk=''}
     chunk+=c.getChars()||' '
   }
   runs.push(rtfEscape(chunk))
 }
 const table=Array.from(colors.keys(),n=>'\\red'+(n>>16&255)+'\\green'+(n>>8&255)+'\\blue'+(n&255)+';').join('')
 const font=term.options.fontFamily.split(',')[0].replace(/["';]/g,'')
 return '{\\rtf1\\ansi\\uc1{\\fonttbl{\\f0\\fmodern '+rtfEscape(font)+';}}{\\colortbl;'+table+'}\\f0\\fs'+Math.round(term.options.fontSize*1.5)+' '+runs.join('')+'}'
}
if(typeof module!=='undefined')module.exports={pasteWarnings,rtfEscape,plainBuffer,richBuffer}
