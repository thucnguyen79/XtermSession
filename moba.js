const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const {config}=require('./config')

function localKey(ref,home){
 if(!ref)return {}
 const parts=ref.split(/[\\/]/)
 const name=parts[2]
 // Never open a path named by a bookmark. Only match existing local files.
 if(parts.length!==3||!/^_ProfileDir_$/i.test(parts[0])||!/^(\.ssh|Downloads)$/i.test(parts[1])||
    !name||/[. ]$|[<>:"|?*\x00-\x1f]/.test(name)||/\.pub$/i.test(name)||
    !(/\.pem$/i.test(name)||/^id_[\w.-]+$/i.test(name)))return {needsKey:true}
 const base=path.join(home,parts[1]),key=path.join(base,name)
 try{
   if(!fs.lstatSync(base).isSymbolicLink()&&fs.lstatSync(key).isFile())return {key}
 }catch{}
 return {needsKey:true}
}
function parseMoba(buffer,home=os.homedir()){
 const encoding=buffer[0]===255&&buffer[1]===254?'utf-16le':'utf-8'
 let text
 try{text=new TextDecoder(encoding,{fatal:true}).decode(buffer)}
 catch{text=new TextDecoder('windows-1252').decode(buffer)}
 const groups=new Set(),profiles=[],skipped=[]
 let group='',enabled=false,sections=0
 const lines=text.split(/\r\n|\r|\n/)
 for(const [i,line] of lines.entries()){
   if(/^\s*\[.*\]\s*$/.test(line)){
     enabled=/^\[Bookmarks(?:_\d+)?\]$/i.test(line.trim())
     if(enabled)sections++
     group=''
     continue
   }
   if(!enabled||!line.trim()||/^\s*[;#]/.test(line))continue
   const pos=line.indexOf('=')
   if(pos<1)continue
   const name=line.slice(0,pos).trim(),value=line.slice(pos+1).trim()
   if(/^subrep$/i.test(name)){
     group=value.replace(/^[\\/]+|[\\/]+$/g,'').trim()
     if(group)groups.add(group)
     continue
   }
   if(/^imgnum$/i.test(name))continue
   const match=/^#\d+#([^#]+)/.exec(value)
   const [type,host,port,user,...rest]=(match?.[1]||'').split('%')
   if(type!=='0'||!name||!host||/[\s\x00-\x1f]/.test(host)||!/^\d+$/.test(port)||+port<1||+port>65535||
      /[\x00-\x1f\x7f]/.test(name+(user||''))){
     skipped.push(i+1);continue
   }
   profiles.push({type:'SSH',name,group,host,port,user:user||'',tunnels:[],...localKey(rest[10],home)})
 }
 if(!sections||!profiles.length)throw Error('Không tìm thấy phiên SSH hợp lệ trong các mục Bookmarks của MobaXterm.')
 const sanitized=config({format:'xterm-session',version:1,groups:[...groups],profiles,prefs:{font:15,shell:'PowerShell',message:''}})
 sanitized.profiles.forEach((p,i)=>{
   const source=profiles[i]
   if(source.key)p.key=source.key
   if(source.needsKey)p.needsKey=true
 })
 return {format:'moba',profiles:sanitized.profiles,groups:sanitized.groups,skipped}
}
function readConfig(file){
 if(fs.statSync(file).size>10*1024*1024)throw Error('Tệp vượt quá 10 MiB')
 const buffer=fs.readFileSync(file)
 if(/\.mxtsessions$/i.test(file))return parseMoba(buffer)
 return config(JSON.parse(buffer.toString('utf8').replace(/^\uFEFF/,'')))
}
module.exports={parseMoba,readConfig}
