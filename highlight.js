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
function compileHighlights(rules){
 return new RegExp(Object.entries(rules).map(([kind,re])=>'(?<'+kind+'>'+re.source+')').join('|'),'gi')
}
const highlightPatterns={log:compileHighlights(logRules),all:compileHighlights({...shellRules,...logRules})}
function* terminalTokens(text,mode){
 const pattern=highlightPatterns[mode]
 if(!pattern)return
 for(const match of text.matchAll(pattern)){
   const kind=Object.keys(match.groups).find(k=>match.groups[k]!=null)
   const value=match[0]
   if(kind==='ip'&&value.includes(':')){
     const compressed=value.includes('::')
     const count=value.split(':').filter(Boolean).length
     if(compressed?(count>=8||value.includes(':::')||value.split('::').length>2):count!==8)continue
   }
   yield {start:match.index,end:match.index+value.length,kind}
 }
}
if(typeof module!=='undefined')module.exports={terminalTokens}
