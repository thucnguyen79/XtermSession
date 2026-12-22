const {execFileSync}=require('node:child_process')
const path=require('node:path'),fs=require('node:fs')
if(!fs.existsSync('RdpHost.exe')||fs.statSync('RdpHost.cs').mtimeMs>=fs.statSync('RdpHost.exe').mtimeMs)
execFileSync(path.join(process.env.SystemRoot,'Microsoft.NET','Framework64','v4.0.30319','csc.exe'),
 ['/nologo','/nowarn:0649','/target:exe','/platform:x64','/out:RdpHost.exe','/r:System.Web.Extensions.dll','RdpHost.cs'],
 {stdio:'inherit',windowsHide:true})
