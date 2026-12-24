const {randomUUID}=require('node:crypto')
const windows=new Map(),offers=new Map()
let drag
function send(owner,action,data){
 if(!owner.wc.isDestroyed())owner.wc.send('event',null,'tabs',{action,...data})
}
function register(owner){
 const {win,wc}=owner
 windows.set(win.id,owner)
 owner.locks=0
 owner.ready=false
 win.on('close',event=>{if(owner.locks)event.preventDefault()})
 function cancel(){
   owner.ready=false
   for(const o of offers.values())if(o.target===owner||o.source===owner)o.fail()
 }
 wc.on('render-process-gone',cancel)
 win.once('closed',()=>{
   cancel();windows.delete(win.id)
   if(drag?.owner===owner)drag=null
 })
}
function thaw(route){
 if(!route)return
 clearTimeout(route.timeout)
 const events=route.events||[]
 route.events=null
 for(const [kind,data] of events)route.send(kind,data)
}
function transfer(source,id,data,to,before,create){
 const session=source.sessions.get(id),route=session?.route
 if(data.id!==id||(!data.inactive&&!route?.events)||to===source.win.id)throw Error('Không thể chuyển tab')
 const child=to==null?create({empty:true}):null
 const target=windows.get(child?.id??to)
 if(!target||(!child&&!target.ready)||target.sessions.has(id))throw Error('Cửa sổ đích không còn sẵn sàng')
 if(route)clearTimeout(route.timeout)
 const token=randomUUID()
 source.locks++;target.locks++
 return new Promise(resolve=>{
   const timer=setTimeout(fail,15000)
   function finish(){
     clearTimeout(timer);offers.delete(token)
     source.locks--;target.locks--
     thaw(route)
   }
   function fail(){
     if(!offers.has(token))return
     finish()
     if(child&&!child.isDestroyed()&&!target.sessions.size)child.destroy()
     resolve(false)
   }
   function deliver(){send(target,'receive',{token,data,before})}
   async function claim(rect){
     if(!offers.has(token)||source.sessions.get(id)!==session)throw Error('Phiên không còn khả dụng')
     if(session){
       if(route.type==='RDP')await session.reparent({...rect,parent:target.win.getNativeWindowHandle().readBigUInt64LE().toString()})
       if(!offers.has(token))throw Error('Đã hết thời gian chuyển tab')
       route.vnc?.move(target.win)
       source.sessions.delete(id)
       target.sessions.set(id,session)
       route.owner=target
     }
     finish()
     if(target.win.isMinimized())target.win.restore()
     target.win.show()
     resolve(true)
   }
   offers.set(token,{source,target,deliver,fail,claim})
   if(target.ready)deliver()
 })
}
function tabAction(owner,op,id,args,create){
 const others=()=>[...windows.values()].filter(w=>w!==owner&&w.ready)
 const s=owner.sessions.get(id)
 switch(op){
   case 'tabsReady':
     owner.ready=true
     for(const o of offers.values())if(o.target===owner)o.deliver()
     return owner.win.id
   case 'windows':{
     const main=windows.keys().next().value
     return {main,self:owner.win.id,others:others().map(w=>({id:w.win.id,title:w.wc.getTitle()}))}
   }
   case 'gather':
     for(const w of others())send(w,'move',{target:owner.win.id})
     return
   case 'tabNotice':{
     const target=windows.get(id)
     if(target)send(target,'notice',{message:args[0]})
     return
   }
   case 'beginDrag':drag={owner,id,token:args[0],expires:Date.now()+120000};return
   case 'dropTab':{
     if(!drag||drag.token!==id||drag.expires<Date.now())return
     send(drag.owner,'move',{target:owner.win.id,id:drag.id,before:args[0]})
     drag=null
     return
   }
   case 'closeEmpty':
     if(!owner.sessions.size&&!owner.locks&&windows.size>1)owner.win.close()
     return
   case 'freeze':
     if(!s||s.route.events)throw Error('Phiên không sẵn sàng')
     s.route.events=[]
     s.route.timeout=setTimeout(()=>thaw(s.route),15000)
     return
   case 'thaw':return thaw(s?.route)
   case 'detach':return transfer(owner,id,...args,create)
   case 'claim':case 'rejectTab':{
     const offer=offers.get(id)
     if(!offer||offer.target!==owner)throw Error('Yêu cầu chuyển tab đã hết hạn')
     return op==='claim'?offer.claim(args[0]):offer.fail()
   }
 }
}
module.exports={register,tabAction}
