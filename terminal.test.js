const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {pasteWarnings,rtfEscape}=require('./terminal-text')
const {parseMetrics}=require('./metrics')
const {ztransfer}=require('./ztransfer')
const {terminalTokens,compileRule,scanLines,defaultRules}=require('./highlight')
test('Highlight editor priority, literals, case, regex groups and modes',()=>{
 const rule={name:'literal',pattern:'a+b, OK\nX.Y',enabled:true,sensitive:true,regex:false}
 const rules=[rule,...defaultRules()]
 const match=(text,mode='all')=>scanLines([text],rules,mode)[0].map(m=>[text.slice(m.start,m.end),m.index])
 assert.deepEqual(match('a+b A+B X.Y XAY OK'),[['a+b',0],['X.Y',0],['OK',0]])
 assert.notEqual(match('OK','log')[0][1],0)
 rule.enabled=false
 assert.notEqual(match('OK')[0][1],0)
 Object.assign(rule,{enabled:true,regex:true,pattern:'(ab)\\1|(?=empty)'})
 assert.deepEqual(match('abab empty'),[['abab',0]])
 assert.throws(()=>compileRule({...rule,pattern:'['}))
})
test('Shell, networking and SSH status highlights',()=>{
 const scan=(s,mode='all')=>Array.from(terminalTokens(s,mode),m=>[s.slice(m.start,m.end),m.kind])
 assert.deepEqual(scan('if echo $IP && true; then $(hostname) fi'),[
   ['if','keyword'],['echo','command'],['$IP','variable'],['&&','command'],['true','good'],
   ['then','keyword'],['$(hostname)','sub'],['fi','keyword']])
 assert.deepEqual(scan('root@192.0.2.3: Permission denied (publickey).'),[['192.0.2.3','ip'],['Permission denied','bad']])
 assert.deepEqual(scan('ip=192.0.2.4/24 00:aa:11:BB:22:CC fe80::22:3/64 ::1 UP UNKNOWN'),[
   ['192.0.2.4','ip'],['00:aa:11:BB:22:CC','mac'],['fe80::22:3','ip'],['::1','ip'],['UP','good'],['UNKNOWN','warn']])
 assert.deepEqual(scan('10:23:45 300.0.1.1 startup setup'),[])
 assert.deepEqual(scan('ssh 192.0.2.1 ERROR','log'),[['ERROR','bad']])
 assert.deepEqual(scan('ssh ERROR','off'),[])
})
test('paste checks: six configurable warnings and harmless Unicode',()=>{
 for(const value of ['one\r\ntwo','abc\n','a\u202e','pаy','example | bash','cat >> ~/.bashrc','tar xf demo -C /etc','http://example.org','https://bit.ly/demo']){
   assert(pasteWarnings(value).length,value)
 }
 assert.deepEqual(pasteWarnings('Xin chào Việt Nam'),[])
 assert.deepEqual(pasteWarnings('x\n',{lines:false}),[])
 assert(pasteWarnings('x\n| sh',{lines:false}).length)
})
test('RTF escapes font and syntax characters as well as Unicode',()=>{
 assert.equal(rtfEscape('a{b}\\đ'),'a\\{b\\}\\\\\\u273?')
})
test('Linux SSH metrics',()=>{
 const m=parseMetrics('host\nuser\n2\ncpu  11 0 7 70 12 0 0 0\n2048\n1536\n65535\n300 400\n/ 23%\n')
 assert.equal(m.cpu,100);assert.equal(m.idle,82);assert.equal(m.rx,300)
 assert.equal(m.free,1536*1024);assert.deepEqual(m.disks,['/ 23%'])
 assert.throws(()=>parseMetrics('not supported'))
})
test('ZMODEM binary transfer over two linked transports',{timeout:5000},async t=>{
 const Z=require('zmodem.js')
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'xt-ztest-'))
 const source=path.join(dir,'sent.bin'),dest=path.join(dir,'saved.bin')
 const bytes=Buffer.from(Array.from({length:35000},(_,i)=>i%256))
 fs.writeFileSync(source,bytes)
 t.after(()=>{for(const f of [source,dest])fs.rmSync(f,{force:true});fs.rmdirSync(dir)})
 const done=Promise.withResolvers(),sent=Promise.withResolvers(),saved=Promise.withResolvers()
 const common={output(){},notify(msg){if(msg.startsWith('Đã lưu'))saved.resolve()}}
 const tx=ztransfer({...common,role:'send',source,write:b=>setImmediate(()=>rx.consume(b)),finish:msg=>sent.resolve(msg)})
 const rx=ztransfer({...common,role:'receive',chooseTarget:async name=>name==='sent.bin'?dest:null,
   write:b=>setImmediate(()=>tx.consume(b)),finish:msg=>done.resolve(msg)})
 t.after(()=>{rx.abort();tx.abort()})
 rx.consume(Buffer.from(Z.Header.build('ZRQINIT').to_hex()))
 assert.match(await sent.promise,/kết thúc gửi/)
 assert.match(await done.promise,/Đã nhận 1 tệp/)
 await saved.promise
 assert.deepEqual(fs.readFileSync(dest),bytes)
})
