const {shells}=require('./backend')
function check(ok){
  if(!ok) throw Error('Cấu hình không hợp lệ hoặc không đúng phiên bản Xterm Session.')
}
function str(value,optional=false){
  check(typeof value==='string' && !/[\x00-\x1f\x7f]/.test(value) && (optional||value.trim()))
  return value
}
function port(value){
  check(/^\d+$/.test(value)&&+value>0&&+value<=65535)
  return String(value)
}
function config(data){
  check(data?.format==='xterm-session'&&data.version===1)
  check(Array.isArray(data.groups)&&Array.isArray(data.profiles))
  const groups=new Set(data.groups.map(g=>str(g).trim()))
  const profiles=data.profiles.map(x=>{
    check(['SSH','SFTP','RDP','VNC','Serial','Telnet','FTP','FTPS'].includes(x.type))
    const group=str(x.group??'',true).trim()
    if(group)groups.add(group)
    const base={type:x.type,name:str(x.name),host:str(x.host),group,tunnels:[]}
    if(x.type==='Serial'){
      check(/^COM[1-9]\d*$/i.test(x.host)&&Number.isInteger(+x.baud)&&+x.baud>0&&+x.baud<=4000000)
      check(['5','6','7','8'].includes(x.bits)&&['1','2'].includes(x.stop))
      check(['none','odd','even','mark','space'].includes(x.parity)&&['none','rtscts','xon'].includes(x.flow))
      return {...base,baud:String(x.baud),bits:x.bits,stop:x.stop,parity:x.parity,flow:x.flow}
    }
    base.port=port(x.port)
    base.user=str(x.user??'',true)
    if(x.type==='FTPS'){
      check(['implicit','explicit'].includes(x.tls))
      return {...base,tls:x.tls}
    }
    if(!['SFTP','SSH'].includes(x.type))return base
    check(Array.isArray(x.tunnels))
    const tunnels=x.tunnels.map(t=>({local:port(t.local),host:str(t.host),dest:port(t.dest)}))
    check(new Set(tunnels.map(t=>+t.local)).size===tunnels.length)
    const jump=str(x.jump??'',true)
    return {type:x.type,name:str(x.name),host:str(x.host),port:port(x.port),
      user:str(x.user??'',true),group,jump,jumpPort:jump?port(x.jumpPort):'22',
      jumpUser:jump?str(x.jumpUser):'',tunnels,rules:tunnels.map(t=>[t.local,t.host,t.dest].join(' ')).join('\n')}
  })
  const {shell,font,message}=data.prefs
  check(Object.hasOwn(shells,shell)&&Number.isInteger(font)&&font>=10&&font<=30)
  const prefs={shell,font,message:str(message,true)}
  for(const k of ['fg','bg','accent']){
    if(data.prefs[k]!==undefined){
      check(/^#[0-9a-f]{6}$/i.test(data.prefs[k]))
      prefs[k]=data.prefs[k]
    }
  }
  if(data.prefs.theme!==undefined){
    check(['midnight','graphite','light','ocean'].includes(data.prefs.theme))
    prefs.theme=data.prefs.theme
  }
  if(data.prefs.family!==undefined){
    check(/^[a-z0-9 ]{1,60}$/i.test(data.prefs.family))
    prefs.family=data.prefs.family
  }
  return {format:'xterm-session',version:1,groups:[...groups],profiles,prefs}
}
module.exports={config}
