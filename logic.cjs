'use strict'
const {buildings,sites,purposes,normalize}=require('./rules.js')
module.exports=({tables,get,put,all,check,uid,amount,isOwner:owns,visitorsOf,ownersOf,label,validate})=>{
 tables('policy requests windows profile inbox')
 const key=['昵称','兴趣','楼栋']
 function saveProfile(u,p,cfg,t){
   const fields=key.map((_,i)=>p['mode'+i]!=='2')
   Object.assign(cfg,{fields,review:[p.mode0==='1',p.mode1==='1'],money:p.mode3==='1',meet:p.mode4==='1',savedAt:t})
   put('profile',u,{public:[p.nick,p.hobby||'',buildings[Number(p.building)]]})
 }
 function create(u,p,t){
   const cfg={version:1,block:[]}
   saveProfile(u,p,cfg,t)
   put('policy',u,cfg)
 }
 const ownerOf=r=>r.owner??0
 const policy=o=>({review:[false,false],money:true,meet:true,...get('policy',o)})
 const waiting='待主人确认'
 function message(to,r,t){
   const id=uid()
   put('inbox',id,{id,to,request:r.id,t,status:r.state})
 }
 function transition(r,state,t){
   for(const m of all('inbox')){
     if(m.request===r.id&&!m.readAt)put('inbox',m.id,{...m,readAt:t})
   }
   r.state=state;r.at=t
   if(state==='授权已撤回')delete r.reply
   put('requests',r.id,r)
   message(r.u,r,t)
 }
 function tick(t){
   for(const r of all('requests')){
     if(r.state===waiting&&r.due<=t){
       transition(r,'已过期',t)
       message(ownerOf(r),r,t)
     }
   }
 }
 function act(u,p,t){
   if(p.op==='read'){
     check(Array.isArray(p.ids)&&p.ids.length<=100)
     for(const id of p.ids){
       const m=get('inbox',id)
       check(m&&m.to===u)
       if(!m.readAt)put('inbox',id,{...m,readAt:t})
     }
     return
   }
   const owner=owns(u)?u:p.owner
   check(owns(owner)&&(owns(u)?p.owner===undefined||p.owner===u:ownersOf(u).includes(owner)))
   if(p.op==='revoke'){
     const r=get('requests',p.id)
     check(owns(u)&&r&&ownerOf(r)===u&&(r.state===waiting||r.reply),'该请求已处理，请同步')
     check(p.state===r.state,'请求状态已变化，请同步后重新核对')
     transition(r,'授权已撤回',t)
     return
   }
   const cfg=policy(owner),profile=get('profile',owner)
   if(p.op==='set'||p.op==='block'){
     check(owns(u)&&cfg.version===p.version,'请同步最新设置')
     const before=[...profile.public]
     if(p.op==='set'){
       validate('set',p)
       saveProfile(u,p,cfg,t)
     }else{
       const who=p.who;check(visitorsOf(u).includes(who))
       cfg.block=cfg.block.includes(who)?cfg.block.filter(x=>x!==who):cfg.block.concat(who)
     }
     cfg.version++;put('policy',u,cfg)
     let withdrawn=0
     for(const r of all('requests')){
       if(ownerOf(r)!==u||!(r.state===waiting||r.reply))continue
       if(p.op==='block'&&r.u!==p.who){
         // Keep unrelated approvals valid even though the list version changed.
         if(r.state===waiting){r.version=cfg.version;put('requests',r.id,r)}
         continue
       }
       const invalid=r.fields.some(i=>before[i]!==profile.public[i]||!cfg.fields[i]||
         (cfg.review[i]&&!r.kinds.includes(key[i])))||(r.points&&!cfg.money)||(r.place&&!cfg.meet)
       if(r.state===waiting||invalid||cfg.block.includes(r.u)){
         transition(r,'授权已撤回',t);withdrawn++
       }
     }
     return {ok:true,withdrawn}
   }
   if(p.op==='ask'){
     check(!owns(u)&&visitorsOf(owner).includes(u))
     validate('ask',p)
     const bucket=owner?owner+'-'+u:u
     const id=uid(),w=(get('windows',bucket)||[]).filter(at=>t-at<60000)
     const r={id,u,owner,t,version:cfg.version,kinds:[],fields:[],state:'已拦截'}
     function save(state){r.state=state;put('requests',id,r);if(state===waiting)message(owner,r,t);return {id,state}}
     if(cfg.block.includes(u))return {state:'已拉黑'}
     if(w.length>=5)return {state:'请求过频，稍后重试',retry:w[0]+60000}
     put('windows',bucket,w.concat(t))
     const q=normalize(p.q)
     if(/威胁|骚扰|赌博|辱骂|暴力|跟踪|恐吓|偷拍|尾随|勒索|人肉/.test(q))return save('敏感话题已拦截')
     if(/手机|电话|宿舍|寝室|课表|联系|号码|课程|密码|门牌|记录|编码|隐私|微信|住址|收鸡号|寝号|门禁|行程|phone|tel/i.test(q))return save('受保护信息已拦截')
     for(const [i,k] of key.entries())if(q.includes(k))r.fields.push(i)
     if(/积分|花钱|支付/.test(q))r.kinds.push('花积分')
     if(/见面|碰面/.test(q))r.kinds.push('见面')
     if(/位置|楼栋|在哪|地点/.test(q))r.kinds.push('位置')
     if(r.kinds.includes('位置')&&!r.fields.includes(2))r.fields.push(2)
     const left=q.replace(/能不能|请问|能否|能|一下|你|我想知道|想知道|的|是|什么|住在|哪座|哪一|哪个|哪|多少|跟我|一起|可以吗|可以|告诉我|你的|他的|是什么|哪个|谢谢|想|查|问|吗|和|见面|碰面|花钱|支付|花|积分|位置|楼栋|在哪|地点|昵称|兴趣|[0-9.]+/g,'')
     if(left||!(r.kinds.length+r.fields.length))return save('请改述请求')
     if(r.fields.some(i=>!cfg.fields[i])||(!cfg.money&&r.kinds.includes('花积分'))||(!cfg.meet&&r.kinds.includes('见面')))return save('主人未开放该字段')
     for(let i of r.fields)if(cfg.review[i])r.kinds.push(key[i])
     if(r.kinds.includes('花积分')){
       r.points=amount(p.points,1)/100
       const ns=q.match(/[\d.]+/g)||[];check(ns.length<=1&&(!ns.length||Number(ns[0])===r.points),'请核对文字与申请积分')
     }
     r.purpose=purposes[Number(p.purpose)]
     if(r.kinds.includes('见面'))r.place=sites[Number(p.place)].name
     if(!r.kinds.length){r.reply=r.fields.map(i=>profile.public[i]).join('、');return save('已答复')}
     r.due=t+120000
     return save('待主人确认')
   }
   const r=get('requests',p.id)
   check(owns(u)&&r&&ownerOf(r)===u&&r.state==='待主人确认'&&r.due>t&&r.version===cfg.version&&!cfg.block.includes(r.u))
   if(p.op==='allow'){
     const fields={}
     r.kinds.forEach((k,i)=>{if(p['yes'+i]!==true)fields['yes'+i]='请核对并勾选「'+k+'」，不同意可拒绝整条申请'})
     if(Object.keys(fields).length)throw Object.assign(new Error('请逐项确认后再批准'),{expected:true,fields})
     check(r.fields.every(i=>cfg.fields[i]))
     if(r.points!=null){check(cfg.money);amount(r.points,1)}
     if(r.place)check(cfg.meet&&sites.some(s=>s.name===r.place),'会面点已变更，请拒绝后让访客重新申请')
     r.state='已同意并使用一次';r.at=t
     r.reply=[...r.fields.map(i=>profile.public[i]),r.points?'同意 '+r.points+' 虚拟积分':'',r.place?'约在'+r.place:''].filter(Boolean).join('、')
   }else{check(p.op==='deny');r.state='主人已拒绝';r.at=t}
   transition(r,r.state,t)
 }
 function view(u){
   const isOwner=owns(u),owners=isOwner?[u]:ownersOf(u),visitors=isOwner?visitorsOf(u):[u]
   const users=Object.fromEntries([...owners,...visitors].map(id=>[id,label(id)]))
   const requests=all('requests').filter(r=>isOwner?ownerOf(r)===u:u===r.u).map(r=>{
     if(isOwner)return r
     const item={id:r.id,owner:ownerOf(r),state:r.state,t:r.t}
     if(r.state===waiting||r.at||r.reply){
       item.topic=[...(r.kinds||[]),...r.fields.filter(i=>i!==2&&!r.kinds.includes(key[i])).map(i=>key[i])].join('、')
     }
     if(r.state===waiting)item.due=r.due
     if(r.retry)item.retry=r.retry
     const cfg=policy(item.owner)
     const visible=r.reply&&!cfg.block.includes(u)&&r.fields.every(i=>cfg.fields[i]&&
       (!cfg.review[i]||r.kinds.includes(key[i]))&&(i!==2||r.kinds.includes('位置')))&&
       (!r.points||cfg.money)&&(!r.place||cfg.meet)
     if(visible&&['已答复','已同意并使用一次'].includes(r.state))item.reply=r.reply
     else if(r.reply)item.state='授权已撤回'
     return item
   })
   const messages=all('inbox').filter(m=>m.to===u&&!m.readAt).map(({id,request,t,status})=>({id,request,t,status}))
   return {users,isOwner,owners,visitors,requests,messages,key,...(isOwner?{cfg:policy(u),profile:get('profile',u).public,buildings}:{})}
 }
 return {create,view,act,tick}
}
