const Z=require('zmodem.js')
const fs=require('node:fs'),path=require('node:path')
const limit=64*1024*1024
// ZMODEM is armed per tab, only after the user chooses a direction.
function ztransfer({role,source,chooseTarget,output,write,finish,notify}){
 const pending=new Set()
 let session,done=false,timer,received=0
 function resetTimeout(){
   clearTimeout(timer)
   timer=setTimeout(()=>abort('Hết thời gian chờ ZMODEM'),120000).unref()
 }
 function end(note){
   if(done)return
   done=true;clearTimeout(timer);finish(note)
 }
 function abort(err){
   if(done)return
   const s=session
   end(String(err?.message||err||'Đã hủy ZMODEM'))
   try{s?.abort()}catch{}
 }
 async function upload(){
   const stat=await fs.promises.stat(source)
   if(!stat.isFile()||stat.size>limit)throw Error('Chỉ gửi tệp tối đa 64 MiB')
   const file=await session.send_offer({name:path.basename(source),size:stat.size,mtime:Math.floor(stat.mtimeMs/1000)})
   if(!file){notify('Máy chủ bỏ qua tệp');await session.close();return}
   for await(const chunk of fs.createReadStream(source,{highWaterMark:16384})){
     if(done)return
     resetTimeout()
     file.send([...chunk])
   }
   await file.end([])
   await session.close()
 }
 async function receive(offer){
   const {size,name}=offer.get_details()
   if(size>limit)throw Error('Tệp vượt quá 64 MiB')
   const dest=await chooseTarget(path.basename(name).replace(/[<>:"|?*\x00-\x1f]/g,'_'))
   if(done)return
   if(!dest)return offer.skip()
   const chunks=[]
   let length=0
   await offer.accept({on_input(bytes){
     length+=bytes.length
     if(length>limit)throw Error('Tệp vượt quá 64 MiB')
     chunks.push(Buffer.from(bytes))
   }})
   if(done)return
   if(size!=null&&length!==size)throw Error('Kích thước tệp nhận không khớp')
   await fs.promises.writeFile(dest,Buffer.concat(chunks))
   received++
   notify('Đã lưu '+path.basename(dest))
 }
 const sentry=new Z.Sentry({
   to_terminal:bytes=>{if(bytes.length&&!session)output(Uint8Array.from(bytes))},
   sender:bytes=>write(Buffer.from(bytes)),on_retract(){},
   on_detect(d){
     if(d.get_session_role()!==role){d.deny();return end('Sai chiều truyền ZMODEM')}
     session=d.confirm()
     notify('Đang truyền ZMODEM')
     session.on('session_end',async()=>{
       await Promise.all(pending)
       end(role==='send'?'Đã kết thúc gửi ZMODEM':'Đã nhận '+received+' tệp qua ZMODEM')
     })
     if(role==='send')upload().catch(abort)
     else{
       session.on('offer',o=>{
         const task=receive(o).catch(abort)
         pending.add(task)
         task.finally(()=>pending.delete(task))
       })
       session.start()
     }
   }
 })
 resetTimeout()
 return {abort,get active(){return !!session},consume(data){
   resetTimeout()
   try{for(let i=0;i<data.length;i+=16384)sentry.consume(data.subarray(i,i+16384))}
   catch(e){abort(e)}
 }}
}
module.exports={ztransfer}
