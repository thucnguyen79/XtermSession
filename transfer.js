const fs=require('node:fs/promises'),sync=require('node:fs')
const os=require('node:os'),path=require('node:path')
const staged=new Map()
function forget(file){
 const dir=staged.get(file)
 if(!dir)return
 try{
   sync.rmSync(file,{force:true})
   sync.rmdirSync(dir)
   staged.delete(file)
 }catch{}
}
function cleanupStaged(){for(const file of staged.keys())forget(file)}
async function stageFile(session,remote){
 const name=path.posix.basename(remote)
 if(!name||/[<>:"\\|?*\x00-\x1f]|[. ]$/.test(name)||/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(name))
   throw Error('Tên tệp không tương thích Windows. Dùng nút tải xuống để đổi tên.')
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'xt-drag-'))
 const file=path.join(dir,name)
 staged.set(file,dir)
 try{await session.file('get',remote,file)}
 catch(e){forget(file);throw e}
 setTimeout(()=>forget(file),30*60*1000).unref()
 return file
}
async function uploadFiles(session,dir,files,confirm){
 if(!session||!Array.isArray(files)||!files.length)throw Error('Chưa chọn tệp')
 for(const f of files){
   if(!path.isAbsolute(f)||!(await fs.stat(f)).isFile())throw Error('Chỉ kéo thả tệp, chưa hỗ trợ thư mục.')
 }
 const names=files.map(f=>path.basename(f))
 if(new Set(names).size!==names.length)throw Error('Có nhiều tệp trùng tên.')
 if(!await confirm(names))return 0
 for(let i=0;i<files.length;i++)await session.file('put',path.posix.join(dir,names[i]),files[i])
 return files.length
}
module.exports={stageFile,uploadFiles,cleanupStaged}
