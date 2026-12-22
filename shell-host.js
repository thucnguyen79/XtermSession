const pty=require('node-pty')
let terminal,stopping=false
function send(kind,data){
 if(process.connected)process.send({kind,data},err=>{if(err)stop()})
}
function stop(){
 if(stopping)return
 stopping=true
 try{terminal?.kill()}catch{}
 setTimeout(()=>process.exit(0),3000).unref()
}
process.on('disconnect',stop)
process.on('message',({op,data})=>{
 try{
   if(op==='start'){
     const {exe,args,cols,rows}=data
     const env={...process.env}
     for(const k of Object.keys(env))if(['psmodulepath','electron_run_as_node','node_channel_fd'].includes(k.toLowerCase()))delete env[k]
     terminal=pty.spawn(exe,args,{cols,rows,cwd:require('node:os').homedir(),env,useConptyDll:true})
     terminal.onData(text=>{if(!stopping)send('data',text)})
     terminal.onExit(({exitCode})=>{
       send('exit','Exit '+exitCode)
       stopping=true
       if(process.connected)process.disconnect()
       setTimeout(()=>process.exit(0),1300)
     })
     send('ready')
   }else if(op==='stop')stop()
   else if(!stopping&&op==='write')terminal.write(data)
   else if(!stopping&&op==='resize')terminal.resize(...data)
 }catch(e){
   send('exit',e.message)
   stop()
 }
})
