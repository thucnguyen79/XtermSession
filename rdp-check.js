const {app,BrowserWindow}=require('electron')
const {transport}=require(process.argv.includes('--built-app')?'./dist/XtermSession/resources/app/transports':'./transports')
const server=require('net').createServer(s=>{s.on('error',()=>{});s.once('data',d=>{
 console.log('RDP handshake',d[0],d[1])
 app.exit(d[0]===3?0:1)
})})
app.whenReady().then(()=>{
 const w=new BrowserWindow({show:false})
 const t=transport((k,d)=>{console.log(k,d);if(k==='exit')app.exit(1)},w.getNativeWindowHandle().readBigUInt64LE().toString())
 server.listen(0,'127.0.0.1',()=>t.start({type:'RDP',host:'127.0.0.1',port:server.address().port,rect:{visible:true,x:0,y:0,w:800,h:500}}))
 setTimeout(()=>{t.end('timeout');app.exit(1)},7000)
})
