const test=require('node:test'), assert=require('node:assert/strict')
const {Server,utils}=require('ssh2'),{once}=require('node:events')
const {session}=require('./backend')
test('SSH shell and SFTP on loopback',{timeout:9000},async t=>{
 let shellCount=0
 const server=new Server({hostKeys:[utils.generateKeyPairSync('ed25519').private]},client=>{
   client.on('authentication',ctx=>ctx.method==='password'&&ctx.password==='example'?ctx.accept():ctx.reject())
   client.on('session',accept=>{
     const channel=accept()
     channel.on('pty',ok=>ok())
     channel.on('shell',(ok,reject)=>{
       if(++shellCount>1)return reject()
       const sh=ok()
       sh.on('data',d=>sh.write(d))
     })
     channel.on('sftp',ok=>{
       const s=ok()
       s.on('REALPATH',id=>s.name(id,[{filename:'/demo',longname:'/demo',attrs:{}}]))
       s.on('OPENDIR',id=>s.handle(id,Buffer.from('dir')))
       let sent=false
       s.on('READDIR',id=>{
         if(sent)return s.status(id,1)
         sent=true
         s.name(id,[{filename:'log',longname:'log',attrs:{mode:0o100644,size:5}}])
       })
       s.on('CLOSE',id=>s.status(id,0))
     })
   })
 })
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 let conn
 t.after(()=>{conn?.end();server.close()})
 const {promise,resolve,reject}=Promise.withResolvers()
 let echo=false,files=false
 conn=session((event,d)=>{
   if(event==='exit')return reject(Error(d))
   if(event==='ready')conn.write('hello')
   if(event==='data')echo=Buffer.from(d).toString()==='hello'
   if(event==='files')files=d==='/demo'
   if(echo&&files)resolve()
 },async(host,p,hash)=>host==='127.0.0.1'&&hash.length===43)
 const fs=require('node:fs'),path=require('node:path')
 const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'xt-login-'))
 const file=path.join(dir,'vault.json')
 const vault=require('./vault').createVault(file)
 t.after(()=>{vault.lock();fs.rmSync(file,{force:true});fs.rmdirSync(dir)})
 await vault.action('create',{next:'test-master-password'})
 const {entries}=await vault.action('save',{name:'loopback',user:'tester',secret:'example'})
 vault.lock()
 await vault.action('unlock',{password:'test-master-password'})
 await conn.start(vault.resolve({type:'SSH',host:'127.0.0.1',credential:entries[0].id,port:server.address().port}))
 await promise
 assert.deepEqual(await conn.file('list','/demo'),[{name:'log',dir:false,size:5}])
 conn.end()
 const standalone=session(()=>{},()=>true)
 t.after(()=>standalone.end())
 await standalone.start(vault.resolve({type:'SFTP',host:'127.0.0.1',credential:entries[0].id,port:server.address().port}))
 assert.equal((await standalone.file('list','/demo'))[0].name,'log')
 assert.equal(shellCount,1)
})

