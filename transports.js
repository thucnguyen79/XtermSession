const net=require('node:net')
const path=require('node:path')
const {spawn}=require('node:child_process')
const {createInterface}=require('node:readline')
const {Client}=require('basic-ftp')
const {SerialPort}=require('serialport')

// Keep IAC state across TCP fragments, including subnegotiation and escaped 0xff.
function telnet(socket,send){
 let state=0,cmd,sub=[],size=false,w=80,h=24,echo=false
 const reply=(...bytes)=>socket.write(Buffer.from(bytes))
 function resize(cols,rows){
   w=cols;h=rows
   if(size)reply(255,250,31,...[w>>8,w&255,h>>8,h&255].flatMap(b=>b===255?[255,255]:[b]),255,240)
 }
 socket.on('data',chunk=>{
   const out=[]
   for(const b of chunk){
     switch(state){
       case 0:if(b===255)state=1;else out.push(b);break
       case 1:
         state=0
         if(b===255)out.push(b)
         else if(b===250){sub=[];state=3}
         else if(b>=251&&b<=254){cmd=b;state=2}
         break
       case 2:
         state=0
         if(cmd===251){reply(255,[1,3].includes(b)?253:254,b);if(b===1)echo=false}
         if(cmd===252&&b===1)echo=true
         if(cmd===253){
           reply(255,[3,24,31].includes(b)?251:252,b)
           if(b===31){size=true;resize(w,h)}
         }
         if(cmd===254&&b===31)size=false
         break
       case 3:if(b===255)state=4;else if(sub.length<3)sub.push(b);break
       case 4:
         if(b===240){
           if(sub[0]===24&&sub[1]===1)reply(255,250,24,0,...Buffer.from('XTERM'),255,240)
           state=0
         }else state=3
     }
   }
   if(out.length)send('data',Uint8Array.from(out))
 })
 return {resize,write(data){
   const text=data.replace(/\r(?!\n)/g,'\r\n')
   if(echo)send('data',text)
   socket.write(text)
 }}
}
function transport(send,parent,Port=SerialPort){
 let stream,ftp,child,terminal,closed=false,queue=Promise.resolve(),last=''
 function end(msg=''){
   if(closed)return
   closed=true
   if(stream instanceof Port){if(stream.isOpen)stream.close()}
   else stream?.destroy()
   ftp?.close()
   if(child){child.stdin.end();setTimeout(()=>{if(child.exitCode===null)child.kill()},1500).unref()}
   send('exit',String(msg))
 }
 const error=e=>end(e.message)
 let acknowledge
 function reparent(rect){
   return new Promise((resolve,reject)=>{
     const timeout=setTimeout(()=>acknowledge(false),5000)
     acknowledge=ok=>{
       clearTimeout(timeout);acknowledge=null
       if(ok)resolve()
       else reject(Error('Không thể chuyển cửa sổ RDP'))
     }
     place({...rect,confirmParent:true})
   })
 }
 function place(rect){
   if(child&&!closed&&child.stdin.writable)child.stdin.write(JSON.stringify(rect)+'\n')
 }
 async function start(c){
   try{
     if(c.type==='Serial'){
       if(!/^COM[1-9]\d*$/i.test(c.host))throw Error('Cổng COM không hợp lệ')
       stream=new Port({path:c.host.toUpperCase(),baudRate:+c.baud,dataBits:+c.bits,
         stopBits:+c.stop,parity:c.parity,rtscts:c.flow==='rtscts',xon:c.flow==='xon',xoff:c.flow==='xon'})
       stream.on('open',()=>closed?stream.close():send('ready'))
     }else{
       const port=+c.port,host=c.host
       if(!Number.isInteger(port)||port<1||port>65535||!host||/[\r\n\0]/.test(host))throw Error('Địa chỉ không hợp lệ')
       if(c.type==='RDP'){
         for(let attempt=0;!child;attempt++){
           if(closed)return
           try{
             child=spawn(path.join(__dirname,'RdpHost.exe'),[],{windowsHide:true,stdio:['pipe','pipe','ignore']})
           }catch(e){
             if(e.code!=='UNKNOWN')throw e
             if(attempt>=3)throw Error('Không thể khởi động RdpHost.exe. Hãy kiểm tra chính sách Windows Application Control với quản trị viên. '+e.message)
             await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)))
           }
         }
         child.on('error',error)
         child.stdin.on('error',error)
         createInterface({input:child.stdout}).on('line',line=>{
           if(line==='MOVED'||line==='REJECTED')acknowledge?.(line==='MOVED')
           else if(line==='READY')send('ready')
           else if(line==='EMBEDDED')send('embedded')
           else last=line
         })
         child.on('close',()=>end(last||'RDP đã đóng'))
         place({...c.rect,parent,host,port,user:c.user||''})
         return
       }
       if(['FTP','FTPS'].includes(c.type)){
         if(/[\r\n\0]/.test(c.user+c.password))throw Error('Tài khoản không hợp lệ')
         ftp=new Client(20000)
         const secure=c.type==='FTPS'?(c.tls==='implicit'?'implicit':true):false
         await ftp.access({host,port,secure,user:c.user,password:c.password,
           secureOptions:{rejectUnauthorized:true,...(net.isIP(host)?{}:{servername:host})}})
         const dir=await ftp.pwd()
         if(!closed){send('ready');send('files',dir)}
         return
       }
       stream=net.createConnection({host,port})
       stream.once('connect',()=>send(c.type==='VNC'?'channel':'ready'))
       if(c.type==='Telnet')terminal=telnet(stream,send)
     }
     stream.on('error',error).on('close',()=>end())
     if(!terminal)stream.on('data',data=>send('data',new Uint8Array(data)))
   }catch(e){end(e.message)}
 }
 function file(op,remote,local){
   if(op==='break'&&stream instanceof Port)return new Promise((res,rej)=>{
     stream.set({brk:true},e=>e?rej(e):setTimeout(()=>stream.set({brk:false},e=>e?rej(e):res()),250))
   })
   if(op==='break'&&terminal){stream.write(Buffer.from([255,243]));return Promise.resolve()}
   const job=queue.then(async()=>{
     if(closed||!ftp||/[\r\n\0]/.test(remote))throw Error('Đường dẫn hoặc kết nối FTP không hợp lệ')
     if(op==='list')return (await ftp.list(remote)).map(f=>({name:f.name,dir:f.isDirectory,size:f.size}))
     if(op==='mkdir')await ftp.send('MKD '+remote)
     else if(op==='rename'&&!/[\r\n\0]/.test(local))await ftp.rename(remote,local)
     else if(op==='remove')await ftp.send((local?'RMD ':'DELE ')+remote)
     else if(op==='put')await ftp.uploadFrom(local,remote)
     else if(op==='get')await ftp.downloadTo(local,remote)
     else throw Error('Thao tác FTP không hỗ trợ')
   })
   queue=job.catch(e=>{if(ftp?.closed)end(e.message)})
   return job
 }
 return {start,end,place,reparent,file,resize:(w,h)=>terminal?.resize(w,h),
   write(d){if(closed)return;if(terminal)terminal.write(d);else stream?.write(d)}}
}
module.exports={transport,telnet,ports:async()=> (await SerialPort.list()).map(p=>p.path)}
