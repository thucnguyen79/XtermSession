const {Client}=require('ssh2')
const {fork}=require('node:child_process'), fs=require('fs'), net=require('net')
const {createHash}=require('crypto')
const shells={
 PowerShell:['powershell.exe','-NoLogo'],
 CMD:['cmd.exe'],
 'Git Bash':['C:\\Program Files\\Git\\bin\\bash.exe','--login','-i'],
 WSL:['wsl.exe']
}
function call(obj,method,...args){
 return new Promise((resolve,reject)=>obj[method](...args,(err,data)=>err?reject(err):resolve(data)))
}
function port(p){
 if(!Number.isInteger(+p)||+p<1||+p>65535) throw Error('Cổng không hợp lệ')
 return +p
}
function session(send,verify){
 const cleanup=[], sockets=new Set()
 let closed=false, stream, local, sftp, ssh, cols=90,rows=28
 function end(msg=''){
   if(closed)return
   closed=true
   for(const s of sockets)s.destroy()
   for(const close of cleanup.reverse())try{close()}catch{}
   send('exit',String(msg))
 }
 function connect(host,p,username,password,key,sock){
   if(closed)throw Error('Đã đóng')
   const c=new Client()
   cleanup.push(()=>c.destroy())
   return new Promise((resolve,reject)=>{
     c.on('error',e=>{reject(e);end(e.message)})
      .on('close',()=>{reject(Error('SSH đã đóng'));end()})
      .once('ready',()=>{send('event','Xác thực SSH thành công · '+host+':'+p);resolve(c)})
     c.connect({host,port:port(p),username,sock,keepaliveInterval:15000,
       ...(key?{privateKey:fs.readFileSync(key),passphrase:password||undefined}:{password}),
       hostVerifier(raw,cb){
         const hash=createHash('sha256').update(raw).digest('base64').replace(/=+$/,'')
         Promise.resolve().then(()=>verify(host,p,hash)).then(ok=>{send('event',ok?'Đã xác minh khóa máy chủ':'Từ chối khóa máy chủ');cb(!closed&&ok)}).catch(()=>cb(false))
       }
     })
   })
 }
 async function start(cfg){
   try{
    if(Object.hasOwn(shells,cfg.type)){
      const [exe,...args]=shells[cfg.type]
      const child=fork(require.resolve('./shell-host'),[],{windowsHide:true,stdio:['ignore','ignore','ignore','ipc'],
        execPath:require.resolve('node-win-x64/bin/node.exe'),execArgv:[]})
      const post=(op,data)=>{if(child.connected)child.send({op,data},err=>{if(err)end(err.message)})}
      local={write:d=>post('write',d),resize:(w,h)=>post('resize',[w,h])}
      cleanup.push(()=>post('stop'))
      child.on('message',({kind,data})=>{if(!closed)kind==='exit'?end(data):send(kind,data)})
      child.on('error',e=>end(e.message)).on('exit',code=>end('Exit '+code))
      post('start',{exe,args,cols,rows})
      return
    }
    if(!['SSH','SFTP'].includes(cfg.type))throw Error('Loại phiên không hợp lệ')
    let sock
    if(cfg.jump){
      const gateway=await connect(cfg.jump,cfg.jumpPort,cfg.jumpUser,cfg.jumpPassword)
      sock=await call(gateway,'forwardOut','127.0.0.1',0,cfg.host,port(cfg.port))
      sock.on('error',e=>end(e.message))
    }
    const client=await connect(cfg.host,cfg.port,cfg.user,cfg.password,cfg.key,sock)
    ssh=client
    if(cfg.type==='SFTP'){
      sftp=await call(client,'sftp')
      sftp.on('error',e=>end(e.message)).on('close',()=>end())
      const dir=await call(sftp,'realpath','.')
      if(!closed){send('ready');send('files',dir)}
      return
    }
    stream=await call(client,'shell',{term:'xterm-256color',cols,rows})
    stream.on('data',d=>send('data',new Uint8Array(d))).on('error',e=>end(e.message)).on('close',()=>end())
    send('ready')
    if(closed)return
    for(const t of cfg.tunnels||[]){
      const dest=port(t.dest)
      const server=net.createServer(socket=>{
        sockets.add(socket)
        socket.on('error',()=>socket.destroy()).on('close',()=>sockets.delete(socket))
        client.forwardOut('127.0.0.1',socket.remotePort,t.host,dest,(err,ch)=>{
          if(err)return socket.destroy()
          if(socket.destroyed)return ch.destroy()
          ch.on('error',()=>socket.destroy()).on('close',()=>socket.destroy())
          socket.on('close',()=>ch.destroy())
          socket.pipe(ch).pipe(socket)
        })
      })
      cleanup.push(()=>server.close())
      server.on('error',e=>send('notice',e.message)).listen(port(t.local),'127.0.0.1',()=>send('notice','Tunnel 127.0.0.1:'+t.local+' → '+t.host+':'+dest))
    }
    try{
      sftp=await call(client,'sftp')
      sftp.on('error',e=>send('notice',e.message))
      send('files',await call(sftp,'realpath','.'))
    }catch(e){send('notice','SFTP · '+e.message)}
   }catch(e){end(e.message)}
 }
 return {start,end,write(d){if(!closed){local?.write(d);stream?.write(d)}},
 resize(c,r){cols=c;rows=r;if(!closed){local?.resize(c,r);stream?.setWindow(r,c,0,0)}},
 async file(op,path,arg){
   if(op==='metrics'&&ssh&&!closed)return require('./metrics').remoteMetrics(ssh)
   if(op==='interrupt'&&stream&&!closed){stream.signal('INT');return}
   if(!sftp||closed)throw Error('SFTP chưa sẵn sàng')
   switch(op){
    case 'mkdir':return call(sftp,'mkdir',path)
    case 'create':return call(sftp,'writeFile',path,Buffer.alloc(0),{flag:'wx'})
    case 'rename':return call(sftp,'rename',path,arg)
    case 'remove':return call(sftp,arg?'rmdir':'unlink',path)
    case 'list':return (await call(sftp,'readdir',path)).map(f=>({name:f.filename,dir:f.attrs.isDirectory(),size:f.attrs.size}))
    case 'read':{
      const stat=await call(sftp,'stat',path)
      if(stat.size>1048576)throw Error('Chỉ sửa file tối đa 1 MiB')
      const data=await call(sftp,'readFile',path)
      if(data.includes(0))throw Error('File nhị phân')
      return new TextDecoder('utf8',{fatal:true,ignoreBOM:true}).decode(data)
    }
    case 'write':return call(sftp,'writeFile',path,Buffer.from(arg))
    case 'get':return call(sftp,'fastGet',path,arg)
    case 'put':return call(sftp,'fastPut',arg,path)
   }
 }}
}
module.exports={session,shells}

