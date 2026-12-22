const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {createVault}=require('./vault'),{config}=require('./config')
const password='initial-demo-password'
function setup(t,delay){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'xterm-test-'))
 const file=path.join(dir,'vault.json')
 t.after(()=>{fs.rmSync(file,{force:true});fs.rmdirSync(dir)})
 return {file,...createVault(file,()=>{},delay)}
}
test('vault lifecycle, rotation, redaction, authenticated file',async t=>{
 const v=setup(t)
 await assert.rejects(v.action('create',{next:'brief'}))
 await v.action('create',{next:password})
 const secret='unique-ssh-secret'
 const info=await v.action('save',{name:'demo',user:'dev-user',secret})
 const id=info.entries[0].id
 assert(!JSON.stringify(info).includes(secret))
 const raw=fs.readFileSync(v.file,'utf8')
 for(const value of [password,secret,'dev-user'])assert(!raw.includes(value))
 const profile={type:'SSH',credential:id}
 assert.equal(v.resolve(profile).password,secret)
 await v.action('save',{id,name:'renamed',user:'tester',secret:''})
 await v.action('rotate',{password,next:'changed-password'})
 v.lock()
 assert.throws(()=>v.resolve(profile))
 await assert.rejects(v.action('unlock',{password}))
 const restarted=createVault(v.file)
 await restarted.action('unlock',{password:'changed-password'})
 assert.equal(restarted.resolve(profile).user,'tester')
 assert.equal(restarted.resolve(profile).password,secret)
 await restarted.action('remove',{id})
 assert.throws(()=>restarted.resolve(profile))
 restarted.lock()
 const obj=JSON.parse(raw)
 obj.tag=Buffer.alloc(16).toString('base64')
 fs.writeFileSync(v.file,JSON.stringify(obj))
 await assert.rejects(v.action('unlock',{password}))
 assert.equal(v.status().unlocked,false)
})
test('vault automatically locks',async t=>{
 const v=setup(t,20)
 await v.action('create',{next:password})
 await new Promise(resolve=>setTimeout(resolve,60))
 assert.equal(v.status().unlocked,false)
})
test('JSON allowlist, group and tunnel round trip',()=>{
 const x={type:'SSH',name:'dev',host:'example.test',port:'22',group:'Nhóm',credential:'omit',key:'omit',password:'omit',
 tunnels:[{local:8080,host:'localhost',dest:80,token:'omit'}]}
 const data={format:'xterm-session',version:1,profiles:[x],groups:['Empty'],macros:['omit'],prefs:{shell:'CMD',font:14,message:'hello'}}
 const clean=config(data)
 assert.deepEqual(config(clean),clean)
 assert(!JSON.stringify(clean).includes('omit'))
 assert.deepEqual(clean.groups,['Empty','Nhóm'])
 assert.equal(clean.profiles[0].rules,'8080 localhost 80')
 for(const port of [-1,0,65536,'a'])assert.throws(()=>config({...data,profiles:[{...x,port}]}))
 assert.throws(()=>config({...data,version:2}))
 assert.throws(()=>config({...data,prefs:{...data.prefs,shell:'unknown'}}))
})
