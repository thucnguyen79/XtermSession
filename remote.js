const protocols={
 SSH:{icon:'square-terminal',port:22,description:'Terminal bảo mật'},
 RDP:{icon:'monitor',port:3389,description:'Windows Remote Desktop'},
 VNC:{icon:'monitor-play',port:5900,description:'Điều khiển màn hình'},
 Telnet:{icon:'terminal',port:23,description:'Terminal TCP'},
 Serial:{icon:'cable',description:'Cổng COM'},
 SFTP:{icon:'folder-lock',port:22,description:'Truyền tệp qua SSH'},
 FTP:{icon:'folder-up',port:21,description:'Truyền tệp thông thường'},
 FTPS:{icon:'shield-check',port:21,description:'FTP qua TLS'}
}
function chooseProtocol(){
 modal('Tạo phiên mới','<div class="choices"></div>',null,()=>false)
 for(const [type,spec] of Object.entries(protocols)){
   const b=button($('.choices'),type,spec.icon,()=>profile({type}))
   const desc=el('small');desc.textContent=spec.description;b.append(desc)
 }
}
function picker(name,label,options){
 return '<label>'+label+'<select name="'+name+'">'+options.map(x=>'<option value="'+x[0]+'">'+x[1]+'</option>').join('')+'</select></label>'
}
function profileFields(type){
 let html='<div class="pair">'+input('name','Tên phiên','text','required autofocus')+'<label>Nhóm<select name="group"></select></label></div>'
 if(type==='Serial')return html+
   '<div class="pair">'+input('host','Cổng COM','text','required pattern="[Cc][Oo][Mm][1-9][0-9]*" placeholder="COM3" list="ports"')+
   input('baud','Baud rate','number','min="1" max="4000000" value="9600" required')+'</div><datalist id="ports"></datalist><small id="devices"></small>'+
   '<div class="pair">'+picker('bits','Data bits',[[8,8],[7,7],[6,6],[5,5]])+picker('stop','Stop bits',[[1,1],[2,2]])+'</div>'+
   '<div class="pair">'+picker('parity','Parity',[['none','None'],['even','Even'],['odd','Odd'],['mark','Mark'],['space','Space']])+
   picker('flow','Flow control',[['none','None'],['rtscts','RTS/CTS'],['xon','XON/XOFF']])+'</div>'
 html+='<div class="pair">'+input('host','Máy chủ','text','required')+input('port','Cổng','number','required min="1" max="65535" value="'+protocols[type].port+'"')+'</div>'
 if(type==='RDP')return html+input('user','Tên đăng nhập Windows (tùy chọn)')+'<p>Nhập mật khẩu trong cửa sổ xác thực của Windows khi được yêu cầu.</p>'
 if(type==='VNC')return html+input('user','Tên đăng nhập (tùy chọn)')+'<p>Dùng cổng TCP của máy chủ VNC. Chỉ kết nối trên mạng tin cậy hoặc qua VPN.</p>'
 if(type==='Telnet')return html+'<p>Telnet truyền dữ liệu dạng rõ. Chỉ dùng trong mạng tin cậy.</p>'
 if(type==='FTPS')html+=picker('tls','Kiểu TLS',[['explicit','Explicit · AUTH TLS'],['implicit','Implicit · TLS ngay khi kết nối']])
 if(type!=='FTP')html+='<label>Thông tin đăng nhập<select name="credential"></select></label>'
 html+=input('user','Tên đăng nhập','text','required')
 if(type==='FTP')return html+'<p>FTP truyền mật khẩu dạng rõ. Dùng FTPS nếu máy chủ hỗ trợ.</p>'
 if(type==='FTPS')return html
 html+='<div class="row">'+input('key','Đường dẫn khóa riêng (tùy chọn)')+'<button type="button" id="browse">Chọn…</button></div>'+
 '<details><summary>Máy trung gian (SSH Jump Host)</summary><div class="pair">'+input('jump','Máy chủ')+input('jumpPort','Cổng','number','min="1" max="65535" value="22" required')+input('jumpUser','Tên đăng nhập')+'</div></details>'
 if(type==='SSH')html+='<details><summary>SSH tunnels</summary><textarea name="rules" rows="3" placeholder="8080 localhost 80"></textarea><p>Mỗi dòng gồm cổng cục bộ, máy đích và cổng đích.</p></details>'
 return html
}
function setupFields(type){
 if(type==='FTPS')$('[name=tls]').onchange=e=>$('[name=port]').value=e.target.value==='implicit'?990:21
 if(type==='Serial'){
   const list=$('#ports'),msg=$('#devices')
   run('ports').then(ports=>{
     for(const p of ports)list.append(new Option(p,p))
     msg.textContent=ports.length?'Đã tìm thấy '+ports.join(', '):'Chưa phát hiện thiết bị. Có thể nhập tên cổng thủ công.'
   }).catch(e=>msg.textContent=e.message)
 }
}
function launchRemote(item,auth={},slot,adopt){
 if(['SSH','Serial','Telnet'].includes(item.type))return openTab(item,auth,slot)
 if(item.type==='VNC'&&!Object.hasOwn(auth,'password')){
   modal('VNC · '+item.host,input('password','Mật khẩu VNC (nếu có)','password','autofocus'),'Kết nối',a=>launchRemote(item,a,slot))
   return
 }
 const node=box($('#panes'),'pane remote'),id=adopt?.id||crypto.randomUUID()
 const t={item,id,node,state:adopt?'':'wait',logged:!!adopt}
 node.textContent='Đang kết nối '+item.type+' · '+item.host+'…'
 node.addEventListener('pointerdown',()=>{if(current!==t)select(t)})
 tabs.push(t);replaceSlot(slot,t);select(t)
 t.observer=new ResizeObserver(syncRdp);t.observer.observe(node)
 if(!adopt)startRemote(t,auth).catch(e=>remoteEvent(t,'exit',e.message))
 return t
}
function bounds(node){
 const r=node.getBoundingClientRect(),px=n=>Math.round(n*devicePixelRatio)
 return {x:px(r.x),y:px(r.y),w:px(r.width),h:px(r.height),visible:!!r.width&&!dlg.open}
}
function syncRdp(){
 for(const t of tabs)if(!t.pending&&t.item.type==='RDP'&&t.state!=='dead')run('place',t.id,bounds(t.node))
}
new MutationObserver(syncRdp).observe(dlg,{attributes:true,attributeFilter:['open']})
window.addEventListener('resize',syncRdp)
async function startRemote(t,auth){
 const {id,item,node}=t
 if(item.type==='VNC'){
   const {default:RFB}=await import('./node_modules/@novnc/novnc/core/rfb.js')
   if(!tabs.includes(t))return
   node.replaceChildren()
   node.classList.add('vnc')
   t.channel={binaryType:'arraybuffer',protocol:'',readyState:0,onopen:null,onmessage:null,onclose:null,onerror:null,
     send:bytes=>run('write',id,bytes.slice()),close:()=>run('end',id)}
   const rfb=t.rfb=new RFB(node,t.channel,{credentials:{username:item.user||'',password:auth.password}})
   rfb.scaleViewport=true
   rfb.addEventListener('connect',()=>remoteEvent(t,'ready'))
   rfb.addEventListener('securityfailure',e=>t.reason=e.detail.reason||'Xác thực VNC thất bại')
   rfb.addEventListener('credentialsrequired',()=>{t.reason='Thiếu thông tin đăng nhập VNC';rfb.disconnect()})
   rfb.addEventListener('disconnect',()=>run('end',id))
   auth={}
 }
 await run('start',id,{...item,...auth,rect:bounds(node)})
}
function remoteEvent(t,kind,data){
 if(kind==='data')return t.channel.onmessage({data:data.buffer})
 if(kind==='channel'){t.channel.readyState=1;t.channel.onopen();return}
 if(kind==='embedded'){syncRdp();return}
 if(kind==='exit'){
   markHistory(t,false);t.state='dead'
   if(t.channel){t.channel.readyState=3;t.channel.onclose?.({code:1000,wasClean:true,reason:''})}
   t.node.classList.remove('vnc')
   t.node.textContent=t.reason||data||'Đã ngắt kết nối'
   button(t.node,'Kết nối lại','refresh-cw',()=>{closeTab(t);connect(t.item)})
 }else if(kind==='ready'){markHistory(t,true);t.state=''}
 render()
}
