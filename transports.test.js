const test=require('node:test'),assert=require('node:assert/strict')
const {transport}=require('./transports')
const {SerialPortMock}=require('serialport')
const net=require('node:net'),tls=require('node:tls'),fs=require('node:fs'),path=require('node:path')
const {execFileSync}=require('node:child_process')
const {once}=require('node:events')
const host='127.0.0.1'
test('Serial COM mock 115200 8N1 echo',{timeout:3000},async t=>{
 SerialPortMock.binding.createPort('COM41',{echo:true})
 const {promise,resolve,reject}=Promise.withResolvers()
 const c=transport((kind,d)=>{
   if(kind==='ready')c.write('COM echo')
   if(kind==='data')resolve(Buffer.from(d).toString())
   if(kind==='exit')reject(Error(d))
 },null,SerialPortMock)
 t.after(()=>c.end())
 await c.start({type:'Serial',host:'COM41',baud:115200,bits:8,stop:1,parity:'none',flow:'none'})
 assert.equal(await promise,'COM echo')
})
test('Telnet IAC negotiation, terminal input and output',{timeout:3500},async t=>{
 let received=Buffer.alloc(0)
 const server=net.createServer(s=>{
   s.write(Buffer.from([255,251,1,255,253,31]))
   s.on('data',d=>{
     received=Buffer.concat([received,d])
     if(received.includes('hello\r\n'))s.write('welcome')
   })
 })
 server.listen(0,host);await once(server,'listening')
 const {promise,resolve,reject}=Promise.withResolvers()
 const c=transport((kind,d)=>{
   if(kind==='data'&&Buffer.from(d).toString()==='welcome')resolve()
   if(kind==='exit')reject(Error(d))
   if(kind==='ready')setTimeout(()=>c.write('hello\r'),70)
 })
 t.after(()=>{c.end();server.close()})
 await c.start({type:'Telnet',host,port:server.address().port})
 await promise
 assert(received.includes(Buffer.from([255,253,1,255,251,31])))
})
const openssl='C:\\Program Files\\Git\\usr\\bin\\openssl.exe'
for(const mode of ['plain','explicit','implicit']){
 test('FTP list, download and upload · '+mode,{timeout:10000,skip:mode!=='plain'&&!fs.existsSync(openssl)},async t=>{
   const dir=fs.mkdtempSync(path.join(require('os').tmpdir(),'xtftp-'))
   const file=path.join(dir,'data'),key=path.join(dir,'key'),cert=path.join(dir,'cert')
   t.after(()=>{for(const p of [file,key,cert])fs.rmSync(p,{force:true});fs.rmdirSync(dir)})
   let options,uploaded=''
   if(mode!=='plain'){
     execFileSync(openssl,['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-keyout',key,'-out',cert,
       '-subj','/CN=localhost','-addext','subjectAltName=IP:127.0.0.1'],{stdio:'pipe'})
     options={key:fs.readFileSync(key),cert:fs.readFileSync(cert)}
     const roots=tls.getCACertificates()
     tls.setDefaultCACertificates([options.cert.toString()])
     t.after(()=>tls.setDefaultCACertificates(roots))
   }
   let dataServer,data
   function commands(s){
     const respond=line=>s.write(line+'\r\n')
     s.on('error',()=>{})
     s.on('data',async buf=>{
       const cmd=buf.toString().trim().split(' ')[0]
       if(cmd==='AUTH'){
         s.removeAllListeners('data')
         respond('234 Ready')
         commands(new tls.TLSSocket(s,{isServer:true,secureContext:tls.createSecureContext(options)}))
       }else if(cmd==='USER')respond('331 Password')
       else if(cmd==='PASS')respond('230 OK')
       else if(cmd==='PWD')respond('257 "/"')
       else if(cmd==='EPSV'){
         const accept=socket=>{socket.on('error',()=>{});data.resolve(socket)}
         data=Promise.withResolvers()
         dataServer=options?tls.createServer(options,accept):net.createServer(accept)
         dataServer.listen(0,host);await once(dataServer,'listening')
         respond('229 Entering Extended Passive Mode (|||'+dataServer.address().port+'|)')
       }else if(['LIST','RETR','STOR'].includes(cmd)){
         respond('150 Opening data')
         const channel=await data.promise
         dataServer.close()
         if(cmd==='STOR'){
           channel.on('data',d=>uploaded+=d)
           await once(channel,'end')
         }else channel.end(cmd==='RETR'?'hello':'-rw-r--r-- 1 user group 5 Jan 01 2025 hello.txt\r\n')
         respond('226 Complete')
       }else if(cmd==='QUIT')s.end()
       else respond('200 OK')
     })
   }
   const accept=s=>{commands(s);s.write('220 Ready\r\n')}
   const server=mode==='implicit'?tls.createServer(options,accept):net.createServer(accept)
   server.listen(0,host);await once(server,'listening')
   let dirName,failure
   const c=transport((kind,d)=>{if(kind==='files')dirName=d;if(kind==='exit')failure=d})
   t.after(()=>{c.end();server.close();dataServer?.close()})
   await c.start({type:options?'FTPS':'FTP',tls:mode,host,port:server.address().port,user:'demo',password:'pass'})
   assert.equal(dirName,'/',failure)
   assert.equal((await c.file('list','/'))[0].name,'hello.txt')
   await c.file('get','/hello.txt',file)
   assert.equal(fs.readFileSync(file,'utf8'),'hello')
   await c.file('put','/copy.txt',file)
   assert.equal(uploaded,'hello')
 })
}
