'use strict'
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const {port,host,release}=require('./config.cjs')
const {run,one,rows,tables,all,get,put,transact}=require('./storage.cjs')
const json=JSON.stringify
const uid=()=>crypto.randomUUID(),hash=x=>crypto.createHash('sha256').update(x).digest('hex')
function check(ok,msg='当前身份或状态不能执行此操作'){if(!ok)throw Object.assign(new Error(msg),{expected:true})}
function amount(v,min=0,max=5000){check(/^\d{1,6}(\.\d{1,2})?$/.test(String(v))&&['number','string'].includes(typeof v),'积分最多两位小数');const x=Math.round(Number(v)*100);check(x>=min&&x<=max,'积分范围 '+min/100+' 至 '+max/100);return x}
const rules=require('./rules.js')
const legacy=['主人一','访客甲','访客乙','访客丙','访客丁','主人二','主人三']
const legacyIds=rows('select who from accounts').map(x=>x.who)
const oldOwners=[0,5,6].filter(i=>legacyIds.includes(i))
const member=id=>one('select who,parent from members where who=?',id)
const isOwner=id=>Number.isSafeInteger(id)&&(oldOwners.includes(id)||member(id)?.parent===null)
const visitorsOf=o=>[...(oldOwners.includes(o)?[1,2,3,4].filter(i=>legacyIds.includes(i)):[]),...rows('select who from members where parent=?',o).map(x=>x.who)]
const ownersOf=id=>legacyIds.includes(id)?oldOwners:[member(id)?.parent].filter(isOwner)
const label=id=>legacy[id]||((isOwner(id)?'主人':'访客')+' '+id)
const app=require('./logic.cjs')({tables,all,get,put,uid,check,amount,isOwner,visitorsOf,ownersOf,label,validate})
function invalid(fields){
 if(Object.keys(fields).length)throw Object.assign(new Error('请修正标出的 '+Object.keys(fields).length+' 项后重试'),{expected:true,fields})
}
function validate(op,p){invalid(rules.validate(op,p))}
function newId(){return one('select coalesce(max(who),99)+1 as id from members').id}
function issue(who,now){
 const token=crypto.randomBytes(32).toString('hex')
 run('delete from access8 where until<=?',now)
 run('insert into access8 values(?,?,?)',hash(token),who,now+28800000)
 return {token}
}
const failures=new Map()
function enter(p,now){
 validate(p.op,p)
 const login=rules.account(p.account)
 if(p.op==='register'){
   if(one('select who from members where login=?',login))invalid({account:'账号已使用，请更换账号或选择登录'})
   const id=newId(),salt=crypto.randomBytes(16).toString('hex')
   const verifier=crypto.scryptSync(p.password,salt,32).toString('hex')
   run('insert into members values(?,?,?,?,null)',id,login,salt,verifier)
   app.create(id,p,now)
   return issue(id,now)
 }
 if(p.op==='guest'){
   const digest=hash(p.invite.trim().toLowerCase())
   const row=one('select owner from invitations where digest=? and until>?',digest,now)
   if(!row)invalid({invite:'邀请码无效、已使用或过期，请向主人索取新码'})
   const id=newId()
   run('insert into members(who,parent) values(?,?)',id,row.owner)
   run('delete from invitations where owner=?',row.owner)
   return issue(id,now)
 }
 const attempts=(failures.get(login)||[]).filter(x=>now-x<30000)
 check(attempts.length<8,'尝试过于频繁，请 30 秒后重试')
 const record=legacy.includes(login)?one('select * from accounts where who=?',legacy.indexOf(login)):one('select * from members where login=? and parent is null',login)
 const actual=record&&!record.salt?hash(p.password):crypto.scryptSync(p.password,record?.salt||'unavailable',32).toString('hex')
 if(!record||!crypto.timingSafeEqual(Buffer.from(actual),Buffer.from(record.verifier))){
   failures.set(login,attempts.concat(now))
   invalid({password:'账号或密码不匹配，请核对后重试'})
 }
 failures.delete(login)
 return issue(record.who,now)
}
const tick=()=>transact(()=>app.tick?.(Date.now()))
tick();setInterval(()=>{try{tick()}catch(e){console.error(e.code)}},500).unref()
function api(p,token){
 const now=Date.now()
 if(['login','register','guest'].includes(p.op))return enter(p,now)
 const a=one('select who from access8 where hash=? and until>?',hash(token),now)
 check(a,'请重新登录')
 const u=a.who
 if(p.op==='logout'){run('delete from access8 where hash=?',hash(token));return {}}
 if(p.op==='state')return {u,...app.view(u,now),...(isOwner(u)?{inviteUntil:one('select until from invitations where owner=? and until>?',u,now)?.until}:{} )}
 if(p.op==='invite'||p.op==='cancelInvite'){
   check(isOwner(u))
   run('delete from invitations where owner=?',u)
   if(p.op==='cancelInvite')return {ok:true}
   const invite=crypto.randomBytes(8).toString('hex')
   run('insert into invitations values(?,?,?)',u,hash(invite),now+600000)
   return {invite,until:now+600000}
 }
 check(typeof p.mid==='string'&&/^[a-zA-Z0-9-]{6,80}$/.test(p.mid)&&/^[a-zA-Z]{2,20}$/.test(p.op),'需要合法消息编号和操作')
 const old=one('select * from receipts where mid=?',p.mid),digest=hash(json(p))
 if(old){check(old.who===u&&old.digest===digest,'消息编号已使用');return JSON.parse(old.result)}
 const v=app.act(u,p,now)||{ok:true}
 run('insert into receipts values(?,?,?,?)',p.mid,u,digest,json(v))
 run('insert into audit(at,who,op,mid) values(?,?,?,?)',now,u,p.op,p.mid)
 return v
}
const types={'/':'index.html','/main.js':'main.js','/ui.js':'ui.js','/style.css':'style.css','/rules.js':'rules.js','/map.js':'map.js','/wuhan-osm.png':'wuhan-osm.png'}
require('node:http').createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' blob: data:; frame-ancestors 'none'; style-src 'self' 'unsafe-inline'")
 res.setHeader('Content-Type','application/json; charset=utf-8')
 try{
   const h=req.headers.host
   check(['127.0.0.1:'+port,'localhost:'+port].includes(h))
   if(req.method==='GET'){
    if(req.url==='/health')return res.end('tuntun12-ready')
    if(req.url==='/release')return res.end(json({release}))
    if(req.url==='/accounts')return res.end(json({version:8}))
    check(Object.hasOwn(types,req.url))
    const f=types[req.url]
    if(f==='wuhan-osm.png'){
      res.setHeader('Content-Type','image/png');res.setHeader('Cache-Control','private, max-age=86400')
      return res.end(fs.readFileSync(path.join(__dirname,f)))
    }
    res.setHeader('Content-Type',({html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml'})[f.split('.')[1]]+'; charset=utf-8')
    return res.end(fs.readFileSync(path.join(__dirname,f)))
   }
   check(req.method==='POST'&&req.url==='/api'&&req.headers.origin==='http://'+h&&req.headers['content-type']==='application/json')
   let raw='';req.setEncoding('utf8');for await(const piece of req){raw+=piece;check(raw.length<=24000)}
   const p=JSON.parse(raw);tick()
   res.end(json(transact(()=>api(p,req.headers['x-sandbox']||''))))
 }catch(e){if(!e.expected)console.error(e.code||e.name);res.writeHead(400);res.end(json({error:e.expected?e.message:'服务暂时无法处理，请核对后重试',fields:e.expected?e.fields:undefined}))}
}).listen(port,host,()=>console.log('http://127.0.0.1:'+port))
