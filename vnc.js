import RFB from './node_modules/@novnc/novnc/core/rfb.js'
const channel={binaryType:'arraybuffer',protocol:'',readyState:0,onopen:null,onmessage:null,onclose:null,onerror:null,
 send:bytes=>bridge.send('send',bytes.slice()),close:()=>bridge.send('end')}
window.addEventListener('pointerdown',()=>bridge.send('focus'),true)
bridge.listen((kind,data)=>{
 if(kind==='channel'){channel.readyState=1;channel.onopen()}
 if(kind==='data')channel.onmessage({data:data.buffer})
 if(kind!=='init')return
 try{
   const rfb=new RFB(document.body,channel,{credentials:data})
   rfb.scaleViewport=true
   rfb.addEventListener('connect',()=>bridge.send('ready'))
   rfb.addEventListener('securityfailure',e=>bridge.send('end',e.detail.reason||'Xác thực VNC thất bại'))
   rfb.addEventListener('credentialsrequired',()=>bridge.send('end','Thiếu thông tin đăng nhập VNC'))
   rfb.addEventListener('disconnect',()=>bridge.send('end'))
   bridge.send('start')
 }catch(e){bridge.send('end',e.message)}
})
bridge.send('loaded')
