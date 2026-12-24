const {WebContentsView}=require('electron')
const path=require('node:path')
// Keep the decoder, authentication and framebuffer together as the view changes parents.
function startView(parent,item,cfg,send){
 const view=new WebContentsView({webPreferences:{sandbox:true,preload:path.join(__dirname,'vnc-preload.js')}})
 const wc=view.webContents
 let ended=false
 function move(target){
   view.setVisible(false)
   target.contentView.addChildView(view)
   parent=target
 }
 function place(rect){
   if(ended)return
   if(rect.visible)view.setBounds({x:rect.x,y:rect.y,width:rect.w,height:rect.h})
   view.setVisible(rect.visible)
 }
 move(parent)
 place(cfg.rect)
 const timeout=setTimeout(()=>item.end('Không thể khởi động trình xem VNC'),15000)
 wc.setWindowOpenHandler(()=>({action:'deny'}))
 wc.on('will-navigate',e=>e.preventDefault())
 wc.on('render-process-gone',()=>item.end('VNC đã đóng'))
 wc.ipc.on('rfb',(_,op,data)=>{
   if(ended)return
   if(op==='loaded')wc.send('vnc','init',{username:cfg.user||'',password:cfg.password||''})
   if(op==='start'){clearTimeout(timeout);cfg.password='';item.start(cfg)}
   if(op==='send')item.write(data)
   if(op==='ready')send('ready')
   if(op==='focus')send('focus')
   if(op==='end')item.end(data)
 })
 wc.loadFile('vnc.html').catch(e=>item.end(e.message))
 return {move,place,deliver:(kind,data)=>{if(!ended)wc.send('vnc',kind,data)},close(){
   ended=true
   clearTimeout(timeout)
   if(!parent.isDestroyed())parent.contentView.removeChildView(view)
   if(!wc.isDestroyed())wc.close()
 }}
}
module.exports={startView}
