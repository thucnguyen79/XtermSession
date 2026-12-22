const terminalColors={
 dark:{bad:'#ff5858',warn:'#ffd34d',good:'#26efa2',info:'#68baff',ip:'#ff5bf4',mac:'#ffb442',keyword:'#d886ff',variable:'#ffea52',command:'#42dbff',path:'#59bafa',sub:'#ff7964'},
 light:{bad:'#bc202b',warn:'#965100',good:'#00734c',info:'#1556b3',ip:'#b00091',mac:'#9a4600',keyword:'#7820b5',variable:'#806000',command:'#006a86',path:'#1258a1',sub:'#b13615'}
}
const logRules={
 bad:/\b(?:permission denied|access denied|authentication failed|connection (?:refused|reset|closed|timed out)|no route to host|not found|command not found|no such file or directory|error|fatal|fail(?:ed|ure)?|critical|exception|panic|denied|timeout|down|inactive|disabled|stopped|offline|false|unreachable)\b/,
 warn:/\b(?:warn(?:ing)?|unknown|pending|unhealthy|degraded|retry(?:ing)?|delay|exited|deprecated)\b/,
 good:/\b(?:ok|success(?:ful(?:ly)?)?|passed|running|enabled|active|up|online|true|connected|ready|open|healthy)\b/,
 info:/\b(?:info|debug|trace|notice)\b/
}
const shellRules={
 mac:/\b(?:[\da-f]{2}[:-]){5}[\da-f]{2}\b(?!:[\da-f])/,
 ip:/\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b(?!\.\d)|(?<![\w:])(?:[\da-f]{0,4}:){2,7}[\da-f]{0,4}(?![\w:])/,
 sub:/\$\([^()\r\n]*\)/,
 variable:/\$(?:\{[^{}\r\n]+\}|[a-z_]\w*|[0-9@#?*!$-])/,
 keyword:/\b(?:if|then|elif|else|fi|for|while|until|do|done|in|case|esac|function|return|exit|break|continue|export|local|readonly|unset|foreach|try|catch|finally)\b/,
 command:/\b(?:echo|printf|grep|awk|sed|cat|tail|head|sort|cut|tr|ls|cd|pwd|sudo|ssh|ssh-keygen|scp|rsync|curl|wget|ping|systemctl|journalctl|qm|pct|bash|sh|docker|kubectl|write-host|get-content)\b|(?<!\S)--?[a-z][\w-]*|&&|\|{1,2}|>{1,2}|<{1,3}/,
 path:/(?<![\w/])(?:[a-z]:\\|(?:~|\.{1,2})?\/)[\w.+-]+(?:[\\/][\w.+-]+)*/
}
const ruleNames={mac:'Địa chỉ MAC',ip:'IPv4 và IPv6',sub:'Thay thế lệnh',variable:'Biến shell',keyword:'Từ khóa shell',command:'Lệnh và toán tử',path:'Đường dẫn',bad:'Lỗi',warn:'Cảnh báo',good:'Thành công',info:'Thông tin'}
function defaultRules(){
 return Object.entries({...shellRules,...logRules}).map(([kind,re])=>({
   kind,name:ruleNames[kind],pattern:re.source,regex:true,sensitive:false,enabled:true,log:kind in logRules,
   dark:terminalColors.dark[kind],light:terminalColors.light[kind]
 }))
}
function compileRule(rule){
 if(!rule.name.trim())throw Error('Nhập tên nhóm.')
 let pattern=rule.pattern
 if(!rule.regex){
   const words=pattern.split(/[,\n]/).map(s=>s.trim()).filter(Boolean).sort((a,b)=>b.length-a.length)
   pattern=words.map(w=>w.replace(/[.*+?^$()|[\]\\{}]/g,'\\$&')).join('|')
 }
 if(!pattern.trim())throw Error('Nhập từ khóa hoặc biểu thức.')
 return new RegExp(pattern,rule.sensitive?'gu':'giu')
}
function scanLines(lines,rules,mode){
 const active=[]
 rules.forEach((rule,index)=>{
   if(rule.enabled&&(mode==='all'||mode==='log'&&rule.log))
     active.push({index,pattern:compileRule(rule),checkIP:rule.regex&&rule.pattern===shellRules.ip.source})
 })
 let remaining=1200
 return lines.map(text=>{
   const result=[],occupied=new Uint8Array(text.length)
   for(const {index,pattern,checkIP} of active){
     if(!remaining)break
     for(const m of text.matchAll(pattern)){
       const value=m[0],start=m.index,end=start+value.length
       if(!value||occupied.subarray(start,end).includes(1))continue
       if(checkIP&&value.includes(':')){
         const compressed=value.includes('::'),count=value.split(':').filter(Boolean).length
         if(compressed?(count>=8||value.includes(':::')||value.split('::').length>2):count!==8)continue
       }
       occupied.fill(1,start,end)
       result.push({start,end,index})
       if(!--remaining)break
     }
   }
   return result.sort((a,b)=>a.start-b.start)
 })
}
function terminalTokens(text,mode){
 const rules=defaultRules()
 return scanLines([text],rules,mode)[0].map(m=>({...m,kind:rules[m.index].kind}))
}
if(typeof WorkerGlobalScope!=='undefined'){
 self.onmessage=({data})=>{
   self.postMessage({started:true})
   try{self.postMessage({matches:scanLines(data.lines,data.rules,data.mode)})}
   catch(e){self.postMessage({error:e.message})}
 }
}
if(typeof module!=='undefined')module.exports={terminalTokens,compileRule,scanLines,defaultRules}
