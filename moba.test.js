const test=require('node:test'),assert=require('node:assert/strict')
const {parseMoba}=require('./moba')
test('Moba bookmarks, folders, nonstandard port and skipped non-SSH entries',()=>{
 const file='[Bookmarks]\r\nSubRep=\r\nImgNum=42\r\nRoot=#109#0%host.test%2244%user#ignore\r\n[Bookmarks_1]\r\nSubRep=Việt Nam\\Hà Nội\r\nTest=#109#0%host%22%admin%%%%%%%%%%%_ProfileDir_\\.ssh\\id_example.pub#ignore\r\nOther=#99#9%host%123%x\r\n[Passwords]\r\nSkip=#109#0%host%22%x'
 for(const encoded of [Buffer.from(file),Buffer.from('\uFEFF'+file,'utf16le')]){
   const data=parseMoba(encoded)
   assert.equal(data.profiles.length,2)
   assert.equal(data.profiles[0].port,'2244')
   assert.equal(data.profiles[1].user,'admin')
   assert.equal(data.profiles[1].group,'Việt Nam\\Hà Nội')
   assert.equal(data.profiles[1].needsKey,true)
   assert.deepEqual(data.skipped,[8])
   assert(!JSON.stringify(data).includes('ignore'))
 }
})
test('Reject unrelated files or invalid ports',()=>{
 assert.throws(()=>parseMoba(Buffer.from('[Other]\nX=#109#0%host%22%user')))
 assert.throws(()=>parseMoba(Buffer.from('[Bookmarks]\nX=#109#0%host%99999%user')))
})
