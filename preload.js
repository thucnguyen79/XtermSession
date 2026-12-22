const {contextBridge,ipcRenderer,webUtils}=require('electron')
contextBridge.exposeInMainWorld('api',{
 run:(...args)=>ipcRenderer.invoke('action',...args),
 drop:(id,dir,files)=>ipcRenderer.invoke('action','drop',id,dir,files.map(f=>webUtils.getPathForFile(f))),
 listen:fn=>ipcRenderer.on('event',(_, ...args)=>fn(...args))
})
