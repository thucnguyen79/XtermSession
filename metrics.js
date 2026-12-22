const os=require('node:os')
const command="LC_ALL=C; export LC_ALL; echo XT_METRICS_BEGIN; hostname; id -un; who | wc -l; head -1 /proc/stat; awk '/^MemTotal:|^MemAvailable:/{print $2}' /proc/meminfo; cut -d' ' -f1 /proc/uptime; awk 'NR>2&&$1!=\"lo:\"{r+=$2;t+=$10}END{printf \"%.0f %.0f\\n\",r,t}' /proc/net/dev; df -P -l -x tmpfs -x devtmpfs | awk 'NR>1&&($6==\"/\"||$1~/^\\/dev\\//||$1~/^rpool/){print $6,$5}' | head -10"
function parseMetrics(text){
 const [host,user,count,cpu,total,available,up,net,...disks]=text.split(/XT_METRICS_BEGIN\r?\n/).at(-1).trim().split(/\r?\n/)
 if(!cpu?.startsWith('cpu ')||!(+total>0&&+available>=0&&+up>=0)||!net)throw Error('Cần máy Linux có /proc và quyền mở kênh exec.')
 const fields=cpu.trim().split(/\s+/).slice(1,9).map(Number),[rx,tx]=net.split(' ').map(Number)
 return {host,user,count,cpu:fields.reduce((a,b)=>a+b,0),idle:fields[3]+fields[4],total:+total*1024,free:+available*1024,up:+up,rx,tx,disks}
}
function localMetrics(){
 const cpus=os.cpus()
 return {host:os.hostname(),user:os.userInfo().username,total:os.totalmem(),free:os.freemem(),up:os.uptime(),
   cpu:cpus.reduce((sum,c)=>sum+Object.values(c.times).reduce((a,b)=>a+b,0),0),idle:cpus.reduce((sum,c)=>sum+c.times.idle,0),disks:[]}
}
function remoteMetrics(client){
 return new Promise((resolve,reject)=>{
   let buf='',ch,done=false
   const finish=err=>{
     if(done)return
     done=true;clearTimeout(timer)
     if(err){ch?.close();reject(err);return}
     try{resolve(parseMetrics(buf))}catch(e){reject(e)}
   }
   const timer=setTimeout(()=>finish(Error('Máy chủ không trả lời')),7000)
   client.exec(command,(err,stream)=>{
     if(done){stream?.close();return}
     if(err)return finish(err)
     ch=stream
     stream.stderr.resume()
     stream.on('data',d=>{buf+=d;if(buf.length>16384)finish(Error('Phản hồi không hợp lệ'))})
     stream.on('error',finish).on('close',()=>finish())
   })
 })
}
module.exports={parseMetrics,localMetrics,remoteMetrics}
