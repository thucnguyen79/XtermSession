const fs = require('node:fs')
const { randomBytes, randomUUID, createCipheriv, createDecipheriv, scrypt } = require('node:crypto')
const derive = require('node:util').promisify(scrypt)

function createVault(file, changed = () => {}, delay = 15 * 60_000) {
  let key, salt, rows, timer, busy = false, revision = 0
  const status = () => ({
    exists: fs.existsSync(file), unlocked: !!key,
    entries: (rows || []).map(({id,name,user}) => ({id,name,user}))
  })
  function lock() {
    clearTimeout(timer)
    revision++
    key?.fill(0)
    key = rows = salt = undefined
    changed()
  }
  function touch() {
    clearTimeout(timer)
    timer = setTimeout(lock, delay).unref()
  }
  async function kdf(password, salt) {
    return derive(password, salt, 32, {N:131072,r:8,p:1,maxmem:256*1024*1024})
  }
  function persist(items, k = key, s = salt) {
    const iv = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', k, iv)
    const data = Buffer.concat([cipher.update(JSON.stringify(items),'utf8'),cipher.final()])
    const payload = {version:1,salt:s.toString('base64'),iv:iv.toString('base64'),
      data:data.toString('base64'),tag:cipher.getAuthTag().toString('base64')}
    const tmp = file + '.' + randomUUID()
    fs.writeFileSync(tmp,JSON.stringify(payload),{flag:'wx',mode:0o600,flush:true})
    try { fs.renameSync(tmp,file) } finally { fs.rmSync(tmp,{force:true}) }
    rows = items
  }
  async function authenticate(password) {
    const obj = JSON.parse(fs.readFileSync(file,'utf8'))
    if (obj.version !== 1) throw Error('Phiên bản kho không được hỗ trợ')
    const decode = field => Buffer.from(obj[field],'base64')
    const s = decode('salt')
    const k = await kdf(password,s)
    try {
      const decipher = createDecipheriv('aes-256-gcm',k,decode('iv'),{authTagLength:16})
      decipher.setAuthTag(decode('tag'))
      const items = JSON.parse(Buffer.concat([decipher.update(decode('data')),decipher.final()]).toString())
      return {items,k,s}
    } catch {
      k.fill(0)
      throw Error('Sai mật khẩu chính hoặc dữ liệu kho bị hỏng.')
    }
  }
  async function action(op,d={}) {
    if (op==='status') return status()
    if (op==='lock') { lock(); return status() }
    if (busy) throw Error('Kho đang bận. Vui lòng thử lại.')
    busy=true
    const start=revision
    try {
      if (['create','unlock','rotate'].includes(op)) {
        if (op==='create' && fs.existsSync(file)) throw Error('Kho đã tồn tại')
        if (op==='rotate' && !key) throw Error('Kho đang khóa')
        let next = op==='create' ? {items:[]} : await authenticate(d.password)
        try {
          if (op!=='unlock') {
            next.k?.fill(0)
            if (typeof d.next!=='string'||d.next.trim().length<12) throw Error('Cần ít nhất 12 ký tự')
            next.s=randomBytes(16)
            next.k=await kdf(d.next,next.s)
          }
          if (revision!==start) throw Error('Kho đã bị khóa')
          if (op!=='unlock') persist(next.items,next.k,next.s)
          key?.fill(0)
          key=next.k; salt=next.s; rows=next.items
        } finally { if (next.k!==key) next.k?.fill(0) }
      } else {
        if (!key) throw Error('Kho đang khóa')
        const old=rows.find(x=>x.id===d.id)
        if (d.id && !old) throw Error('Thông tin đăng nhập không còn tồn tại')
        const rest=rows.filter(x=>x!==old)
        if (op==='save') {
          const name=d.name.trim(), user=d.user.trim(), secret=d.secret||old?.secret
          if (!name||!user||!secret) throw Error('Cần tên, tài khoản và mật khẩu')
          if (rest.some(x=>x.name.toLowerCase()===name.toLowerCase())) throw Error('Tên đã tồn tại')
          rest.push({id:old?.id||randomUUID(),name,user,secret})
        } else if (op!=='remove'||!old) throw Error('Thao tác không hợp lệ')
        persist(rest)
      }
      touch()
      changed()
      return status()
    } finally { busy=false }
  }
  function resolve(cfg) {
    if (!['SSH','SFTP','FTPS'].includes(cfg.type)||!cfg.credential) return cfg
    const item=rows?.find(x=>x.id===cfg.credential)
    if (!item) throw Error('Mở khóa kho và kiểm tra lại tài khoản đã chọn.')
    touch()
    return {...cfg,user:item.user,password:item.secret}
  }
  return {action,resolve,lock,status}
}
module.exports={createVault}
