const {fork}=require('node:child_process')
const node=require.resolve('node-win-x64/bin/node.exe')
function sshSession(send,verify){
 const child=fork(__filename,[],{execPath:node,execArgv:[],windowsHide:true,serialization:'advanced',stdio:['ignore','ignore','ignore','ipc']})
 const pending=new Map()
 let seq=0,done=false
 function end(message=''){
   if(done)return
   done=true
   for(const p of pending.values())p.reject(Error(message||'SSH đã đóng'))
   pending.clear()
   if(child.connected)child.disconnect()
   send('exit',message)
 }
 function post(data){
   if(!done&&child.connected)child.send(data,e=>{if(e)end(e.message)})
 }
 child.on('error',e=>end(e.message)).on('exit',()=>end('SSH đã đóng'))
 child.on('message',async msg=>{
   if(done)return
   if(msg.op==='verify'){
     try{post({op:'verified',ok:await verify(...msg.args)})}catch{post({op:'verified',ok:false})}
   }else if(msg.op==='result'){
     const p=pending.get(msg.id)
     pending.delete(msg.id)
     if(msg.error)p?.reject(Error(msg.error))
     else p?.resolve(msg.data)
   }else if(msg.kind==='exit')end(msg.data)
   else send(msg.kind,msg.data)
 })
 return {end,start:cfg=>post({op:'start',args:[cfg]}),write:data=>post({op:'write',args:[data]}),
   resize:(...args)=>post({op:'resize',args}),
   file:(...args)=>new Promise((resolve,reject)=>{
     if(done)return reject(Error('SSH đã đóng'))
     pending.set(++seq,{resolve,reject})
     post({id:seq,op:'file',args})
   })}
}
if(require.main===module){
 const {session}=require('./backend')
 function post(data){if(process.connected)process.send(data,()=>{})}
 let answer
 const conn=session((kind,data)=>post({kind,data}),(...args)=>new Promise(resolve=>{
   answer=resolve
   post({op:'verify',args})
 }))
 process.once('disconnect',()=>{conn.end();process.exit(0)})
 process.on('message',async({op,id,args,ok})=>{
   if(op==='verified')return answer?.(ok)
   try{
     const data=await conn[op](...args)
     if(op==='file')post({op:'result',id,data})
   }catch(e){
     if(op==='file')post({op:'result',id,error:e.message})
     else conn.end(e.message)
   }
 })
}
module.exports={sshSession}
