const {ipcRenderer,contextBridge}=require('electron')
contextBridge.exposeInMainWorld('bridge',{
 listen:fn=>ipcRenderer.on('vnc',(_,kind,data)=>fn(kind,data)),
 send:(op,data)=>ipcRenderer.send('rfb',op,data)
})
